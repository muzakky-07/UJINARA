
export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();
    const sessionToken = String(
      data.session_token || ""
    ).trim();

    if (!sessionToken || sessionToken.length > 100) {
      return Response.json({
        success: false,
        message: "Token sesi tidak valid."
      }, { status: 400 });
    }

    const session = await env.DB.prepare(`
      SELECT
        s.session_token,
        s.exam_id,
        s.student_name,
        s.class_name,
        s.started_at,
        s.expires_at,
        s.status,
        e.title,
        e.subject,
        e.duration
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

    if (session.status !== "in_progress") {
      return Response.json({
        success: false,
        message: "Sesi ujian sudah tidak aktif."
      }, { status: 409 });
    }

    const now = Date.now();
    const expiresAt = new Date(session.expires_at).getTime();

    if (!Number.isFinite(expiresAt)) {
      return Response.json({
        success: false,
        message: "Waktu sesi tidak valid."
      }, { status: 500 });
    }

    const remainingSeconds = Math.max(
      0,
      Math.floor((expiresAt - now) / 1000)
    );

    return Response.json({
      success: true,
      message: "Sesi ujian berhasil dipulihkan.",
      session: {
        session_token: session.session_token,
        exam_id: session.exam_id,
        student_name: session.student_name,
        class_name: session.class_name,
        started_at: session.started_at,
        expires_at: session.expires_at,
        remaining_seconds: remainingSeconds,
        status: session.status,
        exam: {
          title: session.title,
          subject: session.subject,
          duration: session.duration
        }
      }
    });

  } catch (error) {
    return Response.json({
      success: false,
      message: "Gagal memulihkan sesi ujian."
    }, { status: 500 });
  }
}
