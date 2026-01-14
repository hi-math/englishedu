// app/api/question/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 허용 선택지 고정 튜플
const ANSWER_KEYS = ["A", "B", "C", "D", "E", "F", "G"] as const;

// A~G 모두 허용 (상위 호환)
const ANSWER = z
  .union([
    z.literal("A"),
    z.literal("B"),
    z.literal("C"),
    z.literal("D"),
    z.literal("E"),
    z.literal("F"),
    z.literal("G"),
  ])
  .nullable();

const Q_KEYS = [
  "q1",
  "q2",
  "q3",
  "q4",
  "q5",
  "q6",
  "q7",
  "q8",
  "q9",
  "q10",
  "q11",
  "q12",
  "q13",
  "q14",
  "q15",
  "q16",
  "q17",
  "q18",
  "q19",
  "q20",
  "q21",
  "q22",
] as const;

type OptionKey = z.infer<typeof ANSWER>;
type QuestionKey = (typeof Q_KEYS)[number];
type AnswerKey = (typeof ANSWER_KEYS)[number];

const BodySchema = z.object({
  id: z.string().min(1, "id는 필수입니다."),
  q1: ANSWER.optional(),
  q2: ANSWER.optional(),
  q3: ANSWER.optional(),
  q4: ANSWER.optional(),
  q5: ANSWER.optional(),
  q6: ANSWER.optional(),
  q7: ANSWER.optional(),
  q8: ANSWER.optional(),
  q9: ANSWER.optional(),
  q10: ANSWER.optional(),
  q11: ANSWER.optional(),
  q12: ANSWER.optional(),
  q13: ANSWER.optional(),
  q14: ANSWER.optional(),
  q15: ANSWER.optional(),
  q16: ANSWER.optional(),
  q17: ANSWER.optional(),
  q18: ANSWER.optional(),
  q19: ANSWER.optional(),
  q20: ANSWER.optional(),
  q21: ANSWER.optional(),
  q22: ANSWER.optional(),
});

// 타입가드: string -> AnswerKey
function isAnswerKey(s: string): s is AnswerKey {
  return (ANSWER_KEYS as readonly string[]).includes(s);
}

// "A"~"G"|null 이외는 null 처리
function norm(v: unknown): OptionKey {
  if (typeof v !== "string") return null;
  const u = v.toUpperCase();
  return isAnswerKey(u) ? u : null;
}

export async function POST(req: Request) {
  try {
    const json: unknown = await req.json().catch(() => {
      throw new Error("잘못된 JSON 형식입니다.");
    });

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

    const data = parsed.data;

    // 요청에 들어온 값만 정규화하고, 나머지는 null(→ COALESCE로 기존값 유지)
    const normalized = Q_KEYS.reduce<Record<QuestionKey, OptionKey>>(
      (acc, k) => {
        acc[k] = norm(data[k as keyof typeof data]);
        return acc;
      },
      {
        q1: null,
        q2: null,
        q3: null,
        q4: null,
        q5: null,
        q6: null,
        q7: null,
        q8: null,
        q9: null,
        q10: null,
        q11: null,
        q12: null,
        q13: null,
        q14: null,
        q15: null,
        q16: null,
        q17: null,
        q18: null,
        q19: null,
        q20: null,
        q21: null,
        q22: null,
      },
    );

    const { id } = data;
    const pool = getPool();

    // id가 PK/UNIQUE 라고 가정
    const columns = ["id", ...Q_KEYS];
    const placeholders = Array(columns.length).fill("?").join(", ");

    // null은 기존값 유지
    const updateSet = Q_KEYS.map(
      (k) => `${k} = COALESCE(new.${k}, question.${k})`,
    ).join(", ");

    const sql = `
      INSERT INTO question (${columns.join(", ")})
      VALUES (${placeholders})
      AS new
      ON DUPLICATE KEY UPDATE
        ${updateSet}
    `;

    const params: unknown[] = [id, ...Q_KEYS.map((k) => normalized[k])];
    await pool.execute(sql, params);

    return NextResponse.json({ ok: true, id });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "서버 오류가 발생했습니다.";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
