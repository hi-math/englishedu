// app/api/final-submit/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import type { RowDataPacket } from "mysql2/promise";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 기대 테이블 (예시)
 *
 * CREATE TABLE `question` (
 *   `id` VARCHAR(191) PRIMARY KEY,
 *   `q1` CHAR(1) NULL,  ... `q22` CHAR(1) NULL,
 *   KEY (`id`)
 * ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
 *
 * CREATE TABLE `final_submission` (
 *   `id` VARCHAR(191) PRIMARY KEY,
 *   `q1` CHAR(1) NOT NULL, ... `q22` CHAR(1) NOT NULL,
 *   `submitted_at` DATETIME(3) NOT NULL,
 *   KEY (`id`)
 * ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
 */

const Q_KEYS = [
  "q1",  "q2",  "q3",  "q4",  "q5",  "q6",  "q7",  "q8",  "q9",  "q10", "q11",
  "q12", "q13", "q14", "q15", "q16", "q17", "q18", "q19", "q20", "q21", "q22",
] as const;

type QuestionKey = typeof Q_KEYS[number];

const BodySchema = z.object({
  id: z.string().min(1, "id는 필수입니다."),
});

// 허용값
const ABC = new Set(["A", "B", "C"]);
const AG  = new Set(["A", "B", "C", "D", "E", "F", "G"]);

// 각 문항별 허용값(문제 타입에 맞춰 조정)
const ABC_INDEXES = new Set<number>([
  1, 2, 3, 4, 5, 6, // part1
  7, 8, 9, 10, 11, 12, // part2
  19, 20, 21, 22, // part4
]);
const AG_INDEXES = new Set<number>([13, 14, 15, 16, 17, 18]); // part3

function toQNum(k: QuestionKey): number {
  return parseInt(k.slice(1), 10);
}

function isValidAnswer(k: QuestionKey, v: unknown): boolean {
  if (typeof v !== "string" || v.length !== 1) return false;
  const upper = v.toUpperCase();
  const qn = toQNum(k);
  if (ABC_INDEXES.has(qn)) return ABC.has(upper);
  if (AG_INDEXES.has(qn)) return AG.has(upper);
  // 기본은 더 엄격하게 막기
  return false;
}

export async function POST(req: Request) {
  try {
    const json = await req.json().catch(() => ({}));
    const parsed = BodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "검증 실패",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 },
      );
    }

    const { id } = parsed.data;
    const pool = getPool();

    // 1) question 테이블에서 해당 사용자 답안 가져오기
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ${Q_KEYS.join(", ")} FROM question WHERE id = ? LIMIT 1`,
      [id],
    );

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "임시 저장된 답안을 찾을 수 없습니다." },
        { status: 404 },
      );
    }

    const row = rows[0] as RowDataPacket & Record<QuestionKey, string | null>;


    // 2) 누락/유효성 검사
    const missing: number[] = [];
    const invalid: number[] = [];

    for (const k of Q_KEYS) {
      const v = row[k];
      if (v == null) {
        missing.push(toQNum(k));
        continue;
      }
      if (!isValidAnswer(k, v)) {
        invalid.push(toQNum(k));
      }
    }

    if (missing.length > 0 || invalid.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "답안이 누락되었거나 허용값을 벗어났습니다.",
          missing,
          invalid,
        },
        { status: 400 },
      );
    }

    // 3) 최종 제출 테이블에 업서트
    const submittedAt = new Date();

    // INSERT ... AS new ... ON DUPLICATE KEY UPDATE 패턴(질의문 일관성 유지)
    const columns = ["id", ...Q_KEYS, "submitted_at"] as const;
    const placeholders = Array(columns.length).fill("?").join(", ");

    const updateSet = [
      ...Q_KEYS.map((k) => `${k} = new.${k}`),
      "submitted_at = new.submitted_at",
    ].join(", ");

    const sql = `
      INSERT INTO final_submission (${columns.join(", ")})
      VALUES (${placeholders})
      AS new
      ON DUPLICATE KEY UPDATE
        ${updateSet}
    `;

    const params: unknown[] = [
      id,
      ...Q_KEYS.map((k) => {
        const v = row[k];
        return typeof v === "string" ? v.toUpperCase() : v;
      }),
      submittedAt,
    ];

    await pool.execute(sql, params);

    // 선택: 완료 후 question 테이블의 행을 보존/아카이브/삭제할지는 비즈니스 룰에 맞춰 처리
    // 예) await pool.execute("DELETE FROM question WHERE id = ?", [id]);

    return NextResponse.json(
      { ok: true, id, submittedAt: submittedAt.toISOString() },
      { status: 200 },
    );
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    return NextResponse.json(
      { ok: false, error: "서버 내부 오류가 발생했습니다." },
      { status: 500 },
    );
  }
}
