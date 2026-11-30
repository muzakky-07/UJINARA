
export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const studentName = String(data.student_name || '').trim();
    const className = String(data.class_name || '').trim();
    const examId = Number(data.exam_id);
    const answers = data.answers;

    if (
      !studentName ||
      !className ||
      !Number.isInteger(examId) ||
      examId < 1 ||
      !answers ||
      typeof answers !== 'object' ||
      Array.isArray(answers)
    ) {
      return Response.json(
        { success: false, message: 'Data peserta atau jawaban tidak lengkap.' },
        { status: 400 }
      );
    }

    const exam = await env.DB.prepare(`
      SELECT id, subject, class_name
      FROM exams
      WHERE id = ? AND is_active = 1
    `).bind(examId).first();

    if (!exam) {
      return Response.json(
        { success: false, message: 'Ujian tidak tersedia.' },
        { status: 404 }
      );
    }

    if (className !== exam.class_name) {
      return Response.json(
        { success: false, message: 'Kelas peserta tidak sesuai.' },
        { status: 400 }
      );
    }

    const { results: questions } = await env.DB.prepare(`
      SELECT id, correct_answer
      FROM questions
      WHERE exam_id = ?
      ORDER BY id ASC
    `).bind(examId).all();

    if (questions.length === 0) {
      return Response.json(
        { success: false, message: 'Soal ujian belum tersedia.' },
        { status: 400 }
      );
    }

    let correct = 0;

    for (const question of questions) {
      const answer = String(answers[question.id] || '').toUpperCase();

      if (
        ['A', 'B', 'C', 'D', 'E'].includes(answer) &&
        answer === question.correct_answer.toUpperCase()
      ) {
        correct++;
      }
    }

    const totalQuestions = questions.length;
    const score = Math.round((correct / totalQuestions) * 100);

    await env.DB.prepare(`
      INSERT INTO results
      (student_name, class_name, subject, score, total_questions, exam_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      studentName,
      className,
      exam.subject,
      score,
      totalQuestions,
      examId
    ).run();

    return Response.json({
      success: true,
      message: 'Hasil ujian berhasil disimpan.',
      score,
      correct,
      total_questions: totalQuestions
    });

  } catch (error) {
    return Response.json(
      { success: false, message: 'Gagal menyimpan hasil ujian.' },
      { status: 500 }
    );
  }
}
