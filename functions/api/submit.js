
export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const studentName = String(data.student_name || "").trim();
    const className = String(data.class_name || "").trim();
    const examId = Number(data.exam_id);
    const answers = data.answers;

    if (
      !studentName ||
      !className ||
      !Number.isInteger(examId) ||
      examId < 1 ||
      !answers ||
      typeof answers !== "object" ||
      Array.isArray(answers)
    ) {
      return Response.json(
        {
          success: false,
          message: "Data peserta atau jawaban tidak lengkap."
        },
        { status: 400 }
      );
    }

    const exam = await env.DB.prepare(`
      SELECT id, title, subject, class_name
      FROM exams
      WHERE id = ? AND is_active = 1
    `).bind(examId).first();

    if (!exam) {
      return Response.json(
        {
          success: false,
          message: "Ujian tidak tersedia."
        },
        { status: 404 }
      );
    }

    if (className !== exam.class_name) {
      return Response.json(
        {
          success: false,
          message: "Kelas peserta tidak sesuai."
        },
        { status: 400 }
      );
    }

    const now = new Date();
    let startedAt = new Date(data.started_at);

    if (
      !data.started_at ||
      !Number.isFinite(startedAt.getTime()) ||
      startedAt > now
    ) {
      startedAt = now;
    }

    const { results: questions } = await env.DB.prepare(`
      SELECT
        id,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        option_e,
        correct_answer,
        explanation
      FROM questions
      WHERE exam_id = ?
      ORDER BY id ASC
    `).bind(examId).all();

    if (questions.length === 0) {
      return Response.json(
        {
          success: false,
          message: "Soal ujian belum tersedia."
        },
        { status: 400 }
      );
    }

    let correct = 0;
    const review = [];

    for (const question of questions) {
      const correctAnswer = String(
        question.correct_answer || ""
      ).toUpperCase();

      const selectedAnswer = String(
        answers[question.id] || ""
      ).toUpperCase();

      const isCorrect =
        ["A", "B", "C", "D", "E"].includes(selectedAnswer) &&
        selectedAnswer === correctAnswer;

      if (isCorrect) correct++;

      const options = {
        A: question.option_a,
        B: question.option_b,
        C: question.option_c,
        D: question.option_d,
        E: question.option_e
      };

      review.push({
        question_text: question.question_text,
        options,
        selected_answer: selectedAnswer,
        selected_text: options[selectedAnswer] || "",
        correct_answer: correctAnswer,
        correct_text: options[correctAnswer] || "",
        is_correct: isCorrect,
        explanation: question.explanation || ""
      });
    }

    const totalQuestions = questions.length;
    const score = Math.round(
      (correct / totalQuestions) * 100
    );

    const insertResult = await env.DB.prepare(`
      INSERT INTO results (
        student_name,
        class_name,
        subject,
        score,
        total_questions,
        exam_id,
        started_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      studentName,
      className,
      exam.subject,
      score,
      totalQuestions,
      examId,
      startedAt.toISOString()
    ).run();

    const resultId = insertResult.meta.last_row_id;

    return Response.json({
      success: true,
      message: "Hasil ujian berhasil disimpan.",
      result_id: resultId,
      score,
      correct,
      total_questions: totalQuestions,
      review
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        message: "Gagal menyimpan hasil ujian."
      },
      { status: 500 }
    );
  }
}
