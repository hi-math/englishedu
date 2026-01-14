// app/api/grading_results/stats/route.ts
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { cookies } from "next/headers";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type GradedRow = {
  id: number; // 학생 ID
};

type StatsResponse = {
  completedUniqueCount: number;
  gradedIds: number[];
};

export async function GET() {
  try {
    // ✅ 여기만 수정
    const cookieStore = await cookies();
    const raterId = cookieStore.get("rater_id")?.value ?? null;

    const pool = await getPool();

    let rows: GradedRow[] = [];

    if (raterId) {
      const [result] = await pool.query<RowDataPacket[]>(
        "SELECT DISTINCT id FROM grading_results WHERE rater = ?",
        [raterId],
      );
      rows = result as GradedRow[];
    } else {
      const [result] = await pool.query<RowDataPacket[]>(
        "SELECT DISTINCT id FROM grading_results",
      );
      rows = result as GradedRow[];
    }

    const gradedIds = rows
      .map((r) => Number(r.id))
      .filter((n) => Number.isFinite(n));

    const body: StatsResponse = {
      completedUniqueCount: gradedIds.length,
      gradedIds,
    };

    return NextResponse.json(body);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("GET /api/grading_results/stats error", err);
    const body: StatsResponse = { completedUniqueCount: 0, gradedIds: [] };
    return NextResponse.json(body, { status: 500 });
  }
}
