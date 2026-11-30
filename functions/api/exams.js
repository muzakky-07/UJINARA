
export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(`
      SELECT id, title, subject, class_name, duration
      FROM exams
      WHERE is_active = 1
      ORDER BY id DESC
    `).all();

    return Response.json({
      success: true,
      exams: results
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        message: "Gagal mengambil daftar ujian."
      },
      { status: 500 }
    );
  }
}
