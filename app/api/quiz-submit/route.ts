// app/api/quiz-submit/route.ts
import { NextResponse } from "next/server";
import { getPool } from "@/lib/db"; // ✅ pool 대신 getPool 가져오기
import type { ResultSetHeader } from "mysql2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type QuizSubmitBody = {
  id: string | number;
  voice_path: string;
  quiz: unknown; // 객체/배열/문자열 모두 허용
};

function isValidBody(b: unknown): b is QuizSubmitBody {
  if (typeof b !== "object" || b === null) return false;
  const o = b as Record<string, unknown>;
  const hasId = typeof o.id === "string" || typeof o.id === "number";
  const hasVoice = typeof o.voice_path === "string" && o.voice_path.trim().length > 0;
  const hasQuiz = Object.prototype.hasOwnProperty.call(o, "quiz"); // 존재만 확인
  return hasId && hasVoice && hasQuiz;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as unknown;

    if (!isValidBody(body)) {
      return NextResponse.json({ error: "missing_or_invalid_fields" }, { status: 400 });
    }

    const id = body.id;
    const voicePath = body.voice_path.trim();
    // quiz를 문자열로 저장(JSON 컬럼이면 MySQL이 파싱함)
    const quizValue = typeof body.quiz === "string" ? body.quiz : JSON.stringify(body.quiz);

    const pool = getPool(); // ✅ 여기서 풀 획득
    const conn = await pool.getConnection();
    try {
      await conn.query("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");

      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO submitted (id, voice_path, quiz)
         VALUES (?, ?, ?)`,
        [id, voicePath, quizValue]
      );

      return NextResponse.json({ ok: true, insertId: result.insertId ?? null });
    } finally {
      conn.release();
    }
  } catch (e) {
    console.error("[/api/quiz-submit] error:", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
