
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const examId = Number(url.searchParams.get("exam_id"));

    if (!Number.isInteger(examId) || examId < 1) {
      return Response.json(
        {
          success: false,
          message: "ID ujian tidak valid."
        },
        { status: 400 }
      );
    }

    const exam = await env.DB.prepare(`
      SELECT id, title, subject
      FROM exams
      WHERE id = ?
    `).bind(examId).first();

    if (!exam) {
      return Response.json(
        {
          success: false,
          message: "Ujian tidak ditemukan."
        },
        { status: 404 }
      );
    }

    const { results } = await env.DB.prepare(`
      SELECT
        id,
        student_name,
        class_name,
        score,
        total_questions,
        started_at,
        created_at,

        CASE
          WHEN started_at IS NOT NULL
          THEN MAX(
            0,
            CAST(
              (julianday(created_at) - julianday(started_at)) * 86400
              AS INTEGER
            )
          )
          ELSE NULL
        END AS duration_seconds

      FROM results
      WHERE exam_id = ?

      ORDER BY
        score DESC,
        CASE WHEN started_at IS NULL THEN 1 ELSE 0 END ASC,
        duration_seconds ASC,
        created_at ASC,
        id ASC
    `).bind(examId).all();

    const leaderboard = results.map((item, index) => ({
      rank: index + 1,
      result_id: item.id,
      student_name: item.student_name,
      class_name: item.class_name,
      score: item.score,
      total_questions: item.total_questions,
      duration_seconds: item.duration_seconds,
      created_at: item.created_at
    }));

    return Response.json({
      success: true,
      exam,
      total_participants: leaderboard.length,
      leaderboard
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        message: "Gagal memuat papan peringkat."
      },
      { status: 500 }
    );
  }
}
