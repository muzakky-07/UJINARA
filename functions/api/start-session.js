
export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const studentName = String(data.student_name || "").trim();
    const className = String(data.class_name || "").trim();
    const examId = Number(data.exam_id);

    if (
      !studentName ||
      studentName.length > 100 ||
      !className ||
      className.length > 50 ||
      !Number.isInteger(examId) ||
      examId < 1
    ) {
      return Response.json({
        success: false,
        message: "Identitas peserta atau ujian tidak valid."
      }, { status: 400 });
    }

    const exam = await env.DB.prepare(`
      SELECT id, title, subject, class_name, duration
      FROM exams
      WHERE id = ? AND is_active = 1
    `).bind(examId).first();

    if (!exam) {
      return Response.json({
        success: false,
        message: "Ujian tidak tersedia."
      }, { status: 404 });
    }

    if (className !== exam.class_name) {
      return Response.json({
        success: false,
        message: "Kelas peserta tidak sesuai."
      }, { status: 400 });
    }

    const duration = Number(exam.duration);

    if (!Number.isInteger(duration) || duration < 1) {
      return Response.json({
        success: false,
        message: "Durasi ujian tidak valid."
      }, { status: 400 });
    }

    const startedAt = new Date();
    const expiresAt = new Date(
      startedAt.getTime() + duration * 60 * 1000
    );

    const sessionToken = crypto.randomUUID();

    await env.DB.prepare(`
      INSERT INTO exam_sessions (
        session_token,
        exam_id,
        student_name,
        class_name,
        started_at,
        expires_at,
        status
      )
      VALUES (?, ?, ?, ?, ?, ?, 'in_progress')
    `).bind(
      sessionToken,
      examId,
      studentName,
      className,
      startedAt.toISOString(),
      expiresAt.toISOString()
    ).run();

    return Response.json({
      success: true,
      message: "Sesi ujian berhasil dibuat.",
      session_token: sessionToken,
      started_at: startedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      exam: {
        id: exam.id,
        title: exam.title,
        subject: exam.subject,
        class_name: exam.class_name,
        duration
      }
    }, { status: 201 });

  } catch (error) {
    return Response.json({
      success: false,
      message: "Gagal membuat sesi ujian."
    }, { status: 500 });
  }
}
