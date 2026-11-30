
function isAuthorized(request, env) {
  return request.headers.get('Authorization') ===
    `Bearer ${env.ADMIN_PASSWORD}`;
}

export async function onRequestGet({ request, env }) {
  if (!isAuthorized(request, env)) {
    return Response.json(
      { success: false, message: 'Tidak diizinkan.' },
      { status: 401 }
    );
  }

  const examId = new URL(request.url).searchParams.get('exam_id');

  try {
    let result;

    if (examId) {
      result = await env.DB.prepare(
        'SELECT * FROM questions WHERE exam_id = ? ORDER BY id ASC'
      ).bind(examId).all();
    } else {
      result = await env.DB.prepare(
        'SELECT * FROM questions ORDER BY id ASC'
      ).all();
    }

    return Response.json({
      success: true,
      questions: result.results
    });
  } catch (error) {
    return Response.json(
      { success: false, message: 'Gagal mengambil soal.' },
      { status: 500 }
    );
  }
}

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) {
    return Response.json(
      { success: false, message: 'Tidak diizinkan.' },
      { status: 401 }
    );
  }

  try {
    const data = await request.json();

    const examId = Number(data.exam_id);
    const question = String(data.question_text || '').trim();

    const options = [
      data.option_a,
      data.option_b,
      data.option_c,
      data.option_d,
      data.option_e
    ].map(value => String(value || '').trim());

    const answer = String(data.correct_answer || '').toUpperCase();
    const explanation = String(data.explanation || '').trim();

    if (
      !Number.isInteger(examId) || examId < 1 ||
      !question ||
      options.some(option => !option) ||
      !['A', 'B', 'C', 'D', 'E'].includes(answer)
    ) {
      return Response.json(
        { success: false, message: 'Data soal belum lengkap.' },
        { status: 400 }
      );
    }

    const exam = await env.DB.prepare(
      'SELECT id FROM exams WHERE id = ?'
    ).bind(examId).first();

    if (!exam) {
      return Response.json(
        { success: false, message: 'Ujian tidak ditemukan.' },
        { status: 404 }
      );
    }

    const result = await env.DB.prepare(`
      INSERT INTO questions (
        exam_id, question_text,
        option_a, option_b, option_c, option_d, option_e,
        correct_answer, explanation
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      examId,
      question,
      ...options,
      answer,
      explanation
    ).run();

    return Response.json({
      success: true,
      message: 'Soal berhasil disimpan.',
      id: result.meta.last_row_id
    });

  } catch (error) {
    return Response.json(
      { success: false, message: 'Gagal menyimpan soal.' },
      { status: 500 }
    );
  }
}
