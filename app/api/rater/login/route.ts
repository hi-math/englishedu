// app/api/rater/login/route.ts
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import bcrypt from "bcryptjs";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LoginBodyIn = { id?: string; password?: string };
type LoginBody = { id: string; password: string };

type RaterRow = {
  id: string;
  pw: string; // bcrypt hash
  count: number | null;
  last_id: string | null;
  start_id: string | null;
};

function isValid(b: unknown): b is LoginBody {
  if (typeof b !== "object" || b === null) return false;
  const o = b as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id.trim() : "";
  const pw = typeof o.password === "string" ? o.password : "";
  return id.length > 0 && pw.length > 0;
}

// (선택) 라우트 헬스체크용 GET
export async function GET() {
  return NextResponse.json({ ok: true, ping: "rater/login" });
}

export async function POST(req: Request) {
  try {
    const raw = (await req.json()) as LoginBodyIn;
    if (!isValid(raw)) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT" },
        { status: 400 },
      );
    }

    const { id, password } = raw;
    const trimmedId = id.trim();
    const db = process.env.DB_NAME;

    if (!db) {
      return NextResponse.json(
        { ok: false, error: "SERVER_ERROR" },
        { status: 500 },
      );
    }

    const pool = getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      `
      SELECT id, pw, count, last_id, start_id
      FROM \`${db}\`.\`raters\`
      WHERE id = ?
      LIMIT 1
      `,
      [trimmedId],
    );

    if (!rows || rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "NOT_FOUND" },
        { status: 404 },
      );
    }

    const row = rows[0] as unknown as RaterRow;
    const okPw = await bcrypt.compare(password, row.pw);

    if (!okPw) {
      return NextResponse.json(
        { ok: false, error: "MISMATCH" },
        { status: 401 },
      );
    }

    const res = NextResponse.json({
      ok: true,
      rater: {
        id: row.id,
        count: typeof row.count === "number" ? row.count : 0,
        last_id: row.last_id,
        start_id: row.start_id,
      },
    });

    // ✅ 로그인 성공 쿠키 저장 (GradingPage에서 /api/rater/me로 읽을 값)
    res.cookies.set({
      name: "rater_id",
      value: row.id,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7일
    });

    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
