// 2_record/app/rat1/page.tsx
"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import WordAnnotator from "@/components/WordAnnotator";

type Stat = {
  label: string;
  value: number | string;
};

const PASSAGE = `My name is Lina. I live in India. There is a big forest near my village. There are many animals in the forest.
One morning, three elephants came to my village. They could not find food in the forest. So they ate the fruit and vegetables on our farms. Every day, more elephants came and ate our food. My father told everyone, “We have to stop the elephants.”
The people in my village tried many things. We made loud noises. We also used fire. But the elephants were not scared.
One day, I said, “Don’t hurt the elephants! They’re just hungry.”
My father said, “You’re right. We can plant some food for them.” The people in my village planted rice and bananas near the forest. The elephants loved our presents.
Now, the elephants don’t come to my village anymore. They are happy. We are happy, too.`;

const TOTAL_TO_GRADE = 87;
const SCORE_COLUMN_COUNT = 146;

type RaterMeResponse = {
  raterId: string;
  count?: number | null;
};

type GradingStatsResponse = {
  completedUniqueCount: number;
  gradedIds: number[];
};

type LoadResultResponse = {
  studentId: number;
  raterId: string;
  scores: (number | null)[];
  rhythmA: number | null;
  rhythmB: number | null;
  rhythmC: number | null;
  rhythmD: number | null;
  cmt1: string;
  wcpm: number;
  cmt2: string;
};

type SavePayload = {
  studentId: number;
  raterId: string;
  scores: (number | null)[];
  rhythmA: number | null;
  rhythmB: number | null;
  rhythmC: number | null;
  rhythmD: number | null;
  cmt1: string;
  wcpm: number;
  cmt2: string;
  filename: number | null;
};

const RHYTHM_ROWS = [
  { id: "A", label: "Expression and Volume" },
  { id: "B", label: "Phrasing" },
  { id: "C", label: "Smoothness" },
  { id: "D", label: "Pace" },
];

const RHYTHM_SCORES = [4, 3, 2, 1] as const;
type RhythmRowId = (typeof RHYTHM_ROWS)[number]["id"];

// 👉 채점 기준 테이블을 별도 컴포넌트로 분리
function RubricTable() {
  return (
    <div className="h-full overflow-auto px-1 py-1 text-[12px] text-stone-700">
      <table className="w-full border border-stone-300 text-[11px]">
        <thead>
          <tr className="bg-stone-100">
            <th className="border border-stone-300 px-2 py-1 text-left">
              채점항목 / 점수
            </th>
            <th className="border border-stone-300 px-2 py-1 text-center">
              4
            </th>
            <th className="border border-stone-300 px-2 py-1 text-center">
              3
            </th>
            <th className="border border-stone-300 px-2 py-1 text-center">
              2
            </th>
            <th className="border border-stone-300 px-2 py-1 text-center">
              1
            </th>
          </tr>
        </thead>

        <tbody>
          {/* A */}
          <tr className="bg-stone-50">
            <td className="border border-stone-300 px-2 py-1 font-semibold">
              A. Expression and Volume
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Reads with good expression and enthusiasm throughout the text.
              Sounds like natural language. The reader is able to vary expression
              and volume to match his/her interpretation of the passage.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Sounds like natural language throughout the better part of the passage.
              Occasionally slips into expressionless reading. Voice volume is
              generally appropriate throughout the text.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Some expression. Begins to use voice to make text sound like natural
              language in some areas of the text, but not others. Focus remains
              largely on saying the words. Still reads in a quiet voice.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Reads with little expression or enthusiasm in voice. Reads words as if
              simply to get them out. Little sense of trying to make text sound like
              natural language. Tends to read in a quiet voice.
            </td>
          </tr>

          {/* B */}
          <tr>
            <td className="border border-stone-300 px-2 py-1 font-semibold">
              B. Phrasing
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Generally well phrased, mostly in clause and sentence units, with
              adequate attention to expression.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Mixture of run-ons, mid-sentence pauses for breath, and possibly some
              choppiness; reasonable stress/intonation.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Frequent two- and three-word phrases giving the impression of choppy
              reading; improper stress and intonation that fail to mark ends of
              sentences and clauses.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Monotonic with little sense of phrase boundaries, frequent
              word-by-word reading.
            </td>
          </tr>

          {/* C */}
          <tr className="bg-stone-50">
            <td className="border border-stone-300 px-2 py-1 font-semibold">
              C. Smoothness
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Generally smooth reading with some breaks, but word and structure
              difficulties are resolved quickly, usually through self-correction.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Occasional breaks in smoothness caused by difficulties with specific
              words and/or structures.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Several “rough spots” in text where extended pauses, hesitations, etc.,
              are more frequent and disruptive.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Frequent extended pauses, hesitations, false starts, sound-outs,
              repetitions, and/or multiple attempts.
            </td>
          </tr>

          {/* D */}
          <tr>
            <td className="border border-stone-300 px-2 py-1 font-semibold">
              D.	Pace (during sections of minimal disruption)
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Consistently conversational.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Uneven mixture of fast and slow reading.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Moderately slow.
            </td>
            <td className="border border-stone-300 px-2 py-1">
              Slow and laborious.
            </td>
          </tr>
        </tbody>
      </table>
        <div className="h-11" />
        <div className="h-12" />
    </div>
  );
}

