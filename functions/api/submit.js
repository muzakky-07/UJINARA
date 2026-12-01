export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const studentName = String(data.student_name || "").trim();
    const className = String(data.class_name || "").trim();
    const examId = Number(data.exam_id);
    const sessionToken = String(data.session_token || "").trim();
    const answers = data.answers;

    if (
      !studentName ||
      studentName.length > 100 ||
      !className ||
      !Number.isInteger(examId) ||
      examId < 1 ||
      !sessionToken ||
      sessionToken.length > 100 ||
      !answers ||
      typeof answers !== "object" ||
      Array.isArray(answers)
    ) {
      return Response.json({
        success: false,
        message: "Data peserta atau jawaban tidak lengkap."
      }, { status: 400 });
    }

    // Memeriksa sesi ujian dari database
    const session = await env.DB.prepare(`
      SELECT
        s.session_token,
        s.exam_id,
        s.student_name,
        s.class_name,
        s.started_at,
        s.expires_at,
        s.status,
        e.subject
      FROM exam_sessions s
      JOIN exams e ON e.id = s.exam_id
      WHERE s.session_token = ?
    `).bind(sessionToken).first();

    if (!session) {
      return Response.json({
        success: false,
        message: "Sesi ujian tidak ditemukan."
      }, { status: 404 });
    }

    if (
      session.student_name !== studentName ||
      session.class_name !== className ||
      Number(session.exam_id) !== examId
    ) {
      return Response.json({
        success: false,
        message: "Identitas peserta tidak sesuai dengan sesi."
      }, { status: 403 });
    }

    if (session.status !== "in_progress") {
      return Response.json({
        success: false,
        message: "Sesi ujian sudah digunakan atau tidak aktif."
      }, { status: 409 });
    }

    const now = new Date();
    const expiresAt = new Date(session.expires_at);

    if (
      !Number.isFinite(expiresAt.getTime()) ||
      now.getTime() > expiresAt.getTime()
    ) {
      return Response.json({
        success: false,
        message: "Waktu ujian telah berakhir."
      }, { status: 403 });
    }

    // Mengambil soal dan kunci jawaban dari database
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
      return Response.json({
        success: false,
        message: "Soal ujian belum tersedia."
      }, { status: 400 });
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

      if (isCorrect) {
        correct++;
      }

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

    const completedAt = new Date().toISOString();

    // Mengunci sesi agar tidak bisa dikirim dua kali
    const claim = env.DB.prepare(`
      UPDATE exam_sessions
      SET status = 'submitting'
      WHERE session_token = ?
        AND exam_id = ?
        AND student_name = ?
        AND class_name = ?
        AND status = 'in_progress'
        AND expires_at >= ?
    `).bind(
      sessionToken,
      examId,
      studentName,
      className,
      completedAt
    );

    // Menyimpan hasil hanya jika sesi berhasil dikunci
    const insert = env.DB.prepare(`
      INSERT INTO results (
        student_name,
        class_name,
        subject,
        score,
        total_questions,
        exam_id,
        started_at,
        session_token
      )
      SELECT
        s.student_name,
        s.class_name,
        e.subject,
        ?,
        ?,
        s.exam_id,
        s.started_at,
        s.session_token
      FROM exam_sessions s
      JOIN exams e ON e.id = s.exam_id
      WHERE s.session_token = ?
        AND s.status = 'submitting'
    `).bind(
      score,
      totalQuestions,
      sessionToken
    );

    // Menandai sesi selesai dan menghubungkan hasilnya
    const complete = env.DB.prepare(`
      UPDATE exam_sessions
      SET
        status = 'completed',
        result_id = (
          SELECT id
          FROM results
          WHERE session_token = ?
        ),
        completed_at = ?
      WHERE session_token = ?
        AND status = 'submitting'
    `).bind(
      sessionToken,
      completedAt,
      sessionToken
    );

    // Menjalankan ketiga operasi secara berurutan
    const batchResults = await env.DB.batch([
      claim,
      insert,
      complete
    ]);

    if (
      !batchResults[1] ||
      Number(batchResults[1].meta?.changes || 0) !== 1
    ) {
      return Response.json({
        success: false,
        message: "Sesi sudah digunakan atau waktu ujian telah berakhir."
      }, { status: 409 });
    }

    const savedResult = await env.DB.prepare(`
      SELECT id
      FROM results
      WHERE session_token = ?
    `).bind(sessionToken).first();

    return Response.json({
      success: true,
      message: "Hasil ujian berhasil disimpan.",
      result_id: savedResult?.id || null,
      score,
      correct,
      total_questions: totalQuestions,
      review
    });

  } catch (error) {
    return Response.json({
      success: false,
      message: "Gagal menyimpan hasil ujian."
    }, { status: 500 });
  }
}
