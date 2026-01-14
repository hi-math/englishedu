"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type TaskVal = 1 | 2 | null;

function isAbortError(e: unknown): boolean {
  return !!(e && typeof e === "object" && "name" in e && (e as { name?: string }).name === "AbortError");
}

export default function AdminPage() {
  const router = useRouter();

  // 과제 토글: DB 값 수신 전엔 null
  const [task, setTask] = useState<TaskVal>(null);
  const [loadingTask, setLoadingTask] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  // 비밀번호 변경 모달 상태
  const [showPwModal, setShowPwModal] = useState(false);
  const [newPwDraft, setNewPwDraft] = useState("");
  const [pendingPw, setPendingPw] = useState<string | null>(null);
  const pwInputRef = useRef<HTMLInputElement | null>(null);

  // ── DB에서 task 불러오기 ─────────────────────────────────────────────
  useEffect(() => {
    const ac = new AbortController();
    let mounted = true;

    const fetchTask = async () => {
      try {
        setErr("");
        setLoadingTask(true);
        const res = await fetch("/api/admin/task", { signal: ac.signal, cache: "no-store" });
        const data = (await res.json()) as { ok: boolean; task: number | null; error?: string };

        if (!mounted) return;

        if (!res.ok || !data.ok || (data.task !== 1 && data.task !== 2)) {
          setTask(null);
          setErr("차시 정보를 불러오지 못했습니다.");
          return;
        }
        setTask(data.task as TaskVal); // 1이면 과제1, 2이면 과제2
      } catch (e) {
        if (!mounted || isAbortError(e)) return;
        setTask(null);
        setErr("네트워크 오류가 발생했습니다.");
      } finally {
        if (mounted) setLoadingTask(false);
      }
    };

    void fetchTask();
    return () => {
      mounted = false;
      ac.abort();
    };
  }, []);

  // 모달 열릴 때 자동 포커스
  useEffect(() => {
    if (showPwModal && pwInputRef.current) {
      pwInputRef.current.focus();
    }
  }, [showPwModal]);

  // ESC로 모달 닫기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPwModal(false);
        setNewPwDraft("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 메인 확인: pw(있으면) + task 한 번에 업데이트
  const onSubmitAll = async () => {
    try {
      setSubmitting(true);
      setErr("");

      if (task !== 1 && task !== 2) {
        setErr("차시 정보를 불러온 뒤 다시 시도하세요.");
        return;
      }

      const payload: Record<string, unknown> = { task };
      if (pendingPw && pendingPw.length > 0) payload.pw = pendingPw;

      const res = await fetch("/api/admin/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const isJson = (res.headers.get("content-type") ?? "").includes("application/json");
      const data = isJson ? ((await res.json()) as { ok?: boolean }) : { ok: false };

      if (res.ok && data.ok) {
        setPendingPw(null);
        setNewPwDraft("");
        router.push("/");
        return;
      }
      setErr("업데이트에 실패했습니다. 잠시 후 다시 시도하세요.");
    } catch {
      setErr("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  // 모달 확인: 서버 호출 없이 초안 → 대기(pending)로만 반영
  const onConfirmPwDraft = () => {
    if (newPwDraft.trim().length === 0) return;
    setPendingPw(newPwDraft.trim());
    setShowPwModal(false);
    setNewPwDraft("");
  };

  const onCancelPwDraft = () => {
    setShowPwModal(false);
    setNewPwDraft("");
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-tr from-orange-50 via-amber-100 to-rose-100">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-2xl rounded-2xl p-6">
        <h1 className="text-2xl font-bold text-amber-800 mb-4">관리자 설정</h1>

        {/* 비밀번호 변경 */}
        <div className="mb-5">
          <p className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
            비밀번호
            {pendingPw ? (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 border border-amber-300">
                미저장 변경
              </span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={() => setShowPwModal(true)}
            className="px-4 py-2 rounded-md border border-amber-300 text-amber-700 hover:bg-amber-50"
            disabled={submitting}
          >
            비밀번호 변경
          </button>
          <p className="mt-2 text-xs text-gray-500">
            모달에서 새 비밀번호를 입력한 뒤, 아래 <strong>확인</strong> 버튼을 눌러야 실제로 저장됩니다.
          </p>
        </div>

        {/* 과제 토글 */}
        <div className="mt-2">
          <p className="block text-sm font-medium text-gray-700 mb-2">과제 종류</p>
          <div className="inline-flex rounded-lg border border-amber-300 overflow-hidden">
            <button
              type="button"
              onClick={() => setTask(1)}
              className={`px-4 py-2 text-sm ${task === 1 ? "bg-amber-600 text-white" : "bg-white text-amber-700 hover:bg-amber-50"}`}
              aria-pressed={task === 1}
              disabled={loadingTask || submitting}
            >
              과제1
            </button>
            <button
              type="button"
              onClick={() => setTask(2)}
              className={`px-4 py-2 text-sm border-l border-amber-300 ${task === 2 ? "bg-amber-600 text-white" : "bg-white text-amber-700 hover:bg-amber-50"}`}
              aria-pressed={task === 2}
              disabled={loadingTask || submitting}
            >
              과제2
            </button>
          </div>
          {loadingTask ? <p className="mt-2 text-xs text-gray-500">차시 정보를 불러오는 중…</p> : null}
        </div>

        {err ? (
          <p className="mt-3 text-sm text-red-600" role="alert">
            {err}
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            disabled={submitting}
          >
            취소
          </button>
          <button
            type="button"
            onClick={onSubmitAll}
            className="px-4 py-2 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
            disabled={submitting || loadingTask || task === null}
          >
            확인
          </button>
        </div>
      </div>

      {/* 비밀번호 변경 모달 */}
      {showPwModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={onCancelPwDraft} aria-hidden="true" />
          <div className="relative z-10 w-[90%] max-w-sm rounded-xl bg-white shadow-2xl p-5">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">새 비밀번호 입력</h2>

            <label htmlFor="new-password" className="sr-only">
              새 비밀번호
            </label>
            <input
              ref={pwInputRef}
              id="new-password"
              type="password"
              value={newPwDraft}
              onChange={(e) => setNewPwDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newPwDraft.trim().length > 0) onConfirmPwDraft();
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-amber-400"
              placeholder="새 비밀번호를 입력하세요"
              autoComplete="new-password"
            />

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancelPwDraft}
                className="px-3 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={onConfirmPwDraft}
                className="px-3 py-2 rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                disabled={newPwDraft.trim().length === 0}
              >
                확인
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