export default function GradingPage() {
  const selectId = useId();
  const router = useRouter();
  const studentIds = useMemo(
    () => Array.from({ length: TOTAL_TO_GRADE }, (_, i) => i + 1),
    [],
  );
  const maxStudentId = studentIds[studentIds.length - 1] ?? 1;

  const [studentId, setStudentId] = useState<number>(1);
  const [audioSrc, setAudioSrc] = useState<string>("");
  const [graderId, setGraderId] = useState<string>("-");

  const [completed, setCompleted] = useState<number>(0);
  const [gradedIds, setGradedIds] = useState<number[]>([]);
  const pending = Math.max(TOTAL_TO_GRADE - completed, 0);

  const gradedSet = useMemo(
    () => new Set(gradedIds),
    [gradedIds],
  );

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string>("");

  const [note1, setNote1] = useState<string>("");
  const [note2, setNote2] = useState<string>("");
  const [uncoloredCount, setUncoloredCount] = useState<number>(0);

  const [scores, setScores] = useState<(number | null)[]>(
    () => Array.from({ length: SCORE_COLUMN_COUNT }, () => null),
  );

  const [rhythmScores, setRhythmScores] = useState<
    Record<RhythmRowId, number | null>
  >({
    A: null,
    B: null,
    C: null,
    D: null,
  });

  const [annotatorKey, setAnnotatorKey] = useState<number>(0);

  // 👉 새 탭 상태: "annotator" | "rubric"
  const [activeTab, setActiveTab] = useState<"annotator" | "rubric">(
    "annotator",
  );

  const stats: Stat[] = useMemo(
    () => [
      { label: "채점자 ID", value: graderId },
      { label: "채점대기", value: pending },
      { label: "채점완료", value: completed },
    ],
    [graderId, pending, completed],
  );

  const handleLogout = useCallback(() => {
    router.push("/");
  }, [router]);

  const resetStates = useCallback(() => {
    setScores(Array.from({ length: SCORE_COLUMN_COUNT }, () => null));
    setRhythmScores({
      A: null,
      B: null,
      C: null,
      D: null,
    });
    setNote1("");
    setNote2("");
    setUncoloredCount(0);
    setAnnotatorKey((prev) => prev + 1);
  }, []);

  const saveCurrent = useCallback(async (): Promise<boolean> => {
    setIsSaving(true);
    setSaveError("");

    try {
      const payload: SavePayload = {
        studentId,
        raterId: graderId,
        scores,
        rhythmA: rhythmScores.A ?? null,
        rhythmB: rhythmScores.B ?? null,
        rhythmC: rhythmScores.C ?? null,
        rhythmD: rhythmScores.D ?? null,
        cmt1: note1,
        wcpm: uncoloredCount,
        cmt2: note2,
        filename: studentId,
      };

      const res = await fetch("/api/grading_results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || "저장 실패");
      }

      const alreadyGraded = gradedIds.includes(studentId);

      if (!alreadyGraded) {
        setCompleted((prev) => prev + 1);
        setGradedIds((prev) => [...prev, studentId]);
      }

      return true;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "알 수 없는 저장 오류";
      setSaveError(msg);
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [
    studentId,
    graderId,
    scores,
    rhythmScores,
    note1,
    uncoloredCount,
    note2,
    gradedIds,
  ]);

  const goPrev = useCallback(() => {
    setStudentId((prev) => {
      const next = Math.max(prev - 1, 1);
      setAudioSrc(`/api/audio/${next}.mp3`);
      resetStates();
      return next;
    });
  }, [resetStates]);

  const goNext = useCallback(() => {
    setStudentId((prev) => {
      const next = Math.min(prev + 1, maxStudentId);
      if (next === prev) return prev;
      setAudioSrc(`/api/audio/${next}.mp3`);
      resetStates();
      return next;
    });
  }, [maxStudentId, resetStates]);

  const saveAndNext = useCallback(async () => {
    if (isSaving) return;

    const ok = await saveCurrent();
    if (!ok) return;

    setStudentId((prev) => {
      const next = Math.min(prev + 1, maxStudentId);
      setAudioSrc(`/api/audio/${next}.mp3`);
      return next;
    });

    resetStates();
  }, [isSaving, saveCurrent, maxStudentId, resetStates]);

  // 초기: rater / stats 불러오기
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const load = async () => {
      try {
        const meRes = await fetch("/api/rater/me", {
          method: "GET",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          credentials: "same-origin",
        });

        if (meRes.ok) {
          const meData = (await meRes.json()) as RaterMeResponse;
          if (!isMounted) return;

          setGraderId(meData.raterId ?? "-");

          const c = Number(meData.count);
          const nextId =
            Number.isFinite(c) && c >= 0 ? c + 1 : 1;

          setStudentId(nextId);
          setAudioSrc(`/api/audio/${nextId}.mp3`);
        } else if (isMounted) {
          setGraderId("-");
        }

        const statsRes = await fetch("/api/grading_results/stats", {
          method: "GET",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        });

        if (statsRes.ok) {
          const statsData = (await statsRes.json()) as GradingStatsResponse;
          if (isMounted) {
            setCompleted(Number(statsData.completedUniqueCount) || 0);
            setGradedIds(
              Array.isArray(statsData.gradedIds) ? statsData.gradedIds : [],
            );
          }
        } else if (isMounted) {
          setCompleted(0);
          setGradedIds([]);
        }
      } catch {
        if (isMounted) {
          setGraderId("-");
          setCompleted(0);
          setGradedIds([]);
        }
      }
    };

    void load();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  // 학생 ID / rater 변경 시 기존 채점 데이터 로딩
  useEffect(() => {
    if (!graderId || graderId === "-") return;

    let isMounted = true;
    const controller = new AbortController();

    const loadExisting = async () => {
      try {
        const params = new URLSearchParams({
          studentId: String(studentId),
          raterId: graderId,
        });

        const res = await fetch(`/api/grading_results?${params.toString()}`, {
          method: "GET",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        });

        if (!isMounted) return;

        if (!res.ok) {
          resetStates();
          return;
        }

        const data = (await res.json()) as LoadResultResponse | null;

        if (!data) {
          resetStates();
          return;
        }

        const normalizedScores = Array.from(
          { length: SCORE_COLUMN_COUNT },
          (_, i) => data.scores[i] ?? null,
        );

        setScores(normalizedScores);
        setRhythmScores({
          A: data.rhythmA,
          B: data.rhythmB,
          C: data.rhythmC,
          D: data.rhythmD,
        });
        setNote1(data.cmt1 ?? "");
        setNote2(data.cmt2 ?? "");
        setUncoloredCount(data.wcpm ?? 0);

        setAnnotatorKey((prev) => prev + 1);
      } catch {
        if (!isMounted) return;
        resetStates();
      }
    };

    void loadExisting();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [studentId, graderId, resetStates]);

  // WordAnnotator → scores 배열 동기화
  const handleSelectionsChange = useCallback(
    (map: Record<number, number | null>) => {
      setScores((prev) => {
        const next = [...prev];
        for (let i = 0; i < SCORE_COLUMN_COUNT; i += 1) {
          const v = map[i];
          next[i] = typeof v === "number" ? v : null;
        }
        return next;
      });
    },
    [],
  );
  useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // 다른 입력창에 커서가 있으면 단축키 동작 금지
    const tagName = target.tagName.toLowerCase();
    const isEditable =
      tagName === "input" ||
      tagName === "textarea" ||
      tagName === "select" ||
      target.isContentEditable;

    if (isEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // t, T, 그리고 한글 ㅅ/ㅆ 자리에 해당하는 물리적 키
    const isToggleKey =
      e.key === "t" ||
      e.key === "T" ||
      e.code === "KeyT";

    if (!isToggleKey) return;

    setActiveTab((prev) => (prev === "annotator" ? "rubric" : "annotator"));
  };

  window.addEventListener("keydown", handleKeyDown);
  return () => {
    window.removeEventListener("keydown", handleKeyDown);
  };
}, []);

  return (
    <main className="min-h-screen w-full bg-stone-50">
      <div className="mx-auto max-w-[1400px] px-4 py-6">
        <div className="grid grid-cols-[70%_30%] gap-4">
          {/* ===== Left Panel ===== */}
          <section className="flex flex-col rounded-2xl bg-white p-4 shadow-sm">
            {/* 상단 통계 */}
            <div className="mb-3 grid grid-cols-3 gap-2">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] leading-4 text-stone-500">
                      {s.label}
                    </p>

                    {s.label === "채점자 ID" && (
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="rounded-md border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                      >
                        로그아웃
                      </button>
                    )}
                  </div>

                  <p className="mt-0.5 text-[16px] font-semibold leading-5 text-stone-900">
                    {s.value}
                  </p>
                </div>
              ))}
            </div>

            {/* 학생 ID / 오디오 */}
            <div className="mb-3 rounded-xl border border-stone-200 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor={selectId}
                  className="shrink-0 text-[13px] font-medium text-stone-700"
                >
                  학생 ID
                </label>

                <select
                  id={selectId}
                  value={studentId}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setStudentId(next);
                    setAudioSrc(`/api/audio/${next}.mp3`);
                    resetStates();
                  }}
                  className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-[13px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {studentIds.map((id) => {
                    const hasData = gradedSet.has(id);

                    return (
                      <option
                        key={id}
                        value={id}
                        className={hasData ? "text-emerald-700" : "text-red-600"}
                      >
                        {hasData ? "" : "●"} {id}
                      </option>
                    );
                  })}
                </select>

                <audio
                  controls
                  src={audioSrc || undefined}
                  className="ml-auto h-9 w-[440px] rounded-lg border border-stone-300 bg-white px-2"
                >
                  브라우저가 오디오 태그를 지원하지 않습니다.
                </audio>
              </div>

              {saveError && (
                <p className="mt-2 text-xs text-red-600">
                  저장 오류: {saveError}
                </p>
              )}
            </div>

{/* 본문 / 채점기준 탭 박스 */}
<div className="flex-1 min-h-0 rounded-xl border border-stone-200 bg-white flex">

  {/* 왼쪽 세로 탭 */}
  <div className="flex w-[20px] flex-col border-r border-stone-200">

    {/* 오류 체크 */}
    <button
      type="button"
      onClick={() => setActiveTab("annotator")}
      className={`
        h-[80px] flex items-center justify-center text-[11px] font-medium
        border-b border-stone-200
        ${
          activeTab === "annotator"
            ? "bg-white text-emerald-700 border-r-0"
            : "bg-stone-50 text-stone-500 hover:bg-stone-100"
        }
      `}
    >
      <span className="-rotate-90 whitespace-nowrap">
        오류 체크
      </span>
    </button>

    {/* 채점 기준 */}
    <button
      type="button"
      onClick={() => setActiveTab("rubric")}
      className={`
        h-[80px] flex items-center justify-center text-[11px] font-medium
        border-b border-stone-200
        ${
          activeTab === "rubric"
            ? "bg-white text-emerald-700 border-r-0"
            : "bg-stone-50 text-stone-500 hover:bg-stone-100"
        }
      `}
    >
      <span className="-rotate-90 whitespace-nowrap">
        채점 기준
      </span>
    </button>

  </div>

  {/* 오른쪽 내용 */}
  <div className="flex-1 min-h-0 overflow-auto p-3">
    {activeTab === "annotator" ? (
      <WordAnnotator
        key={annotatorKey}
        passage={PASSAGE}
        perRow={12}
        onUncoloredCountChange={setUncoloredCount}
        initialSelections={scores}
        onSelectionsChange={handleSelectionsChange}
      />
    ) : (
      <RubricTable />
      
    )}
  </div>
</div>

          </section>

          {/* ===== Right Panel ===== */}
          <aside className="flex h-full flex-col rounded-2xl bg-white p-3 shadow-sm">
            <div className="flex-1 space-y-2">
              {/* 운율성 평가 */}
              <div>
                <h3 className="text-sm font-semibold text-stone-800">
                  운율성 평가
                </h3>

                <div className="mt-1 rounded-lg border border-stone-300 bg-stone-50">
                  <table className="w-full border-collapse text-[12px] text-stone-800">
                    <tbody>
                      {RHYTHM_ROWS.map((row) => {
                        const rowId = row.id as RhythmRowId;
                        const selectedScore = rhythmScores[rowId];

                        return (
                          <tr
                            key={row.id}
                            className="border-b border-stone-300 last:border-b-0"
                          >
                            <td className="w-10 border-r border-stone-300 px-2 py-2 text-center font-semibold">
                              {row.id}
                            </td>
                            <td className="border-r border-stone-300 px-2 py-2">
                              {row.label}
                            </td>
                            {RHYTHM_SCORES.map((score) => {
                              const isSelected = selectedScore === score;
                              return (
                                <td
                                  key={`${row.id}-${score}`}
                                  className={`w-8 select-none cursor-pointer border-r border-stone-300 px-1 py-2 text-center last:border-r-0 transition-colors ${
                                    isSelected
                                      ? "bg-emerald-100 font-semibold text-emerald-800"
                                      : "bg-stone-50 hover:bg-stone-200"
                                  }`}
                                  onClick={() => {
                                    setRhythmScores((prev) => ({
                                      ...prev,
                                      [rowId]:
                                        prev[rowId] === score ? null : score,
                                    }));
                                  }}
                                >
                                  {score}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 비고 1 */}
              <div className="mt-5">
                <h3 className="text-sm font-semibold text-stone-800">비고</h3>
                <textarea
                  value={note1}
                  onChange={(e) => setNote1(e.target.value)}
                  className="mt-1 h-24 w-full resize-none rounded-lg border border-stone-300 bg-stone-50 px-2 py-1 text-[12px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="운율성 평가에 대한 코멘트를 입력하세요."
                />
              </div>

              {/* WCPM */}
              <div className="mt-7">
                <p className="mt-1 text-sm font-semibold text-stone-800">
                  WCPM :{" "}
                  <span className="text-emerald-700">
                    {uncoloredCount}
                  </span>
                </p>
              </div>

              {/* 비고 2 */}
              <div className="mt-5">
                <h3 className="text-sm font-semibold text-stone-800">비고</h3>
                <textarea
                  value={note2}
                  onChange={(e) => setNote2(e.target.value)}
                  className="mt-1 h-24 w-full resize-none rounded-lg border border-stone-300 bg-stone-50 px-2 py-1 text-[12px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="기타 관찰 내용이나 메모를 입력하세요."
                />
              </div>
            </div>

            {/* 하단 버튼 영역 */}
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={studentId <= 1 || isSaving}
                  className="h-9 w-full rounded-lg border border-stone-300 bg-white text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  이전
                </button>

                <button
                  type="button"
                  onClick={goNext}
                  disabled={isSaving || studentId >= maxStudentId}
                  className="h-9 w-full rounded-lg border border-stone-300 bg-white text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  다음
                </button>
              </div>

              <div>
                <button
                  type="button"
                  onClick={saveAndNext}
                  disabled={isSaving || studentId >= maxStudentId}
                  className="h-9 w-full rounded-lg bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSaving ? "저장 중..." : "저장 후 다음"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
