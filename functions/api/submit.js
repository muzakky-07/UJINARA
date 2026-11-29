export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const {
      student_name,
      class_name,
      subject,
      score,
      total_questions
    } = data;

    if (
      !student_name ||
      !class_name ||
      !subject ||
      !Number.isInteger(score) ||
      !Number.isInteger(total_questions)
    ) {
      return Response.json(
        { success: false, message: "Data tidak lengkap" },
        { status: 400 }
      );
    }

    await env.DB.prepare(`
      INSERT INTO results
      (student_name, class_name, subject, score, total_questions)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      student_name,
      class_name,
      subject,
      score,
      total_questions
    ).run();

    return Response.json({
      success: true,
      message: "Hasil ujian berhasil disimpan"
    });

  } catch (error) {
    return Response.json(
      { success: false, message: "Gagal menyimpan hasil ujian" },
      { status: 500 }
    );
  }
}
