// ✅ Node.js 런타임 고정
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

let pool: mysql.Pool | null = null;
function getPool(): mysql.Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD, // ✅ DB_PASS → DB_PASSWORD
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

type ReqBody = {
  pw?: string;
  task?: number | string;
};

function toTaskNumber(input: ReqBody["task"]): 1 | 2 | null {
  if (input === 1 || input === "1" || input === "과제1") return 1;
  if (input === 2 || input === "2" || input === "과제2") return 2;
  const n = Number(input);
  if (n === 1 || n === 2) return n as 1 | 2;
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { pw, task } = (await req.json()) as ReqBody;

    const fields: string[] = [];
    const values: (string | number)[] = [];

    // 비밀번호가 있으면 해시/평문 저장
    if (typeof pw === "string" && pw.length > 0) {
      const useHash = (process.env.ADMIN_PW_HASHED ?? "true").toLowerCase() === "true";
      const finalPw = useHash ? await bcrypt.hash(pw, 10) : pw;
      fields.push("pw = ?");
      values.push(finalPw);
    }

    // 과제가 있으면 숫자 1/2 변환 후 저장
    const taskNum = toTaskNumber(task);
    if (taskNum !== null) {
      fields.push("task = ?");
      values.push(taskNum);
    }

    if (fields.length === 0) {
      return NextResponse.json({ ok: false, error: "NO_FIELDS" }, { status: 400 });
    }

    const db = getPool();
    const [result] = await db.execute<mysql.ResultSetHeader>(
      `UPDATE admin SET ${fields.join(", ")} WHERE id = 1 LIMIT 1`,
      values,
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ ok: false, error: "NO_ROW_UPDATED" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[/api/admin/update] ERROR:", err);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
