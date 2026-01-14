"use client";

import { Suspense, useCallback, useEffect, useId, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QuestionPanel from "@/components/QuestionPanel";

export const dynamic = "force-dynamic"; // 정적 프리렌더 회피(필요 시 유지)

// URL ?q= 파라미터를 읽어 index를 세팅하는 서브컴포넌트
function ParamIndexSync({
  max,
  setIndex,
}: {
  max: number;
  setIndex: React.Dispatch<React.SetStateAction<number>>;
}) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const raw = searchParams.get("q");
    if (!raw) return;
    const oneBased = Number(raw);
    if (!Number.isFinite(oneBased)) return;

    // 1~max 범위로 클램프한 뒤 0-based index로 변환
    const nextIndex = Math.min(Math.max(oneBased - 1, 0), max - 1);
    setIndex(nextIndex);
  }, [searchParams, max, setIndex]);

  return null;
}

type OptionKey = "A" | "B" | "C";
type Option = { key: OptionKey; text: string };
type Question = {
  id: number;
  title: string;
  memo: string;
  options: Option[];
  ask: string;
};

type PartKey = "part1Saved" | "part2Saved" | "part3Saved" | "part4Saved";

const PART_PATH: Record<1 | 2 | 3 | 4, string> = {
  1: "/page1",
  2: "/page2",
  3: "/page3",
  4: "/page4",
};

