import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2';
import { getPool } from '@/lib/db';

type AdminRow = RowDataPacket & { task: number | null };

export async function GET() {
  try {
    const pool = getPool();
    const [rows] = await pool.query<AdminRow[]>('SELECT task FROM admin LIMIT 1;');
    const taskVal = rows?.[0]?.task ?? null;

    if (taskVal !== 1 && taskVal !== 2) {
      // 유효하지 않은 값은 null로 처리
      return NextResponse.json({ ok: false, task: null, error: 'INVALID_TASK' }, { status: 200 });
    }

    return NextResponse.json({ ok: true, task: taskVal });
  } catch (err) {
    console.error('DB ERROR', err);
    return NextResponse.json({ ok: false, task: null, error: 'SERVER_ERROR' }, { status: 500 });
  }
}
