
export async function onRequestGet({ request, env }) {
  const authorization = request.headers.get("Authorization");

  if (!env.ADMIN_PASSWORD) {
    return Response.json(
      { success: false, message: "Konfigurasi admin belum tersedia" },
      { status: 500 }
    );
  }

  if (authorization !== `Bearer ${env.ADMIN_PASSWORD}`) {
    return Response.json(
      { success: false, message: "Akses ditolak" },
      { status: 401 }
    );
  }

  try {
    const { results } = await env.DB.prepare(`
      SELECT
        id,
        student_name,
        class_name,
        subject,
        score,
        total_questions,
        created_at
      FROM results
      ORDER BY id DESC
    `).all();

    return Response.json(
      {
        success: true,
        results
      },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    return Response.json(
      { success: false, message: "Gagal mengambil data ujian" },
      { status: 500 }
    );
  }
}
