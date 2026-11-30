
export async function onRequestGet({ request, env }) {
  try {
    const examId = Number(
      new URL(request.url).searchParams.get("exam_id")
    );

    if (!Number.isInteger(examId) || examId < 1) {
      return Response.json(
        { success: false, message: "ID ujian tidak valid." },
        { status: 400 }
      );
    }

    const exam = await env.DB.prepare(`
      SELECT id FROM exams
      WHERE id = ? AND is_active = 1
    `).bind(examId).first();

    if (!exam) {
      return Response.json(
        { success: false, message: "Ujian tidak tersedia." },
        { status: 404 }
      );
    }

    const { results } = await env.DB.prepare(`
      SELECT id, question_text,
             option_a, option_b, option_c, option_d, option_e
      FROM questions
      WHERE exam_id = ?
      ORDER BY id ASC
    `).bind(examId).all();

    return Response.json({
      success: true,
      questions: results
    });

  } catch (error) {
    return Response.json(
      { success: false, message: "Gagal mengambil soal." },
      { status: 500 }
    );
  }
}
