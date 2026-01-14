// app/page2.tsx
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

export default function Page2() {
  const router = useRouter();
  const qId = useId();

  // ===== 문항 =====
  const questions = useMemo<Question[]>(
    () => [
      { id: 7, title: "7. 차를 타고 학교에 가는 사람은?", options: [{ key: "A", text: "Anton" }, { key: "B", text: "Mia" }, { key: "C", text: "Freya" }] },
      { id: 8, title: "8. 잠을 많이 자는 것이 좋다고 생각하는 사람은?", options: [{ key: "A", text: "Anton" }, { key: "B", text: "Mia" }, { key: "C", text: "Freya" }] },
      { id: 9, title: "9. 학교가 좋다고 말하는 사람은?", options: [{ key: "A", text: "Anton" }, { key: "B", text: "Mia" }, { key: "C", text: "Freya" }] },
      { id: 10, title: "10. 방과 후에 운동을 하는 사람은?", options: [{ key: "A", text: "Anton" }, { key: "B", text: "Mia" }, { key: "C", text: "Freya" }] },
      { id: 11, title: "11. TV를 많이 보는 것이 나쁘다고 믿는 사람은?", options: [{ key: "A", text: "Anton" }, { key: "B", text: "Mia" }, { key: "C", text: "Freya" }] },
      { id: 12, title: "12. 학교 수업 시간이 너무 길다고 생각하는 사람은?", options: [{ key: "A", text: "Anton" }, { key: "B", text: "Mia" }, { key: "C", text: "Freya" }] },
    ],
    [],
  );

  // ===== 선택 상태 =====
  const [selected, setSelected] = useState<Record<number, OptionKey | null>>({
    7: null, 8: null, 9: null, 10: null, 11: null, 12: null,
  });

  const handleChange = (qid: number) => (k: OptionKey) => {
    setSelected((prev) => ({ ...prev, [qid]: k }));
    try {
      localStorage.setItem(`q${qid}`, k);
    } catch {
      // ignore
    }
  };

  // ===== 파트 저장 상태 (네비 라벨 색상) =====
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
      // q7~q12 복원
      setSelected((prev) => {
        const next = { ...prev };
        for (let q = 7; q <= 12; q += 1) {
          const v = localStorage.getItem(`q${q}`);
          next[q] = v && ["A", "B", "C", "D", "E", "F", "G"].includes(v.toUpperCase()) ? (v.toUpperCase() as OptionKey) : null;
        }
        return next;
      });
    } catch {
      // ignore
    }
  }, []);

  // ===== 공통 유틸 =====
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

  // ===== /api/question 임시저장 (7~12) =====
  const saveDraftPart2 = useCallback(async (): Promise<boolean> => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return false;
    }
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 7; q <= 12; q += 1) {
      const v = selected[q] ?? readAnswerFromLS(q);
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
        localStorage.setItem("part2Saved", "true");
        setPartSaved((prev) => ({ ...prev, part2Saved: true }));
      } catch {
        // ignore
      }
      return true;
    } catch (e) {
      alert(e instanceof Error ? e.message : "임시저장에 실패했습니다.");
      return false;
    }
  }, [getUserId, readAnswerFromLS, selected]);

  // ===== 상단바 이전/다음 =====
  const handlePrev = useCallback(async () => {
    const ok = await saveDraftPart2();
    if (!ok) return;
    router.push("/page1?q=6"); // page1에서 6번으로 이동 의도 표시
  }, [router, saveDraftPart2]);

  const handleNext = useCallback(async () => {
    const ok = await saveDraftPart2();
    if (!ok) return;
    router.push(PART_PATH[3]); // page3로 이동
  }, [router, saveDraftPart2]);

  // ===== 최종 제출: 1~22 누락 검사 → 모달 =====
  const [showFinalModal, setShowFinalModal] = useState(false);
  const [finalMissing, setFinalMissing] = useState<number[]>([]);
  const [finalSubmitting, setFinalSubmitting] = useState(false);

  const computeMissingAll = useCallback((): number[] => {
    const miss: number[] = [];
    for (let q = 1; q <= 22; q += 1) {
      const v = readAnswerFromLS(q);
      if (v == null) miss.push(q);
    }
    return miss;
  }, [readAnswerFromLS]);

  const handleFinalSubmitClick = useCallback(async () => {
    // 먼저 Part2 임시저장
    const ok = await saveDraftPart2();
    if (!ok) return;
    // 전체 누락 검사
    setFinalMissing(computeMissingAll());
    setShowFinalModal(true);
  }, [computeMissingAll, saveDraftPart2]);

  const doFinalSubmit = useCallback(async () => {
    const userId = getUserId();
    if (!userId) {
      alert("사용자 식별 정보(id)가 없습니다. 로그인/식별 절차를 확인해 주세요.");
      return;
    }
    setFinalSubmitting(true);
    const payload: Record<string, string | null> = { id: userId };
    for (let q = 1; q <= 22; q += 1) {
      payload[`q${q}`] = readAnswerFromLS(q);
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
      router.push("/"); // page1과 동일한 라우팅
    } catch (e) {
      alert(e instanceof Error ? e.message : "최종 제출에 실패했습니다.");
    } finally {
      setFinalSubmitting(false);
    }
  }, [getUserId, readAnswerFromLS, router]);

  // ===== 파트 라우팅(사이드바) =====
  const gotoPart = useCallback(
    (part: 1 | 2 | 3 | 4) => {
      router.push(PART_PATH[part]);
    },
    [router],
  );

  // ===== 7–12 진행도 색상 =====
  const answeredCount = useMemo(
    () => Object.values(selected).filter((v) => v != null).length,
    [selected],
  );
  const totalCount = 6;
  const progressState: "none" | "partial" | "all" =
    answeredCount === 0 ? "none" : answeredCount === totalCount ? "all" : "partial";

  const rightCellBase =
    "col-start-2 w-full border-b border-stone-200 px-2 py-3 text-center text-base transition";
  const rightStone = "bg-stone-100 text-stone-600";
  const rightAmber = "bg-amber-50 font-semibold text-amber-800 ring-1 ring-amber-300";
  const rightEmerald = "bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-300";

  const range7to12Cls =
    progressState === "none" ? rightStone : progressState === "partial" ? rightAmber : rightEmerald;

  return (
    <div className="h-screen w-screen overflow-hidden bg-stone-50 text-stone-800">
<header className="sticky top-0 z-40 h-20 bg-amber-500 text-white shadow relative">
  {/* 왼쪽: 제목 */}
  <div className="mx-auto flex h-full max-w-[1200px] items-center px-3 md:px-4">
  <h1 className="absolute left-0 top-1/2 -translate-y-1/2 px-4 md:px-6 text-2xl font-semibold tracking-tight md:text-3xl">
    Part 2 (7-12번)
  </h1>
  </div>

  {/* 화면 기준 정가운데: 이전 / 다음 */}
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

        {/* 화면 오른쪽 끝 고정: 최종 제출 */}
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
                    세 학생의 보통의 하루에 대한 글과 질문(7-12)을 읽고, 각 질문에 해당하는 학생의 이름을 고르시오.
                  </p>
                </div>

                <div className="rounded-lg border border-stone-200 bg-stone-50/60 shadow-sm">
                  <div className="p-4 md:p-5">
                    <article className="prose prose-stone max-w-none text-[16px] leading-8 md:text-[18px]">
                      <h2 className="mb-4 text-2xl font-extrabold tracking-tight text-stone-900 md:text-2xl">
                        My typical day
                      </h2>

                      <p className="mt-0 mb-0 font-bold">Anton</p>
                      <p>
                        &nbsp; &nbsp; My dad drives me to school on his way to work. My favorite thing about school is
                        the lunch break! We finish at four o’clock, but I think we should finish at three. After
                        school, I meet up with friends and play video games or watch football on TV. My brother helps
                        me a lot with my homework. He’s really clever – he’s doing math at university and usually
                        studies till eleven. I always go to bed late, but I feel fine in the morning. It isn’t a
                        problem for me!
                      </p>

                      <p className="mt-6 mb-0 font-bold">Mia</p>
                      <p>
                        &nbsp; &nbsp; I always wake up early so I can go for a run. After that, I have to help make
                        breakfast. I really enjoy school – Math is my favorite subject and I’m going to study it at
                        university. I finish school at four. Some people think that’s late. I don’t think so, though. I
                        do a lot of homework after school, but I enjoy studying so I don’t mind. I sometimes watch TV
                        before bed. It isn’t great to spend hours doing that, though. It’s important to also do other
                        things.
                      </p>

                      <p className="mt-6 mb-0 font-bold">Freya</p>
                      <p>
                        &nbsp; &nbsp; Every morning, Dad drives me to the pool, and after swimming practice I walk to
                        school. School is OK, but I prefer swimming. I always go in the morning and after school,
                        before I do my homework. My teachers give us a lot of homework – especially math. I think they
                        should give us less. In the evening, I watch TV. I love watching game shows. I always have an
                        early night. It’s important to rest enough – it helps me feel better.
                      </p>
                    </article>
                  </div>
                </div>
              </div>

              {/* 우측 문제 */}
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

          {/* 오른쪽 번호/구간 */}
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className={`${rightCellBase} ${rightStone}`} style={{ gridRowStart: n }}>
              {n}
            </div>
          ))}
          <button
            type="button"
            className={`${rightCellBase} ${range7to12Cls}`}
            style={{ gridRowStart: 7 }}
            aria-label={`7-12 진행도: ${answeredCount}/${totalCount}`}
            title={`7-12 진행도: ${answeredCount}/${totalCount}`}
          >
            7-12
          </button>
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

      {/* 최종 제출 모달: 1~22 누락 안내 + 제출/취소 */}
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
