
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const studentName = String(
      url.searchParams.get("name") || ""
    ).trim();

    if (!studentName || studentName.length > 100) {
      return Response.json({
        success: false,
        message: "Nama peserta tidak valid."
      }, { status: 400 });
    }

    const stats = await env.DB.prepare(`
      SELECT
        COUNT(*) AS total_attempts,
        ROUND(AVG(score), 1) AS average_score,
        MAX(score) AS highest_score
      FROM results
      WHERE LOWER(TRIM(student_name)) = LOWER(TRIM(?))
    `).bind(studentName).first();

    const { results } = await env.DB.prepare(`
      SELECT
        r.id,
        r.student_name,
        r.class_name,
        r.subject,
        r.score,
        r.total_questions,
        r.created_at,
        e.title AS exam_title
      FROM results r
      LEFT JOIN exams e ON e.id = r.exam_id
      WHERE LOWER(TRIM(r.student_name)) = LOWER(TRIM(?))
      ORDER BY r.created_at DESC, r.id DESC
    `).bind(studentName).all();

    return Response.json({
      success: true,
      student_name: studentName,
      statistics: {
        total_attempts: stats.total_attempts || 0,
        average_score: stats.average_score || 0,
        highest_score: stats.highest_score ?? 0
      },
      history: results
    });

  } catch (error) {
    return Response.json({
      success: false,
      message: "Gagal memuat dashboard peserta."
    }, { status: 500 });
  }
}
