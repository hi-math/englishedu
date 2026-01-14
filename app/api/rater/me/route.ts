import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MeResponse = {
  raterId: string;
  count: number | null;
};

type RaterRow = RowDataPacket & {
  id: string;
  count: number | null;
};

export async function GET(req: Request) {
  try {
    const cookieHeader = req.headers.get("cookie") ?? "";

    // 🔹 실제 쿠키 이름: rater_id
    const match = /(?:^|;\s*)rater_id=([^;]+)/.exec(cookieHeader);
    const raterId = match?.[1] ? decodeURIComponent(match[1]) : null;

    if (!raterId) {
      console.warn("No rater_id cookie found:", cookieHeader);
      return NextResponse.json(
        { raterId: "-", count: null } satisfies MeResponse,
        { status: 401 },
      );
    }

    const pool = getPool();
    const [rows] = await pool.query<RaterRow[]>(
      "SELECT id, count FROM raters WHERE id = ? LIMIT 1",
      [raterId],
    );

    const row = rows[0];
    if (!row) {
      console.warn("No rater row for id:", raterId);
      return NextResponse.json(
        { raterId: "-", count: null } satisfies MeResponse,
        { status: 404 },
      );
    }

    return NextResponse.json(
      { raterId: row.id, count: row.count } satisfies MeResponse,
      { status: 200 },
    );
  } catch (err) {
    console.error("GET /api/rater/me error:", err);
    return NextResponse.json(
      { raterId: "-", count: null } satisfies MeResponse,
      { status: 500 },
    );
  }
}
