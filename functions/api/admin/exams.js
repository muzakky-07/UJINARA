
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
    const { results } = await env.DB.prepare(
      "SELECT * FROM exams ORDER BY id DESC"
    ).all();

    return Response.json({
      success: true,
      exams: results
    });

  } catch (error) {
    return Response.json(
      { success: false, message: "Gagal mengambil daftar ujian" },
      { status: 500 }
    );
  }
}

export async function onRequestPost({ request, env }) {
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
    const data = await request.json();

    const {
      title,
      subject,
      class_name,
      duration
    } = data;

    if (
      typeof title !== "string" || !title.trim() ||
      typeof subject !== "string" || !subject.trim() ||
      typeof class_name !== "string" || !class_name.trim() ||
      !Number.isInteger(duration) ||
      duration < 1 || duration > 600
    ) {
      return Response.json(
        { success: false, message: "Data ujian tidak valid" },
        { status: 400 }
      );
    }

    const result = await env.DB.prepare(`
      INSERT INTO exams
      (title, subject, class_name, duration)
      VALUES (?, ?, ?, ?)
    `).bind(
      title.trim(),
      subject.trim(),
      class_name.trim(),
      duration
    ).run();

    return Response.json({
      success: true,
      message: "Ujian berhasil ditambahkan",
      id: result.meta.last_row_id
    });

  } catch (error) {
    return Response.json(
      { success: false, message: "Gagal menambahkan ujian" },
      { status: 500 }
    );
  }
}

export async function onRequestPatch({ request, env }) {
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
    const data = await request.json();
    const { id, is_active } = data;

    if (
      !Number.isInteger(id) ||
      ![0, 1].includes(is_active)
    ) {
      return Response.json(
        { success: false, message: "Data tidak valid" },
        { status: 400 }
      );
    }

    const result = await env.DB.prepare(
      "UPDATE exams SET is_active = ? WHERE id = ?"
    ).bind(is_active, id).run();

    if (result.meta.changes === 0) {
      return Response.json(
        { success: false, message: "Ujian tidak ditemukan" },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      message: "Status ujian berhasil diperbarui"
    });

  } catch (error) {
    return Response.json(
      { success: false, message: "Gagal memperbarui status ujian" },
      { status: 500 }
    );
  }
}
