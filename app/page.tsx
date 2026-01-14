// app/page.tsx
"use client";

import "./globals.css";
import LoginCard from "../components/LoginCard";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type TaskVal = 1 | 2 | null;

function isAbortError(e: unknown): boolean {
  return !!(e && typeof e === "object" && "name" in e && (e as { name?: string }).name === "AbortError");
}

function clearByPatterns(patterns: RegExp[]): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (patterns.some((re) => re.test(k))) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export default function HomePage() {
  const router = useRouter();

  // ===== Admin modal state =====
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPw, setAdminPw] = useState("");
  const [adminErr, setAdminErr] = useState("");
  const adminInputRef = useRef<HTMLInputElement | null>(null);

  // ===== Rater (채점자) modal state =====
  const [showRaterModal, setShowRaterModal] = useState(false);
  const [raterId, setRaterId] = useState("");
  const [raterPw, setRaterPw] = useState("");
  const [raterErr, setRaterErr] = useState("");
  const [raterSubmitting, setRaterSubmitting] = useState(false);
  const raterIdRef = useRef<HTMLInputElement | null>(null);

  // ===== Task fetch state =====
  const [task, setTask] = useState<TaskVal>(null);
  const [loading, setLoading] = useState(true);
  const [fetchErr, setFetchErr] = useState<string>("");

  // DB의 admin.task 읽어서 제목/표시에만 사용 (라우팅은 LoginCard에서 처리)
  useEffect(() => {
    const ac = new AbortController();
    let mounted = true;

    const fetchTask = async () => {
      try {
        if (!mounted) return;
        setFetchErr("");
        setLoading(true);

        const res = await fetch("/api/admin/task", { signal: ac.signal, cache: "no-store" });
        const data = (await res.json()) as { ok: boolean; task: number | null; error?: string };

        if (!mounted) return;

        if (!res.ok || !data.ok || (data.task !== 1 && data.task !== 2)) {
          setTask(null);
          setFetchErr("수업 차시 정보를 불러오지 못했습니다.");
          return;
        }

        setTask(data.task as TaskVal);
      } catch (e) {
        if (isAbortError(e)) return;
        if (!mounted) return;
        setTask(null);
        setFetchErr("네트워크 오류가 발생했습니다.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void fetchTask();

    const retryId = setTimeout(() => {
      if (mounted) void fetchTask();
    }, 200);

    return () => {
      mounted = false;
      clearTimeout(retryId);
      ac.abort();
    };
  }, []);

  // 루트 입장 시 기록 초기화
  useEffect(() => {
    const patterns: RegExp[] = [
      /^q\d+$/, // q1 ~ q22
      /^blank-\d+$/, // blank-13 ~ blank-18
      /^part[1-4]Saved$/, // part1Saved ~ part4Saved
      /^(studentProfile)$/, // 저장된 프로필(있다면)
      /^(userId)$/, // 직전 로그인 아이디
      /^(titleMode)$/, // 페이지 타이틀 모드(있다면)
      /^(voice_path|lastVoicePath)$/, // 녹음 경로(있다면)
      /^(rater(Id|Count|LastId|StartId))$/, // 이전 채점자 정보 초기화
    ];

    clearByPatterns(patterns);

    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
  }, []);

  // 모달 포커스
  useEffect(() => {
    if (showAdminModal && adminInputRef.current) adminInputRef.current.focus();
  }, [showAdminModal]);

  useEffect(() => {
    if (showRaterModal && raterIdRef.current) raterIdRef.current.focus();
  }, [showRaterModal]);

  // ESC로 모달 닫기 (둘 다)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAdminModal(false);
        setAdminPw("");
        setAdminErr("");
        setShowRaterModal(false);
        setRaterId("");
        setRaterPw("");
        setRaterErr("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ===== Admin modal handlers =====
  const openAdmin = (): void => {
    setShowAdminModal(true);
    setAdminPw("");
    setAdminErr("");
  };

  const cancelAdmin = (): void => {
    setShowAdminModal(false);
    setAdminPw("");
    setAdminErr("");
  };

  const confirmAdmin = async (): Promise<void> => {
    try {
      setAdminErr("");
      const res = await fetch("/api/admin/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPw }),
      });

      const data = (await res.json()) as { ok: boolean; error?: string };
      if (res.ok && data.ok) {
        setShowAdminModal(false);
        setAdminPw("");
        router.push("/admin");
        return;
      }

      if (data.error === "MISMATCH") setAdminErr("비밀번호가 일치하지 않습니다.");
      else if (data.error === "NO_ADMIN_ROW") setAdminErr("관리자 비밀번호가 설정되지 않았습니다.");
      else if (data.error === "INVALID_INPUT") setAdminErr("입력이 올바르지 않습니다.");
      else setAdminErr("서버 오류가 발생했습니다. 잠시 후 다시 시도하세요.");
    } catch {
      setAdminErr("네트워크 오류가 발생했습니다.");
    }
  };

  // ===== Rater modal handlers =====
  const openRater = (): void => {
    setShowRaterModal(true);
    setRaterId("");
    setRaterPw("");
    setRaterErr("");
  };

  const cancelRater = (): void => {
    setShowRaterModal(false);
    setRaterId("");
    setRaterPw("");
    setRaterErr("");
    setRaterSubmitting(false);
  };

  // (app/page.tsx) confirmRater만 교체
const confirmRater = async (): Promise<void> => {
  const id = raterId.trim();
  const password = raterPw; // 비밀번호는 공백도 값일 수 있어 trim하지 않음

  if (!id || !password) {
    setRaterErr("아이디와 비밀번호를 입력하세요.");
    return;
  }
  if (raterSubmitting) return; // 중복 제출 방지

  try {
    setRaterSubmitting(true);
    setRaterErr("");

    const res = await fetch("/api/rater/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, password }),
    });

    const data = (await res.json()) as {
      ok: boolean;
      error?: "INVALID_INPUT" | "NOT_FOUND" | "MISMATCH" | "SERVER_ERROR";
      rater?: { id: string; count: number; last_id: string | null; start_id: string | null };
    };

    if (!res.ok || !data.ok || !data.rater) {
      if (data?.error === "INVALID_INPUT") setRaterErr("입력이 올바르지 않습니다.");
      else if (data?.error === "NOT_FOUND") setRaterErr("존재하지 않는 아이디입니다.");
      else if (data?.error === "MISMATCH") setRaterErr("비밀번호가 일치하지 않습니다.");
      else setRaterErr("로그인에 실패했습니다. 잠시 후 다시 시도하세요.");
      return;
    }

    // 성공: 이전 값 정리 후 저장
    try {
      localStorage.removeItem("raterId");
      localStorage.removeItem("raterCount");
      localStorage.removeItem("raterLastId");
      localStorage.removeItem("raterStartId");

      localStorage.setItem("raterId", data.rater.id);
      localStorage.setItem("raterCount", String(data.rater.count));
      if (data.rater.last_id != null) localStorage.setItem("raterLastId", data.rater.last_id);
      if (data.rater.start_id != null) localStorage.setItem("raterStartId", data.rater.start_id);
    } catch {
      // storage 실패는 무시
    }

    setShowRaterModal(false);
    setRaterId("");
    setRaterPw("");

    router.push("/rat1");
  } catch {
    setRaterErr("네트워크 오류가 발생했습니다.");
  } finally {
    setRaterSubmitting(false);
  }
};


  const title =
    task === 1
      ? "1차시 - 영어 독해"
      : task === 2
      ? "2차시 - 글 소리 내어 읽기"
      : loading
      ? "차시 정보를 불러오는 중…"
      : "차시 정보가 없습니다";

  return (
    <main
      className="relative min-h-screen flex items-center justify-center p-6
                 bg-gradient-to-tr from-orange-50 via-amber-100 to-rose-100 overflow-hidden"
    >
      {/* 라디얼 하이라이트 */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_500px_at_15%_10%,rgba(255,255,255,0.55),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(1200px_600px_at_80%_110%,rgba(255,255,255,0.4),transparent_65%)]" />

      <div className="w-full max-w-6xl grid md:grid-cols-2 gap-0 bg-white/95 backdrop-blur-sm shadow-2xl rounded-2xl overflow-visible">
        {/* 왼쪽: 제목 + 로그인 폼 */}
        <div className="p-10 md:p-14">
          <h1 className="text-3xl md:text-4xl font-bold mb-6 text-amber-800">{title}</h1>

          {fetchErr ? (
            <div className="mb-6 rounded-md border border-red-200 bg-red-50 p-4 text-red-700">{fetchErr}</div>
          ) : null}

          <LoginCard task={task} loadingTask={loading} />
        </div>

        {/* 오른쪽: 일러스트 */}
        <div className="relative hidden md:flex items-center justify-center bg-white">
          <Image
            src="/images/main2.svg"
            alt="로그인 일러스트 예시"
            width={640}
            height={800}
            className="w-auto max-h-[85%] object-contain select-none"
            sizes="(min-width: 768px) 50vw, 100vw"
            priority
          />
        </div>
      </div>

      {/* 우하단: 채점자 모드 버튼 (관리자 모드 위) */}
      <button
        type="button"
        onClick={openRater}
        className="fixed right-4 bottom-16 z-50 text-xs md:text-sm px-3 py-2 rounded-md
                   border border-teal-300 bg-white/85 backdrop-blur hover:bg-teal-50
                   text-teal-700 shadow-sm"
        aria-haspopup="dialog"
        aria-controls="rater-modal"
      >
        채점자 모드
      </button>

      {/* 우하단: 관리자 모드 버튼 */}
      <button
        type="button"
        onClick={openAdmin}
        className="fixed right-4 bottom-4 z-50 text-xs md:text-sm px-3 py-2 rounded-md
                   border border-amber-300 bg-white/80 backdrop-blur hover:bg-amber-50
                   text-amber-700 shadow-sm"
        aria-haspopup="dialog"
        aria-controls="admin-modal"
      >
        관리자 모드
      </button>

      {/* 채점자 로그인 모달 */}
      {showRaterModal ? (
        <div role="dialog" aria-modal="true" id="rater-modal" className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={cancelRater} aria-hidden />
          <div className="relative z-10 w-[90%] max-w-sm rounded-xl bg-white shadow-2xl p-5">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">채점자 로그인</h2>
            <label htmlFor="rater-id" className="sr-only">
              아이디
            </label>
            <input
              ref={raterIdRef}
              id="rater-id"
              type="text"
              value={raterId}
              onChange={(e) => setRaterId(e.target.value)}
              className="mb-2 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-teal-400"
              placeholder="아이디"
              autoComplete="username"
            />
            <label htmlFor="rater-password" className="sr-only">
              비밀번호
            </label>
            <input
              id="rater-password"
              type="password"
              value={raterPw}
              onChange={(e) => setRaterPw(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void confirmRater();
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-teal-400"
              placeholder="비밀번호"
              autoComplete="current-password"
            />

            {raterErr ? (
              <p className="mt-2 text-sm text-red-600" role="alert">
                {raterErr}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={cancelRater}
                className="px-3 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
                disabled={raterSubmitting}
              >
                취소
              </button>
              <button
                type="button"
                onClick={confirmRater}
                className="px-3 py-2 rounded-md bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
                disabled={raterSubmitting}
              >
                {raterSubmitting ? "확인 중…" : "확인"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 관리자 비밀번호 모달 */}
      {showAdminModal ? (
        <div role="dialog" aria-modal="true" id="admin-modal" className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={cancelAdmin} aria-hidden />
          <div className="relative z-10 w-[90%] max-w-sm rounded-xl bg-white shadow-2xl p-5">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">관리자 로그인</h2>
            <label htmlFor="admin-password" className="sr-only">
              비밀번호
            </label>
            <input
              ref={adminInputRef}
              id="admin-password"
              type="password"
              value={adminPw}
              onChange={(e) => setAdminPw(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void confirmAdmin();
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-amber-400"
              placeholder="비밀번호를 입력하세요"
              autoComplete="current-password"
            />
            {adminErr ? (
              <p className="mt-2 text-sm text-red-600" role="alert">
                {adminErr}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={cancelAdmin}
                className="px-3 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                취소
              </button>
              <button type="button" onClick={confirmAdmin} className="px-3 py-2 rounded-md bg-amber-600 text-white hover:bg-amber-700">
                확인
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
