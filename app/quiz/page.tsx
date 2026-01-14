"use client";

import { useEffect, useMemo, useState } from "react";

type StudentProfile = {
  school: string;
  grade: string;
  klass: number;
  number: number;
  name: string;
};

type QuizItem = {
  id: number;
  question: string;
  options: string[];
  answer?: number; // 화면엔 안 쓰이지만 보관은 할 수 있음
};

function getErrorMessage(e: unknown) {
  return e instanceof Error ? e.message : "제출에 실패했습니다.";
}

export default function QuizPage() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // ✅ 남은 시간 표시용 카운트다운
  const [countdown, setCountdown] = useState<number>(5);

  // 미응답 안내 모달
  const [showConfirm, setShowConfirm] = useState(false);
  const [missingList, setMissingList] = useState<number[]>([]); // 미응답 문항 번호들(1-based)

  useEffect(() => {
    const stored = localStorage.getItem("studentProfile");
    if (stored) setProfile(JSON.parse(stored) as StudentProfile);
  }, []);

  // 퀴즈 데이터 (정답은 저장만, 화면에 노출 X)
  const quiz = useMemo<QuizItem[]>(
    () => [
      { id: 1, question: "글의 주제로 가장 적절한 것은?", options: ["인도의 농사 방법", "숲에 사는 다양한 동물", "코끼리와 함께 살아가기"], answer: 2 },
      { id: 2, question: "코끼리들이 Lina의 마을에서 한 일로 가장 적절한 것은?", options: ["농작물을 먹었다.", "강에서 목욕을 했다.", "사람들을 보고 도망갔다"], answer: 0 },
      { id: 3, question: "Lina에 대해 알 수 있는 것으로 가장 적절한 것은?", options: ["코끼리를 두려워했다.", "코끼리를 이해하려고 했다.", "코끼리를 해치고 싶어 했다."], answer: 1 },
      { id: 4, question: "글에서 가장 먼저 일어난 일로 가장 적절한 것은?", options: ["마을 사람들이 쌀과 바나나를 심었다.", "코끼리들이 숲에서 먹이를 찾지 못했다.", "마을 사람들이 코끼리들을 막기 위해 큰 소리를 냈다."], answer: 2 },
      { id: 5, question: "마을 사람들이 숲 근처에 먹이를 심은 결과로 일어난 일로 가장 적절한 것은?", options: ["코끼리들이 화가 났다.", "마을 사람들이 모든 농작물을 잃었다.", "코끼리들이 마을에 오지 않게 되었다."], answer: 1 },
    ],
    []
  );

  const labels: string[] = ["a", "b", "c", "d", "e"];
  const [showBackBlocked, setShowBackBlocked] = useState(false);

  const handleSelect = (qid: number, idx: number) => {
    if (done) return;
    setSelected((prev) => ({ ...prev, [qid]: idx }));
  };

  // 'abaca' 형태로 직렬화 (무응답은 '-')
  const buildQuizResult = () =>
    quiz
      .map((q) => {
        const idx = selected[q.id];
        return labels[idx] ?? "-";
      })
      .join("");

  // 실제 제출 로직
  const submitToServer = async () => {
    try {
      setSubmitting(true);
      const userId = localStorage.getItem("userId");
      const voicePath = localStorage.getItem("lastVoicePath");

      if (!userId || !voicePath) {
        alert("제출 정보가 부족합니다. 다시 시도해 주세요.");
        setSubmitting(false);
        return;
      }

      const quizString = buildQuizResult();

      const res = await fetch("/api/quiz-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: userId,
          voice_path: voicePath,
          quiz: quizString,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data?.error || `서버 오류: ${res.status}`);
      }

      setShowConfirm(false);
      setDone(true); // ✅ 여기까지만: 카운트다운은 아래 useEffect에서 시작
    } catch (e: unknown) {
      console.error(e);
      alert(getErrorMessage(e)); // ✅ any 제거
    } finally {
      setSubmitting(false);
    }
  };

  // ✅ 제출 완료 시 카운트다운 시작 & 정리
  useEffect(() => {
    if (!done) return;

    setCountdown(5);
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.location.href = "/";
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [done]);

  // 제출 버튼 클릭: 미응답 검사 → 모달 OR 바로 제출
  const handleSubmit = () => {
    if (done) return;
    const missing: number[] = [];
    quiz.forEach((q, i) => {
      if (selected[q.id] === undefined) missing.push(i + 1); // 1-based 번호
    });

    if (missing.length > 0) {
      setMissingList(missing);
      setShowConfirm(true);
      return;
    }

    // 전부 응답 → 바로 제출
    submitToServer();
  };

  // 처음으로 버튼 클릭 핸들러
  const handleGoToHome = () => {
    window.location.href = "/";
  };

  useEffect(() => {
    if (!showConfirm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowConfirm(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showConfirm]);

  // 🔒 뒤로가기 비활성화 + 단축키/마우스 버튼 차단
  useEffect(() => {
    const push = () => {
      try {
        history.pushState(null, "", location.href);
      } catch {}
    };

    // 최초 한 번 push
    push();

    // 브라우저 뒤로가기(popstate) 발생 시 다시 push하고 모달 띄우기
    const onPopState = () => {
      setShowBackBlocked(true);
      push();
    };

    // 단축키 차단
    const isEditable = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      const editable = el.getAttribute("contenteditable");
      return tag === "input" || tag === "textarea" || editable === "" || editable === "true";
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;

      const metaLeft = e.metaKey && (e.key === "[" || e.key === "ArrowLeft"); // ⌘+[ 또는 ⌘+←
      const altLeft = e.altKey && e.key === "ArrowLeft"; // Alt+←
      const backspaceNav = e.key === "Backspace"; // 일부 환경

      if (metaLeft || altLeft || backspaceNav) {
        e.preventDefault();
        e.stopPropagation();
        setShowBackBlocked(true);
        push();
      }
    };

    // 마우스 X 버튼(뒤로가기) 차단 시도
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 3 || e.button === 4) {
        e.preventDefault();
        e.stopPropagation();
        setShowBackBlocked(true);
        push();
      }
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("mousedown", onMouseDown, true);

    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("mousedown", onMouseDown, true);
    };
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-tr from-orange-50 via-amber-100 to-rose-100">
      <div className="w-full max-w-4xl bg-white/90 backdrop-blur-md rounded-2xl shadow-2xl p-8 space-y-8 relative">
        {/* 학생 정보 */}
        {profile && (
          <p className="text-sm text-stone-500">
            {profile.school} {profile.grade} {profile.klass}반 {profile.number}번 {profile.name}
          </p>
        )}

        <h1 className="text-2xl font-bold text-stone-700">읽은 글에 대해 물음에 답하시오.</h1>

        <div className="space-y-8">
          {quiz.map((q) => (
            <div key={q.id} className="space-y-3 rounded-xl border border-stone-300 bg-white p-4 shadow-sm">
              <p className="font-medium text-stone-900">
                {q.id}. {q.question}
              </p>

              <div className="grid gap-2">
                {q.options.map((opt, idx) => {
                  const isSelected = selected[q.id] === idx;

                  const badgeClass = [
                    "inline-flex items-center justify-center",
                    "h-7 w-7 shrink-0 rounded-full border text-xs font-semibold",
                    isSelected ? "bg-amber-500 border-amber-600 text-white" : "bg-white border-stone-300 text-stone-500",
                  ].join(" ");

                  const rowClass = [
                    "w-full text-left flex items-center gap-3 px-3 py-2 rounded-md transition",
                    isSelected ? "bg-amber-50" : "bg-white hover:bg-stone-100",
                    done ? "opacity-80 cursor-default" : "cursor-pointer",
                  ].join(" ");

                  return (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => handleSelect(q.id, idx)}
                      className={rowClass}
                      disabled={done}
                    >
                      <span className={badgeClass} aria-hidden="true">
                        {labels[idx]}
                      </span>
                      <span className="text-stone-800">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {!done && (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="block w-full md:w-1/2 mx-auto py-3 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-60"
          >
            {submitting ? "제출 중..." : "제출하기"}
          </button>
        )}

        {/* 모달 - 제출 버튼 위로 이동 */}
        {showConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none" aria-hidden={!showConfirm}>
            <div
              className="pointer-events-auto w-full max-w-md mx-4 rounded-xl border border-stone-200 bg-white p-6 shadow-2xl ring-1 ring-stone-200"
              role="alertdialog"
              aria-labelledby="missing-title"
            >
              <p id="missing-title" className="text-stone-800 font-semibold mb-2">
                입력되지 않은 값이 있습니다.
              </p>
              <p className="text-sm text-stone-600">미응답 문항: {missingList.join(", ")}</p>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfirm(false)}
                  className="px-4 py-2 rounded-md border border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
                >
                  다시하기
                </button>
                <button
                  type="button"
                  onClick={submitToServer}
                  disabled={submitting}
                  className="px-4 py-2 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {submitting ? "제출 중..." : "제출하기"}
                </button>
              </div>
            </div>
          </div>
        )}

        {done && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none">
            <div className="pointer-events-auto w-full max-w-md mx-4 rounded-2xl bg-white p-8 shadow-2xl ring-1 ring-stone-200 text-center">
              <div className="mb-6">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </div>
                <h2 className="text-xl font-bold text-stone-800 mb-2">제출이 완료되었습니다!</h2>
                <p className="text-sm text-stone-600 mb-6">퀴즈가 성공적으로 제출되었습니다.</p>

                <button
                  onClick={handleGoToHome}
                  className="w-full py-3 px-4 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors"
                >
                  처음으로 ({countdown}s)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ⛔ 뒤로가기 비활성화 안내 모달 */}
        {showBackBlocked && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center pointer-events-none">
            <div
              className="pointer-events-auto w-full max-w-md mx-4 rounded-xl border border-stone-200 bg-white p-6 shadow-2xl ring-1 ring-stone-200"
              role="alertdialog"
              aria-labelledby="backblock-title"
              aria-describedby="backblock-desc"
            >
              <h3 id="backblock-title" className="text-lg font-semibold text-stone-900">
                뒤로가기가 비활성화되었습니다.
              </h3>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowBackBlocked(false)}
                  className="px-4 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-60"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