export default function Page1() {
  const qId = useId();
  const router = useRouter();

  const QUESTIONS: Question[] = useMemo(
    () => [
      {
        id: 1,
        title: "1. 메모를 읽고 알맞은 답을 고르시오(A, B, 또는 C).",
        memo:
          "Danny <br/><br/> If you have time after dinner, please check my computer. " +
          "My email isn’t working, and I’m not receiving any messages.  I’d do it myself, but I won’t be home until late. " +
          "<br/><br/> Love, <br/> Mom",
        ask: "Danny의 엄마가 그에게 하길 원하는 것은?",
        options: [
          { key: "A", text: "이메일 보내기" },
          { key: "B", text: "컴퓨터 고치기" },
          { key: "C", text: "저녁 요리하기" },
        ],
      },
      {
        id: 2,
        title: "2. 표지판을 읽고 알맞은 답을 고르시오(A, B, 또는 C).",
        memo:
          "<b>Friday</b> <br/> If you are coming on the museum trip, the bus will leave from outside the sports center at 9 a.m. " +
          "Students going to the theatre will need to make their own travel arrangements.",
        ask: "이 버스가 가는 곳은?",
        options: [
          { key: "A", text: "스포츠 센터" },
          { key: "B", text: "극장" },
          { key: "C", text: "박물관" },
        ],
      },
      {
        id: 3,
        title: "3. 문자 메시지를 읽고 알맞은 답을 고르시오(A, B, 또는 C).",
        memo:
          "Hi Uncle Toby - can I come round at 6 p.m. today to get your guitar? I forgot to bring mine home from school, " +
          "and I need to practice before my lesson tomorrow. Brett",
        ask: "Brett이 이 문자를 보낸 이유는?",
        options: [
          { key: "A", text: "기타를 빌리고 싶어서" },
          { key: "B", text: "삼촌 Toby의 집에 기타를 두고 와서" },
          { key: "C", text: "기타를 배우기 시작하고 싶어서" },
        ],
      },
      {
        id: 4,
        title: "4. 안내문을 읽고 알맞은 답을 고르시오(A, B, 또는 C)",
        memo:
          "<b>Runners’ club</b> <br/> All students are welcome to join us every morning for a run down to Lake Norminster. " +
          'We start at 7:25 a.m. outside the science building, and we finish at the sports hall at 8:15 a.m.',
        ask: "달리기를 시작하는 곳은?",
        options: [
          { key: "A", text: "체육관 근처" },
          { key: "B", text: "과학관 앞" },
          { key: "C", text: "Norminster 호수" },
        ],
      },
      {
        id: 5,
        title: "5. 이메일을 읽고 알맞은 답을 고르시오(A, B, 또는 C).",
        memo:
          'TO: Liz<br/> FROM: Amy <br/>SUBJECT: Science<br/><br/><i>Liz,<br/>How are you finding the science homework? ' +
          "Do you know the answer to question three? I couldn’t find it in the book, and I called Robert to ask him, but he didn’t know.</i>",
        ask: "Amy가 Liz에게 원하는 것은?",
        options: [
          { key: "A", text: "책 빌려주기" },
          { key: "B", text: "Robert의 전화번호 보내기" },
          { key: "C", text: "숙제 돕기" },
        ],
      },
      {
        id: 6,
        title: "6. 편지를 읽고 알맞은 답을 고르시오(A, B, 또는 C).",
        memo:
          "Dear Hugh,<br/> I heard you’re going on the ski trip. You can take my warm jacket if you like." +
          "You’ll be cold without it, and I won’t need it until January.<br/>Martin",
        ask: "Martin이 Hugh에게 편지를 쓰는 목적은?",
        options: [
          { key: "A", text: "무엇인가를 빌려주겠다고 제안하기 위해" },
          { key: "B", text: "무엇인가를 빌려 달라고 부탁하기 위해" },
          { key: "C", text: "무엇인가를 하라고 말하기 위해" },
        ],
      },
    ],
    [],
  );

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, OptionKey | null>>({});
  const [showModal, setShowModal] = useState(false);
  const [missingList, setMissingList] = useState<number[]>([]);
  const [modalMode, setModalMode] = useState<"incomplete" | "complete" | null>(null);

  const [partSaved, setPartSaved] = useState<Record<PartKey, boolean>>({
    part1Saved: false,
    part2Saved: false,
    part3Saved: false,
    part4Saved: false,
  });

  const [showFinalModal, setShowFinalModal] = useState(false);
  const [finalMissing, setFinalMissing] = useState<number[]>([]);
  const [finalSubmitting, setFinalSubmitting] = useState(false);

  const getUserId = useCallback((): string | null => {
    try {
      return typeof window !== "undefined" ? localStorage.getItem("userId") : null;
    } catch {
      return null;
    }
  }, []);

  const readAnswerFromLS = useCallback((qnum: number): OptionKey | null => {
    try {
      const v = localStorage.getItem(`q${qnum}`);
      if (!v) return null;
      const u = v.toUpperCase();
      return ["A", "B", "C", "D", "E", "F", "G"].includes(u) ? (u as OptionKey) : null;
    } catch {
      return null;
    }
  }, []);

  // 초기화: partSaved 복원 + q1~q6 복원
  useEffect(() => {
    try {
      const p1 = localStorage.getItem("part1Saved") === "true";
      const p2 = localStorage.getItem("part2Saved") === "true";
      const p3 = localStorage.getItem("part3Saved") === "true";
      const p4 = localStorage.getItem("part4Saved") === "true";
      setPartSaved({ part1Saved: p1, part2Saved: p2, part3Saved: p3, part4Saved: p4 });
    } catch {
      // ignore
    }
    setAnswers((prev) => {
      const next = { ...prev };
      for (let q = 1; q <= 6; q += 1) {
        next[q] = readAnswerFromLS(q);
      }
      return next;
    });
  }, [readAnswerFromLS]);

  const safeIndex = Math.min(Math.max(index, 0), QUESTIONS.length - 1);
  const current = QUESTIONS[safeIndex];
  const selected = current ? answers[current.id] ?? null : null;

  const onChange = useCallback(
    (k: OptionKey) => {
      const q = QUESTIONS[safeIndex];
      if (!q) return;
      setAnswers((prev) => ({ ...prev, [q.id]: k }));
      try {
        localStorage.setItem(`q${q.id}`, k);
      } catch {
        // ignore
      }
    },
    [QUESTIONS, safeIndex],
  );

  const saveAnswersDraft = useCallback(async (): Promise<boolean> => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return false;
    }
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 1; q <= 6; q += 1) {
      const v = answers[q] ?? readAnswerFromLS(q);
      payload[`q${q}`] = v ?? null;
    }
    try {
      const res = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data?.error || `서버 오류: ${res.status}`);
      }
      try {
        localStorage.setItem("part1Saved", "true");
        setPartSaved((prev) => ({ ...prev, part1Saved: true }));
      } catch {
        // ignore
      }
      return true;
    } catch (e) {
      alert(e instanceof Error ? e.message : "임시저장에 실패했습니다.");
      return false;
    }
  }, [answers, getUserId, readAnswerFromLS]);

  const jumpTo = useCallback(
    (i: number) => {
      if (i < 0 || i >= QUESTIONS.length) return;
      setIndex(i);
    },
    [QUESTIONS.length],
  );

  const gotoPart = useCallback(
    (part: 1 | 2 | 3 | 4) => {
      router.push(PART_PATH[part]);
    },
    [router],
  );

  const handlePrev = useCallback(async () => {
    if (safeIndex === 0) {
      alert("첫번째 문항입니다.");
      return;
    }
    const ok = await saveAnswersDraft();
    if (!ok) return;
    setIndex((i) => Math.max(0, i - 1));
  }, [safeIndex, saveAnswersDraft]);

  const handleNext = useCallback(async () => {
    const ok = await saveAnswersDraft();
    if (!ok) return;
    if (safeIndex === QUESTIONS.length - 1) {
      router.push(PART_PATH[2]); // 6번 다음은 page2
      return;
    }
    setIndex((i) => Math.min(QUESTIONS.length - 1, i + 1));
  }, [safeIndex, saveAnswersDraft, router, QUESTIONS.length]);

  const computeMissingAll = useCallback((): number[] => {
    const miss: number[] = [];
    for (let q = 1; q <= 22; q += 1) {
      const v = readAnswerFromLS(q);
      if (v == null) miss.push(q);
    }
    return miss;
  }, [readAnswerFromLS]);

  const handleFinalSubmitClick = useCallback(async () => {
    const ok = await saveAnswersDraft();
    if (!ok) return;
    const missing = computeMissingAll();
    setFinalMissing(missing);
    setShowFinalModal(true);
  }, [computeMissingAll, saveAnswersDraft]);

  const doFinalSubmit = useCallback(async () => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return;
    }
    setFinalSubmitting(true);
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 1; q <= 22; q += 1) {
      const v = readAnswerFromLS(q);
      payload[`q${q}`] = v ?? null;
    }
    try {
      const res = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data?.error || `서버 오류: ${res.status}`);
      }
      setShowFinalModal(false);
      router.push("/");
    } catch (e) {
      alert(e instanceof Error ? e.message : "최종 제출에 실패했습니다.");
    } finally {
      setFinalSubmitting(false);
    }
  }, [getUserId, readAnswerFromLS, router]);

  if (!current) {
    return (
      <div className="flex min-h-screen w-screen items-center justify-center bg-stone-50 text-stone-800">
        <p className="text-lg">문항 데이터가 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-screen bg-stone-50 text-stone-800">
      {/* Suspense 경계: URL ?q= 동기화 */}
      <Suspense fallback={null}>
        <ParamIndexSync max={QUESTIONS.length} setIndex={setIndex} />
      </Suspense>

      {/* 상단바 */}
      <header className="sticky top-0 z-40 h-20 bg-amber-500 text-white shadow relative">
        <h1 className="absolute left-0 top-1/2 -translate-y-1/2 px-4 md:px-6 text-2xl font-semibold tracking-tight md:text-3xl">
          Part 1 (1-6번)
        </h1>

        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex h-10 items-center justify-center rounded-md bg-white/90 px-4 text-sm font-semibold text-amber-800 ring-1 ring-white/60 transition-colors hover:bg-white"
              aria-label="이전 문항"
            >
              이전
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex h-10 items-center justify-center rounded-md bg-white/90 px-4 text-sm font-semibold text-amber-800 ring-1 ring-white/60 transition-colors hover:bg-white"
              aria-label="다음 문항"
            >
              다음
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleFinalSubmitClick}
          className="absolute right-4 md:right-6 top-1/2 -translate-y-1/2 inline-flex h-12 items-center justify-center rounded-lg bg-emerald-600 px-6 text-base font-bold text-white shadow ring-2 ring-emerald-300 transition hover:bg-emerald-700 active:translate-y-[1px]"
          aria-label="최종 제출"
        >
          최종 제출
        </button>
      </header>

      {/* 본문 */}
      <main className="grid h-[calc(100vh-5rem)] w-screen grid-cols-1 gap-0 md:grid-cols-[1fr_210px]">
        <section className="h-full overflow-auto bg-white px-4 py-6 text-[17px] ring-1 ring-stone-200 md:px-8 md:text-[18px]">
          <div className="mx-auto w-full max-w-[800px]">
            <QuestionPanel qId={qId} question={current} selected={selected} onChange={onChange} />
          </div>
        </section>

        {/* 네비게이션 사이드 */}
        <aside className="hidden h-full bg-stone-50 shadow-inner ring-1 ring-stone-200 md:grid md:grid-cols-[110px_1fr] md:grid-rows-9">
          <button
            type="button"
            onClick={() => gotoPart(1)}
            className={[
              "col-start-1 row-start-1 row-span-6 flex items-center justify-center border-r border-b border-stone-200 text-base",
              partSaved.part1Saved
                ? "bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-300"
                : "text-stone-700 hover:bg-stone-100",
            ].join(" ")}
            aria-label="Part 1로 이동"
          >
            Part 1
          </button>
          <button
            type="button"
            onClick={() => gotoPart(2)}
            className={[
              "col-start-1 row-start-[7] flex items-center justify-center border-r border-b border-stone-200 text-base",
              partSaved.part2Saved
                ? "bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-300"
                : "text-stone-700 hover:bg-stone-100",
            ].join(" ")}
            aria-label="Part 2로 이동"
          >
            Part 2
          </button>
          <button
            type="button"
            onClick={() => gotoPart(3)}
            className={[
              "col-start-1 row-start-[8] flex items-center justify-center border-r border-b border-stone-200 text-base",
              partSaved.part3Saved
                ? "bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-300"
                : "text-stone-700 hover:bg-stone-100",
            ].join(" ")}
            aria-label="Part 3로 이동"
          >
            Part 3
          </button>
          <button
            type="button"
            onClick={() => gotoPart(4)}
            className={[
              "col-start-1 row-start-[9] flex items-center justify-center border-r border-stone-200 text-base",
              partSaved.part4Saved
                ? "bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-300"
                : "text-stone-700 hover:bg-stone-100",
            ].join(" ")}
            aria-label="Part 4로 이동"
          >
            Part 4
          </button>

          {QUESTIONS.map((q, i) => {
            const isCurrent = safeIndex === i;
            const answered = (answers[q.id] ?? null) != null;

            const base =
              "col-start-2 w-full border-b border-stone-200 px-2 py-3 text-center text-base transition active:translate-y-[1px]";
            const idle = "bg-stone-100 text-stone-600 hover:bg-stone-200";
            const currentCls = "bg-amber-50 font-semibold text-amber-800 ring-1 ring-amber-300";
            const answeredCls = "bg-emerald-50 font-medium text-emerald-900 ring-1 ring-emerald-300";

            const stateCls = isCurrent ? currentCls : answered ? answeredCls : idle;

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => jumpTo(i)}
                className={[base, stateCls].join(" ")}
                style={{ gridRowStart: i + 1 }}
                aria-current={isCurrent ? "true" : "false"}
                aria-pressed={isCurrent ? "true" : "false"}
              >
                {q.id}
              </button>
            );
          })}

          <div
            className="col-start-2 h-full w-full grid place-items-center border-b border-stone-200 bg-stone-100 px-2 text-center text-sm text-stone-700 md:text-base"
            style={{ gridRowStart: 7 }}
          >
            7-12
          </div>
          <div
            className="col-start-2 h-full w-full grid place-items-center border-b border-stone-200 bg-stone-100 px-2 text-center text-sm text-stone-700 md:text-base"
            style={{ gridRowStart: 8 }}
          >
            13-18
          </div>
          <div
            className="col-start-2 h-full w-full grid place-items-center border-b border-stone-200 bg-stone-100 px-2 text-center text-sm text-stone-700 md:text-base"
            style={{ gridRowStart: 9 }}
          >
            19-22
          </div>
        </aside>
      </main>

      {/* 최종 제출 모달 */}
      {showFinalModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg">
            {finalMissing.length > 0 ? (
              <>
                <h2 className="mb-3 text-lg font-semibold">제출하지 않은 문항이 있습니다.</h2>
                <p className="mb-4 text-sm text-stone-700">미제출 문항: {finalMissing.join(", ")}</p>
                <p className="mb-6 text-sm text-stone-700">
                  그래도 제출하시겠습니까? 제출하면 현재까지의 답안이 저장됩니다.
                </p>
              </>
            ) : (
              <>
                <h2 className="mb-3 text-lg font-semibold">모든 문항이 선택되었습니다.</h2>
                <p className="mb-6 text-sm text-stone-700">최종 제출을 진행합니다.</p>
              </>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFinalModal(false)}
                className="rounded-md border border-stone-300 bg-white px-4 py-2 text-stone-800 hover:bg-stone-100"
              >
                취소
              </button>
              <button
                type="button"
                onClick={doFinalSubmit}
                disabled={finalSubmitting}
                className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {finalSubmitting ? "제출 중..." : "제출"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
