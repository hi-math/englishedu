import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import bcrypt from "bcryptjs";

interface AdminRow extends RowDataPacket {
  pw: string | number; // DB가 INT여도 안전하게 받기
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function mustEnv(key: string) {
  const v = process.env[key];
  if (!v) throw new Error(`ENV ${key} is missing`);
  return v;
}

// bcrypt 해시 형태 감지
const BCRYPT_RE = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

export async function POST(req: NextRequest) {
  try {
    const { password } = (await req.json()) as { password?: string };
    if (typeof password !== "string" || password.length === 0) {
      return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
    }

    const input = password.trim();

    const conn = await mysql.createConnection({
      host: mustEnv("DB_HOST"),
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
      user: mustEnv("DB_USER"),
      password: mustEnv("DB_PASSWORD"),
      database: mustEnv("DB_NAME"),
    });

    // ✅ 특정 행 지정: 스키마에 맞게 WHERE 절 조정
    const [rows] = await conn.execute<AdminRow[]>(
      "SELECT pw FROM admin WHERE id = 1 LIMIT 1",
    );
    await conn.end();

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ ok: false, error: "NO_ADMIN_ROW" }, { status: 500 });
    }

    // number | string 모두 대응해 안전하게 문자열화 + trim
    const storedRaw = rows[0].pw;
    const storedStr = String(storedRaw ?? "").trim();

    let isMatch = false;

    if (BCRYPT_RE.test(storedStr)) {
      // DB에 bcrypt 해시가 저장된 경우
      isMatch = await bcrypt.compare(input, storedStr);
    } else {
      // 평문 비교 (INT였던 경우에도 문자열로 비교)
      // 필요시 숫자 비교까지 보강:
      // - 둘 다 숫자만이라면 Number 비교도 수행
      if (/^\d+$/.test(storedStr) && /^\d+$/.test(input)) {
        isMatch = Number(input) === Number(storedStr);
      } else {
        isMatch = input === storedStr;
      }
    }

    if (!isMatch) {
      return NextResponse.json({ ok: false, error: "MISMATCH" }, { status: 401 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
