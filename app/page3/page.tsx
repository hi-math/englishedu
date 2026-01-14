// app/page3.tsx
"use client";

import { useEffect, useId, useMemo, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

type BlankKey = "A" | "B" | "C" | "D" | "E" | "F" | "G";
type PartKey = "part1Saved" | "part2Saved" | "part3Saved" | "part4Saved";

const BLANK_NUMS = [13, 14, 15, 16, 17, 18] as const;

const PART_PATH: Record<1 | 2 | 3 | 4, string> = {
  1: "/page1",
  2: "/page2",
  3: "/page3",
  4: "/page4",
};

export default function Page3() {
  const router = useRouter();
  const docId = useId();

  // 13~18번 빈칸 선택값
  const [blanks, setBlanks] = useState<Record<number, BlankKey | null>>({
    13: null,
    14: null,
    15: null,
    16: null,
    17: null,
    18: null,
  });

  // 파트 저장 상태 (좌측 라벨 에메랄드 표시)
  const [partSaved, setPartSaved] = useState<Record<PartKey, boolean>>({
    part1Saved: false,
    part2Saved: false,
    part3Saved: false,
    part4Saved: false,
  });

  // 최종 제출 모달
  const [showFinalModal, setShowFinalModal] = useState(false);
  const [finalMissing, setFinalMissing] = useState<number[]>([]);
  const [finalSubmitting, setFinalSubmitting] = useState(false);

  // ✅ 최초 로드시: localStorage에서 13~18 복원(초기화/삭제 금지)
  useEffect(() => {
    const next: Record<number, BlankKey | null> = {
      13: null,
      14: null,
      15: null,
      16: null,
      17: null,
      18: null,
    };
    try {
      for (let q = 13; q <= 18; q += 1) {
        const v = localStorage.getItem(`blank-${q}`);
        if (v) {
          const u = v.toUpperCase();
          if (["A", "B", "C", "D", "E", "F", "G"].includes(u)) {
            next[q] = u as BlankKey;
          }
        }
      }
    } catch {
      // ignore
    }
    setBlanks(next);
  }, []);

  // 좌측 라벨 상태 복원
  useEffect(() => {
    try {
      setPartSaved({
        part1Saved: localStorage.getItem("part1Saved") === "true",
        part2Saved: localStorage.getItem("part2Saved") === "true",
        part3Saved: localStorage.getItem("part3Saved") === "true",
        part4Saved: localStorage.getItem("part4Saved") === "true",
      });
    } catch {
      // ignore
    }
  }, []);

  // ✅ 13-18 중 하나라도 선택되면 즉시 part3Saved = true (로컬스토리지/상태 동기화)
  useEffect(() => {
    const anyPicked = BLANK_NUMS.some((n) => !!blanks[n]);
    if (!anyPicked) return;

    try {
      if (localStorage.getItem("part3Saved") !== "true") {
        localStorage.setItem("part3Saved", "true");
      }
    } catch {
      // ignore
    }

    setPartSaved((prev) => (prev.part3Saved ? prev : { ...prev, part3Saved: true }));
  }, [blanks]);

  // 내비게이션
  const handlePrev = useCallback(() => {
    router.push(PART_PATH[2]); // page2
  }, [router]);

  const handleNext = useCallback(() => {
    router.push(PART_PATH[4]); // page4
  }, [router]);

  // 인라인 드롭다운
  const InlineBlank: React.FC<{
    num: number;
    value: BlankKey | null;
    onChange: (k: BlankKey | null) => void;
  }> = ({ num, value, onChange }) => (
    <span className="inline-flex items-center align-middle">
      <select
        aria-label={`빈칸 ${num} 선택`}
        name={`blank-${num}-${docId}`}
        autoComplete="off"
        value={value ?? ""}
        onChange={(e) => onChange((e.target.value || null) as BlankKey | null)}
        className={[
          "mx-1 inline-block min-w-24 cursor-pointer rounded-md",
          "bg-white/70 px-2 py-1 text-sm text-stone-800 shadow-sm",
          "ring-1 ring-stone-300/80 hover:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400",
          "backdrop-blur-sm",
        ].join(" ")}
      >
        <option value="" disabled hidden>
          — 선택 —
        </option>
        {(["A", "B", "C", "D", "E", "F", "G"] as BlankKey[]).map((op) => (
          <option key={op} value={op}>
            {op}
          </option>
        ))}
      </select>
      <span className="ml-1 text-stone-400">({num})</span>
    </span>
  );

  // 공통 유틸
  const getUserId = useCallback((): string | null => {
    try {
      return typeof window !== "undefined" ? localStorage.getItem("userId") : null;
    } catch {
      return null;
    }
  }, []);

  // 어떤 문항이든 로컬에서 읽기: 1~12, 19~22 → q{n}, 13~18 → blank-{n}
  const readAnswerAny = useCallback((n: number): BlankKey | null => {
    try {
      const key = n >= 13 && n <= 18 ? `blank-${n}` : `q${n}`;
      const v = localStorage.getItem(key);
      if (!v) return null;
      const u = v.toUpperCase();
      return ["A", "B", "C", "D", "E", "F", "G"].includes(u) ? (u as BlankKey) : null;
    } catch {
      return null;
    }
  }, []);

  // 13~18 임시저장(API: /api/question)
  const saveDraftPart3 = useCallback(async (): Promise<boolean> => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return false;
    }
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 13; q <= 18; q += 1) {
      const v = blanks[q] ?? readAnswerAny(q);
      if (v != null) payload[`q${q}`] = v;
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
        localStorage.setItem("part3Saved", "true");
        setPartSaved((prev) => ({ ...prev, part3Saved: true }));
      } catch {
        // ignore
      }
      return true;
    } catch (e) {
      alert(e instanceof Error ? e.message : "임시저장에 실패했습니다.");
      return false;
    }
  }, [blanks, getUserId, readAnswerAny]);

  // 최종 제출: 누락검사 → 모달
  const computeMissingAll = useCallback((): number[] => {
    const miss: number[] = [];
    for (let q = 1; q <= 22; q += 1) {
      const v = readAnswerAny(q);
      if (v == null) miss.push(q);
    }
    return miss;
  }, [readAnswerAny]);

  const handleFinalSubmitClick = useCallback(async () => {
    const ok = await saveDraftPart3();
    if (!ok) return;
    setFinalMissing(computeMissingAll());
    setShowFinalModal(true);
  }, [computeMissingAll, saveDraftPart3]);

  // 모달에서 "제출" → /api/question로 1~22 일괄 전송
  const doFinalSubmit = useCallback(async () => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return;
    }
    setFinalSubmitting(true);
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 1; q <= 22; q += 1) {
      payload[`q${q}`] = readAnswerAny(q);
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
      router.push("/"); // 완료 후 라우팅
    } catch (e) {
      alert(e instanceof Error ? e.message : "최종 제출에 실패했습니다.");
    } finally {
      setFinalSubmitting(false);
    }
  }, [getUserId, readAnswerAny, router]);

  // 오른쪽 패널: 선택된 레터 집합
  const selectedSet = useMemo(() => {
    const vals = Object.values(blanks).filter((v): v is BlankKey => !!v);
    return new Set<BlankKey>(vals);
  }, [blanks]);

  // 진행도(13–18) → 색상
  const answeredCount = useMemo(
    () => BLANK_NUMS.reduce((acc, n) => (blanks[n] ? acc + 1 : acc), 0),
    [blanks],
  );
  const totalCount = BLANK_NUMS.length;
  const progressState: "none" | "partial" | "all" =
    answeredCount === 0 ? "none" : answeredCount === totalCount ? "all" : "partial";

  // 좌/우 네비 공통 클래스
  const rightCellBase =
    "col-start-2 w-full border-b border-stone-200 px-2 py-3 text-center text-base transition";
  const rightStone = "bg-stone-100 text-stone-600";
  const rightAmber = "bg-amber-50 font-semibold text-amber-800 ring-1 ring-amber-300";
  const rightEmerald = "bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-300";

  const range13to18Cls =
    progressState === "none" ? rightStone : progressState === "partial" ? rightAmber : rightEmerald;

  // 레터 목록(우측 보조 패널)
  const OptLine: React.FC<{ k: BlankKey; text: string }> = ({ k, text }) => {
    const isPicked = selectedSet.has(k);
    return (
      <p className="text-stone-700">
        <span className={isPicked ? "font-bold text-stone-900" : "font-normal text-stone-700"}>{k})</span>{" "}
        {text}
      </p>
    );
  };

  // 좌측 Part 라우팅
  const gotoPart = useCallback(
    (part: 1 | 2 | 3 | 4) => {
      router.push(PART_PATH[part]);
    },
    [router],
  );

  // 빈칸 setter
  const setBlank = (n: number) => (k: BlankKey | null) => {
    setBlanks((prev) => {
      const next = { ...prev, [n]: k };
      try {
        if (k) localStorage.setItem(`blank-${n}`, k);
        else localStorage.removeItem(`blank-${n}`);
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-stone-50 text-stone-800" data-doc={docId}>
      {/* 상단바 */}
      <header className="sticky top-0 z-40 h-20 bg-amber-500 text-white shadow relative">
        <h1 className="absolute left-0 top-1/2 -translate-y-1/2 px-4 md:px-6 text-2xl font-semibold tracking-tight md:text-3xl">
          Part 3 (13-18번)
        </h1>

        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex h-10 items-center justify-center rounded-md bg-white/90 px-4 text-sm font-semibold text-amber-800 ring-1 ring-white/60 transition-colors hover:bg-white"
              aria-label="이전 파트"
            >
              이전
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex h-10 items-center justify-center rounded-md bg-white/90 px-4 text-sm font-semibold text-amber-800 ring-1 ring-white/60 transition-colors hover:bg-white"
              aria-label="다음 파트"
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
        {/* 좌측 지문 */}
        <section className="h-full overflow-hidden bg-white px-3 py-5 text-[17px] ring-1 ring-stone-200 md:px-4 md:text-[18px]">
          <div className="mx-auto h-full w-full max-w-[1800px]">
            <div className="grid h-full grid-cols-1 gap-4 md:grid-cols-[1.45fr_1.05fr]">
              <div className="flex min-h-0 flex-col overflow-y-auto pr-0 md:pr-1">
                <div className="mb-3 md:mb-4">
                  <p className="text-[17px] md:text-[18px] font-semibold text-stone-900 mb-4 md:mb-6">
                    이 글에는 여섯 개의 문장이 빠져 있습니다. 빈칸(13-18)에 들어갈 알맞은 문장을 A–G 중에서 고르시오.
                    (단, 사용하지 않는 문장 하나가 있습니다.)
                  </p>
                </div>

                <div className="rounded-lg border border-stone-200 bg-stone-50/60 shadow-sm">
                  <div className="p-4 md:p-5">
                    <article className="prose prose-stone max-w-none text-[16px] leading-8 md:text-[18px]">
                      <p>
                        <b>Meet Owen Barnes, the teenage tennis player</b>
                      </p>
                      <p>
                        &nbsp;&nbsp;&nbsp;When I was about six years old, my parents took me to our local tennis club
                        for group lessons. It wasn’t anything serious – it was just for fun.
                      </p>
                      <p>
                        &nbsp;&nbsp;&nbsp;Those lessons were the best part of my week. I loved tennis, and I was good at
                        it. <InlineBlank num={13} value={blanks[13]} onChange={setBlank(13)} /> He told my parents I
                        could become a very successful player.
                      </p>
                      <p>
                        &nbsp;&nbsp;&nbsp;When I was younger, I also played football and hockey.{" "}
                        <InlineBlank num={14} value={blanks[14]} onChange={setBlank(14)} /> After that, I started
                        playing five times per week after school at the local tennis club.
                      </p>
                      <p>
                        &nbsp;&nbsp;&nbsp;A couple of years later, I started playing in local tennis competitions, and I
                        realized I wanted to become a professional tennis player.{" "}
                        <InlineBlank num={15} value={blanks[15]} onChange={setBlank(15)} /> Now I do an online program
                        instead. This gives me more time for tennis.
                      </p>
                      <p>
                        &nbsp;&nbsp;&nbsp;My coach, Lucas Rivero, is a very important person in my life. He’s from
                        Brazil, and he was a top tennis player when he was younger.{" "}
                        <InlineBlank num={16} value={blanks[16]} onChange={setBlank(16)} /> It’s the best decision I’ve
                        ever made. He really helps me to improve my game.
                      </p>
                      <p>
                        &nbsp;&nbsp;&nbsp;There are good and bad sides to being a professional tennis player. I travel a
                        lot, and I love meeting new people and learning about different cultures.{" "}
                        <InlineBlank num={17} value={blanks[17]} onChange={setBlank(17)} /> So sometimes I feel very
                        tired.
                      </p>
                      <p>
                        &nbsp;&nbsp;&nbsp;When I have a break from tennis, I like spending time with friends.{" "}
                        <InlineBlank num={18} value={blanks[18]} onChange={setBlank(18)} /> I need time to relax every
                        day.
                      </p>
                    </article>
                  </div>
                </div>
              </div>

              {/* 우측: 텍스트 패널 */}
              <aside className="min-h-0 overflow-y-auto pl-0 text-[16px] leading-7 md:pl-1 md:text-[18px] md:leading-8">
                <div className="rounded-lg border border-stone-200 bg-white p-4">
                  <h3 className="mb-2 text-lg font-semibold">아래 문장에서 고르시오.</h3>
                  <br />
                  <OptLine
                    k="A"
                    text="But at the age of 12, I decided to give up the other sports to focus on tennis."
                  />
                  <OptLine k="B" text="One day, I want to be the best player in the world." />
                  <OptLine k="C" text="However, it is hard work because I spend hours training." />
                  <OptLine k="D" text="I’m really the same as any other teenager in that way." />
                  <OptLine k="E" text="The coach of the group was very positive about me." />
                  <OptLine k="F" text="We started working together at the end of last year." />
                  <OptLine k="G" text="So after talking with my parents, I decided to stop going to school." />
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* 우측 네비게이션 */}
        <aside className="hidden h-full overflow-hidden bg-stone-50 shadow-inner ring-1 ring-stone-200 md:grid md:grid-cols-[110px_1fr] md:grid-rows-9">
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

          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className={`${rightCellBase} ${rightStone}`} style={{ gridRowStart: n }}>
              {n}
            </div>
          ))}

          <div
            className="col-start-2 h-full w-full grid place-items-center border-b border-stone-200 bg-stone-100 px-2 text-center text-sm text-stone-700 md:text-base"
            style={{ gridRowStart: 7 }}
          >
            7-12
          </div>

          <button
            type="button"
            className={`${rightCellBase} ${range13to18Cls}`}
            style={{ gridRowStart: 8 }}
            aria-label={`13-18 진행도: ${answeredCount}/${totalCount}`}
            title={`13-18 진행도: ${answeredCount}/${totalCount}`}
          >
            13-18
          </button>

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
