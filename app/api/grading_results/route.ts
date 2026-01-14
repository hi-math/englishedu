// app/api/grading_results/route.ts
import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SCORE_COLUMN_COUNT = 146;

const SCORE_COLUMNS = Array.from(
  { length: SCORE_COLUMN_COUNT },
  (_, i) => `score${i + 1}`,
);

type SavePayload = {
  studentId: number;
  raterId: string;
  scores: (number | null)[];
  rhythmA: number | null;
  rhythmB: number | null;
  rhythmC: number | null;
  rhythmD: number | null;
  cmt1: string;
  wcpm: number;
  cmt2: string;
  filename: number | null;
};

function isValidPayload(body: unknown): body is SavePayload {
  if (typeof body !== "object" || body === null) return false;
  const b = body as Record<string, unknown>;

  if (typeof b.studentId !== "number") return false;
  if (typeof b.raterId !== "string") return false;
  if (!Array.isArray(b.scores)) return false;

  return true;
}

// ---------- POST: 저장 ----------
export async function POST(req: Request) {
  let body: SavePayload;

  try {
    const json = (await req.json()) as unknown;
    if (!isValidPayload(json)) {
      return NextResponse.json({ error: "잘못된 요청 본문" }, { status: 400 });
    }
    body = json;
  } catch {
    return NextResponse.json({ error: "JSON 파싱 실패" }, { status: 400 });
  }

  const pool = await getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const normalizedScores: (number | null)[] = Array.from(
      { length: SCORE_COLUMN_COUNT },
      (_, i) => {
        const v = body.scores[i] ?? null;
        if (v === null) return null;
        if (Number.isFinite(v)) return v;
        return null;
      },
    );

    const insertSql = `
      INSERT INTO grading_results (
        id,
        rater,
        ${SCORE_COLUMNS.join(", ")},
        rhythm_a,
        rhythm_b,
        rhythm_c,
        rhythm_d,
        cmt1,
        wcpm,
        cmt2
      ) VALUES (
        ?,
        ?,
        ${SCORE_COLUMNS.map(() => "?").join(", ")},
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?
      )
    `;

    const insertParams: unknown[] = [
      body.studentId,
      body.raterId,
      ...normalizedScores,
      body.rhythmA,
      body.rhythmB,
      body.rhythmC,
      body.rhythmD,
      body.cmt1,
      body.wcpm,
      body.cmt2,
    ];

    await conn.query<ResultSetHeader>(insertSql, insertParams);

    if (body.filename !== null) {
      await conn.query<ResultSetHeader>(
        `
        UPDATE raters
        SET count = ?
        WHERE id = ?
        `,
        [body.filename, body.raterId],
      );
    }

    await conn.commit();

    return NextResponse.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    // eslint-disable-next-line no-console
    console.error("grading_results insert error:", err);
    return NextResponse.json(
      { error: "DB 처리 중 오류가 발생했습니다." },
      { status: 500 },
    );
  } finally {
    conn.release();
  }
}

// ---------- GET: 학생+채점자 기준 가장 최근 채점 ----------
type GradingRow = RowDataPacket & {
  id: number;
  rater: string;
  rhythm_a: number | null;
  rhythm_b: number | null;
  rhythm_c: number | null;
  rhythm_d: number | null;
  cmt1: string | null;
  wcpm: number | null;
  cmt2: string | null;
} & {
  [key: string]: unknown;
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const studentIdStr = url.searchParams.get("studentId");
  const raterId = url.searchParams.get("raterId");

  const studentId = Number(studentIdStr ?? "");

  if (!Number.isFinite(studentId) || !raterId) {
    return NextResponse.json(
      { error: "studentId, raterId가 필요합니다." },
      { status: 400 },
    );
  }

  const pool = await getPool();

  try {
    const [rows] = await pool.query<GradingRow[]>(
      `
      SELECT
        id,
        rater,
        ${SCORE_COLUMNS.join(", ")},
        rhythm_a,
        rhythm_b,
        rhythm_c,
        rhythm_d,
        cmt1,
        wcpm,
        cmt2
      FROM grading_results
      WHERE id = ? AND rater = ?
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [studentId, raterId],
    );

    if (rows.length === 0) {
      return NextResponse.json(null, { status: 200 });
    }

    const row = rows[0];

    const scores: (number | null)[] = SCORE_COLUMNS.map((col) => {
      const v = row[col] as number | null | undefined;
      if (v === null || v === undefined) return null;
      if (Number.isFinite(v)) return v;
      return null;
    });

    return NextResponse.json({
      studentId: row.id,
      raterId: row.rater,
      scores,
      rhythmA: row.rhythm_a,
      rhythmB: row.rhythm_b,
      rhythmC: row.rhythm_c,
      rhythmD: row.rhythm_d,
      cmt1: row.cmt1 ?? "",
      wcpm: row.wcpm ?? 0,
      cmt2: row.cmt2 ?? "",
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("grading_results GET error:", err);
    return NextResponse.json(
      { error: "채점 데이터 조회 실패" },
      { status: 500 },
    );
  }
}
