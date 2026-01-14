// app/page4.tsx
"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import QuestionPanelLite, { OptionKey, Question } from "@/components/QuestionPanelLite";

type PartKey = "part1Saved" | "part2Saved" | "part3Saved" | "part4Saved";

const PART_PATH: Record<1 | 2 | 3 | 4, string> = {
  1: "/page1",
  2: "/page2",
  3: "/page3",
  4: "/page4",
};

export default function Page4() {
  const router = useRouter();
  const qId = useId();

  // ===== 문항(19~22) =====
  const questions = useMemo<Question[]>(
    () => [
      {
        id: 19,
        title: "19. 첫 번째 단락에서, Hannah가 화성에서 사는 것에 대해 말한 것은?",
        options: [
          { key: "A", text: "그것에 대해 많이 알지 못한다." },
          { key: "B", text: "자신이 그렇게 하는 것을 상상할 수 없다." },
          { key: "C", text: "그것을 좋아할지 확신할 수 없다." },
        ],
      },
      {
        id: 20,
        title: "20. Hannah가 말하기로, 우주비행사들이 과학이나 수학을 공부해야 하는 주된 이유는?",
        options: [
          { key: "A", text: "연구를 수행하기 위해" },
          { key: "B", text: "어려운 시험을 통과하기 위해" },
          { key: "C", text: "우주에서 장비를 고치기 위해" },
        ],
      },
      {
        id: 21,
        title: "21. 훈련의 일부로서, 우주비행사들이 해야 하는 것은?",
        options: [
          { key: "A", text: "몇 달 동안 함께 살아야 한다." },
          { key: "B", text: "가족과 떨어져 시간을 보내야 한다." },
          { key: "C", text: "몸 뿐만 아니라 마음도 준비해야 한다." },
        ],
      },
      {
        id: 22,
        title: "22. Marie Willis가 우주 생활에 관해 좋아하는 것은?",
        options: [
          { key: "A", text: "다양한 음식을 먹는 것" },
          { key: "B", text: "독특한 방식으로 잠자는 것" },
          { key: "C", text: "해가 뜨는 것을 지켜보는 것" },
        ],
      },
    ],
    []
  );

  // ===== 선택 상태 =====
  const [selected, setSelected] = useState<Record<number, OptionKey | null>>({
    19: null, 20: null, 21: null, 22: null,
  });

  // 선택 변경 시 localStorage 반영
  const handleChange = (qid: number) => (k: OptionKey) => {
    setSelected((prev) => ({ ...prev, [qid]: k }));
    try { localStorage.setItem(`q${qid}`, k); } catch { /* ignore */ }
  };

  // 초기 복원
  useEffect(() => {
    try {
      setSelected((prev) => {
        const next = { ...prev };
        for (let q = 19; q <= 22; q += 1) {
          const v = localStorage.getItem(`q${q}`);
          next[q] = v && ["A","B","C","D","E","F","G"].includes(v.toUpperCase())
            ? (v.toUpperCase() as OptionKey)
            : null;
        }
        return next;
      });
    } catch { /* ignore */ }
  }, []);

  // ===== 파트 저장 상태 (좌측 라벨 에메랄드) =====
  const [partSaved, setPartSaved] = useState<Record<PartKey, boolean>>({
    part1Saved: false,
    part2Saved: false,
    part3Saved: false,
    part4Saved: false,
  });

  useEffect(() => {
    try {
      setPartSaved({
        part1Saved: localStorage.getItem("part1Saved") === "true",
        part2Saved: localStorage.getItem("part2Saved") === "true",
        part3Saved: localStorage.getItem("part3Saved") === "true",
        part4Saved: localStorage.getItem("part4Saved") === "true",
      });
    } catch { /* ignore */ }
  }, []);

  // ===== 공통 유틸 =====
  const getUserId = useCallback((): string | null => {
    try {
      return typeof window !== "undefined" ? localStorage.getItem("userId") : null;
    } catch { return null; }
  }, []);

  const readAnswerAny = useCallback((n: number): OptionKey | null => {
    try {
      const key = `q${n}`;              // page4는 q19~q22
      const v = localStorage.getItem(key);
      if (!v) return null;
      const u = v.toUpperCase();
      return ["A","B","C","D","E","F","G"].includes(u) ? (u as OptionKey) : null;
    } catch { return null; }
  }, []);

  // ===== 19~22 임시저장 (API: /api/question) =====
  const saveDraftPart4 = useCallback(async (): Promise<boolean> => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return false;
    }
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 19; q <= 22; q += 1) {
      const v = selected[q] ?? readAnswerAny(q);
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
        localStorage.setItem("part4Saved", "true");
        setPartSaved((prev) => ({ ...prev, part4Saved: true }));
      } catch { /* ignore */ }
      return true;
    } catch (e) {
      alert(e instanceof Error ? e.message : "임시저장에 실패했습니다.");
      return false;
    }
  }, [getUserId, readAnswerAny, selected]);

  // ===== 상단바 중앙: 이전/다음 =====
  const handlePrev = useCallback(async () => {
    const ok = await saveDraftPart4();
    if (!ok) return;
    router.push(PART_PATH[3]); // page3
  }, [router, saveDraftPart4]);

  const handleNext = useCallback(async () => {
    // 마지막 파트라 다음은 최종 제출 유도
    const ok = await saveDraftPart4();
    if (!ok) return;
    handleFinalSubmitClick();
  }, [saveDraftPart4]);

  // ===== 최종 제출: 1~22 누락 검사 → 모달 =====
  const [showFinalModal, setShowFinalModal] = useState(false);
  const [finalMissing, setFinalMissing] = useState<number[]>([]);
  const [finalSubmitting, setFinalSubmitting] = useState(false);

  const computeMissingAll = useCallback((): number[] => {
    const miss: number[] = [];
    for (let q = 1; q <= 22; q += 1) {
      const v = q >= 13 && q <= 18
        ? (localStorage.getItem(`blank-${q}`)?.toUpperCase() as OptionKey | undefined)
        : (localStorage.getItem(`q${q}`)?.toUpperCase() as OptionKey | undefined);
      if (!v || !["A","B","C","D","E","F","G"].includes(v)) miss.push(q);
    }
    return miss;
  }, []);

  const handleFinalSubmitClick = useCallback(async () => {
    const ok = await saveDraftPart4();
    if (!ok) return;
    setFinalMissing(computeMissingAll());
    setShowFinalModal(true);
  }, [computeMissingAll, saveDraftPart4]);

  // 모달에서 "제출" → /api/question 로 1~22 일괄 전송
  const doFinalSubmit = useCallback(async () => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return;
    }
    setFinalSubmitting(true);
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 1; q <= 22; q += 1) {
      if (q >= 13 && q <= 18) {
        payload[`q${q}`] = localStorage.getItem(`blank-${q}`)?.toUpperCase() ?? null;
      } else {
        payload[`q${q}`] = localStorage.getItem(`q${q}`)?.toUpperCase() ?? null;
      }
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
      router.push("/"); // 제출 완료 후 라우팅(다른 파트와 일치)
    } catch (e) {
      alert(e instanceof Error ? e.message : "최종 제출에 실패했습니다.");
    } finally {
      setFinalSubmitting(false);
    }
  }, [getUserId, router]);

  // ===== 19–22 진행도 색상 =====
  const answeredCount = useMemo(
    () => [19, 20, 21, 22].reduce((acc, n) => (selected[n] ? acc + 1 : acc), 0),
    [selected]
  );
  const totalCount = 4;
  const progressState: "none" | "partial" | "all" =
    answeredCount === 0 ? "none" : answeredCount === totalCount ? "all" : "partial";

  const rightCellBase =
    "col-start-2 w-full border-b border-stone-200 px-2 py-3 text-center text-base transition";
  const rightStone = "bg-stone-100 text-stone-600";
  const rightAmber = "bg-amber-50 font-semibold text-amber-800 ring-1 ring-amber-300";
  const rightEmerald = "bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-300";

  const range19to22Cls =
    progressState === "none" ? rightStone : progressState === "partial" ? rightAmber : rightEmerald;

  // 좌측 Part 라우팅
  const gotoPart = useCallback((part: 1 | 2 | 3 | 4) => {
    router.push(PART_PATH[part]);
  }, [router]);

  return (
    <div className="h-screen w-screen overflow-hidden bg-stone-50 text-stone-800">
      {/* 상단바: 제목(왼쪽) / 이전·다음(중앙) / 최종 제출(오른쪽) */}
      <header className="sticky top-0 z-40 h-20 bg-amber-500 text-white shadow relative">
        {/* 왼쪽 끝: 제목 */}
        <h1 className="absolute left-0 top-1/2 -translate-y-1/2 px-4 md:px-6 text-2xl font-semibold tracking-tight md:text-3xl">
          Part 4 (19-22번)
        </h1>

        {/* 화면 중앙: 이전 / 다음 */}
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
              aria-label="다음(최종 제출 안내)"
            >
              다음
            </button>
          </div>
        </div>

        {/* 화면 오른쪽 끝: 최종 제출 */}
        <button
          type="button"
          onClick={handleFinalSubmitClick}
          className="absolute right-4 md:right-6 top-1/2 -translate-y-1/2 inline-flex h-12 items-center justify-center rounded-lg bg-emerald-600 px-6 text-base font-bold text-white shadow ring-2 ring-emerald-300 transition hover:bg-emerald-700 active:translate-y-[1px]"
          aria-label="최종 제출"
        >
          최종 제출
        </button>
      </header>

      {/* 본문: 좌측 콘텐츠 / 우측 네비 */}
      <main className="grid h-[calc(100vh-5rem)] w-screen grid-cols-1 gap-0 md:grid-cols-[1fr_210px]">
        {/* 왼쪽 메인 패널 */}
        <section className="h-full overflow-hidden bg-white px-3 py-5 text-[17px] ring-1 ring-stone-200 md:px-4 md:text-[18px]">
          <div className="mx-auto h-full w-full max-w-[1800px]">
            <div className="grid h-full grid-cols-1 gap-4 md:grid-cols-[1.45fr_1.05fr]">
              {/* 좌측 지문 */}
              <div className="flex min-h-0 flex-col overflow-y-auto pr-0 md:pr-1">
                <div className="mb-3 md:mb-4">
              <p className="text-[17px] md:text-[18px] font-semibold text-stone-900 mb-4 md:mb-6">
                    우주비행사에 관한 글을 읽고, 각 질문(19-22번)에 대해 알맞은 답을 A, B, 또는 C 중에서 고르시오.
                  </p>
                </div>

                <div className="rounded-lg border border-stone-200 bg-stone-50/60 shadow-sm">
                  <div className="p-4 md:p-5">
                    <article className="prose prose-stone max-w-none text-[16px] leading-8 md:text-[18px] md:leading-9">
                      <h2 className="mb-2 text-2xl font-extrabold tracking-tight text-stone-900 md:mb-3 md:text-3xl">
                        How do you become an astronaut?
                      </h2>
                      <p className="mb-4 italic text-stone-700 md:mb-5">
                        Fifteen-year-old Hannah finds out about her dream job
                      </p>

                      <p className="mb-2 md:mb-3">
                        &nbsp;&nbsp;&nbsp;I’ve always wanted to be an astronaut. When I found out that NASA, the USA’s space organization,
                        plans to send people to live on Mars, I was excited. I couldn’t stop looking for information
                        about it. But then I read that you can’t come back. That made me less sure I wanted to do it!
                      </p>

                      <p className="mb-2 md:mb-3">
                        &nbsp;&nbsp;&nbsp;To be an astronaut, you need to be good at science and math. Many people find these subjects hard,
                        but they give astronauts the skills to do experiments in space, which is the most important part
                        of their job. Sometimes they also need to repair the International Space Station, where they live.
                      </p>

                      <p className="mb-2 md:mb-3">
                        &nbsp;&nbsp;&nbsp;Before they become astronauts, spacemen and women have to go through months of very hard
                        training. They must be strong enough both in body and mind. Although they will be living with
                        other astronauts, it can be difficult being away from family, so they have to feel ready.
                      </p>

                      <p className="mb-2 md:mb-3">
                        &nbsp;&nbsp;&nbsp;‘Being in space is very different from being on Earth’, says astronaut Marie Willis. ‘Food tastes
                        different – things I usually love don’t taste good. Also, we don’t have beds. We connect our
                        sleeping bags to the wall. It’s like camping, which I love – and the sun rises 16 times a day
                        because we’re travelling so fast!’
                      </p>

                      <p className="mb-0">
                        &nbsp;&nbsp;&nbsp;I still don’t think I’d like to live on Mars forever, but I would love to be an astronaut like
                        Marie.
                      </p>
                    </article>
                  </div>
                </div>
              </div>

              {/* 우측 문제 패널 */}
              <div className="min-h-0 overflow-y-auto pl-0 text-[14px] md:pl-1 md:text-[15px]">
                <div className="space-y-5">
                  {questions.map((q) => (
                    <div key={q.id} className="rounded-lg border border-stone-200 p-3">
                      <QuestionPanelLite
                        qId={qId}
                        question={q}
                        selected={selected[q.id]}
                        onChange={handleChange(q.id)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 우측 네비게이션 */}
        <aside className="hidden h-full overflow-hidden bg-stone-50 shadow-inner ring-1 ring-stone-200 md:grid md:grid-cols-[110px_1fr] md:grid-rows-9">
          {/* 왼쪽 라벨(클릭 → 라우팅, 저장 시 에메랄드) */}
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

          {/* 오른쪽 숫자/구간: 1~6/7~12/13~18 스톤, 19~22 진행색 */}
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
          <div
            className="col-start-2 h-full w-full grid place-items-center border-b border-stone-200 bg-stone-100 px-2 text-center text-sm text-stone-700 md:text-base"
            style={{ gridRowStart: 8 }}
          >
            13-18
          </div>
          <button
            type="button"
            className={`${rightCellBase} ${range19to22Cls}`}
            style={{ gridRowStart: 9 }}
            aria-label={`19-22 진행도: ${answeredCount}/${totalCount}`}
            title={`19-22 진행도: ${answeredCount}/${totalCount}`}
          >
            19-22
          </button>
        </aside>
      </main>

      {/* 최종 제출 모달: 1~22 누락 안내 + 제출/취소 */}
      {showFinalModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg">
            {finalMissing.length > 0 ? (
              <>
                <h2 className="mb-3 text-lg font-semibold">제출하지 않은 문항이 있습니다.</h2>
                <p className="mb-4 text-sm text-stone-700">미제출 문항: {finalMissing.join(", ")}</p>
                <p className="mb-6 text-sm text-stone-700">그래도 제출하시겠습니까? 제출하면 현재까지의 답안이 저장됩니다.</p>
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
