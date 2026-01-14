"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

type FormState = {
  school: string;
  grade: string;
  klass: number;
  number: number;
  name: string;
};

type LoginOk = { id: string | number };
type LoginErr = { error: string };

function hasId(x: unknown): x is LoginOk {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" || typeof o.id === "number";
}

// ✅ 루트에서 내려주는 props
type Props = {
  task: 1 | 2 | null;
  loadingTask?: boolean;
};

export default function LoginCard({ task, loadingTask = false }: Props) {
  const router = useRouter();
  const pathname = usePathname();

  const classes = useMemo(() => Array.from({ length: 5 }, (_, i) => i + 1), []);
  const numbers = useMemo(() => Array.from({ length: 30 }, (_, i) => i + 1), []);
  const rowClass = "w-full flex items-center gap-4 py-3";
  const headClass = "shrink-0 text-xl md:text-xl font-semibold text-stone-500";

  const [form, setForm] = useState<FormState>({
    school: "",
    grade: "1학년",
    klass: 0,
    number: 0,
    name: "",
  });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  // 드롭다운 열림 상태 + 바깥 클릭 닫기
  const [open, setOpen] = useState<{ number: boolean; name: boolean }>({ number: false, name: false });
  const numberRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (open.number && numberRef.current && !numberRef.current.contains(t)) {
        setOpen((o) => ({ ...o, number: false }));
      }
      if (open.name && nameRef.current && !nameRef.current.contains(t)) {
        setOpen((o) => ({ ...o, name: false }));
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open.number, open.name]);

  const selectSchool = (value: "G학교" | "B학교") =>
    setForm((f) => ({ ...f, school: f.school === value ? "" : value }));
  const selectKlass = (n: number) => setForm((f) => ({ ...f, klass: f.klass === n ? 0 : n }));

  const submitBtn =
    "w-full mt-2 py-3.5 rounded-xl bg-amber-600 text-white text-lg font-semibold hover:bg-amber-700 disabled:opacity-60";

  useEffect(() => {
    // 경로 변화 로깅(개발 편의)
    console.log("📍 path changed:", pathname);
  }, [pathname]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    if (!form.school || !form.grade || !form.klass || !form.number || !form.name.trim()) {
      setErr("모든 항목을 입력해 주세요. (학교 선택 포함)");
      return;
    }

    // ✅ task 준비 상태 확인
    if (loadingTask || task === null) {
      setErr("차시 정보를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    const targetPath = task === 1 ? "/page1" : "/record";

    setLoading(true);
    try {
      localStorage.setItem("studentProfile", JSON.stringify(form));

      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          school: form.school,
          grade: form.grade,
          klass: form.klass,
          number: form.number,
          name: form.name.trim(),
        }),
      });

      let data: LoginOk | LoginErr | null = null;
      try {
        data = (await res.json()) as unknown as LoginOk | LoginErr;
      } catch {
        data = null;
      }

      if (!res.ok || !data || "error" in data) {
        setErr("입력정보가 잘못되었습니다.");
        alert("입력정보가 잘못되었습니다.");
        return;
      }

      // 성공: userId 저장 후 라우팅
      if (hasId(data)) {
        localStorage.setItem("userId", String(data.id));
      }

      router.replace(targetPath);

      // 폴백: 300ms 내 경로가 유지되면 하드 네비게이션
      setTimeout(() => {
        if (location.pathname !== targetPath) {
          console.warn("router navigation blocked → forcing hard navigation");
          location.assign(targetPath);
        }
      }, 300);
    } catch (error) {
      console.error(error);
      setErr("네트워크 오류가 발생했습니다.");
      alert("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm mx-auto px-4 space-y-6 md:space-y-7">
      {/* 학교 · 학년 · 반 */}
      <div className="w-full flex flex-col divide-y divide-amber-100">
        {/* 학교 */}
        <div className={rowClass}>
          <span className={headClass}>학교</span>
          <div role="group" aria-label="학교 선택" className="ml-auto flex gap-2">
            <button
              type="button"
              disabled={loading}
              className={[
                "px-4 py-2.5 rounded-xl border transition text-base md:text-lg",
                form.school === "G학교"
                  ? "bg-amber-600 text-white border-amber-600 shadow"
                  : "bg-white text-stone-800 border-stone-300 hover:bg-amber-50",
              ].join(" ")}
              aria-pressed={form.school === "G학교"}
              onClick={() => selectSchool("G학교")}
            >
              G학교
            </button>
            <button
              type="button"
              disabled={loading}
              className={[
                "px-4 py-2.5 rounded-xl border transition text-base md:text-lg",
                form.school === "B학교"
                  ? "bg-amber-600 text-white border-amber-600 shadow"
                  : "bg-white text-stone-800 border-stone-300 hover:bg-amber-50",
              ].join(" ")}
              aria-pressed={form.school === "B학교"}
              onClick={() => selectSchool("B학교")}
            >
              B학교
            </button>
          </div>
        </div>

        {/* 학년 */}
        <div className={rowClass}>
          <span className={headClass}>학년</span>
          <div className="ml-auto">
            <span
              className={[
                "px-4 py-2.5 rounded-xl border transition text-base md:text-lg",
                "bg-amber-600 text-white border-amber-600 shadow",
              ].join(" ")}
            >
              1학년
            </span>
          </div>
        </div>

        {/* 반 */}
        <div className={rowClass}>
          <span className={headClass}>반</span>
          <div role="group" aria-label="반 선택" className="ml-auto flex flex-wrap gap-1.5 md:gap-2 max-w-[280px] justify-end">
            {classes.map((n) => (
              <button
                key={n}
                type="button"
                disabled={loading}
                className={[
                  "px-4 py-2.5 rounded-xl border transition text-base md:text-lg",
                  form.klass === n ? "bg-amber-600 text-white border-amber-600 shadow" : "bg-white text-stone-800 border-stone-300 hover:bg-amber-50",
                ].join(" ")}
                aria-pressed={form.klass === n}
                onClick={() => selectKlass(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* 번호 */}
        <div className={rowClass}>
          <span className={headClass}>번호</span>
          <div className="ml-auto relative" ref={numberRef}>
            <button
              type="button"
              className={[
                "px-4 py-2.5 rounded-xl border transition text-base md:text-lg",
                form.number ? "bg-amber-600 text-white border-amber-600 shadow" : "bg-white text-stone-800 border-stone-300 hover:bg-amber-50",
              ].join(" ")}
              aria-haspopup="menu"
              aria-expanded={open.number}
              onClick={() => setOpen((o) => ({ ...o, number: !o.number, name: false }))}
              disabled={loading}
            >
              {form.number ? `${form.number}번` : "번호 선택"}
            </button>

            {open.number && (
              <div role="menu" className="absolute right-0 mt-2 w-64 rounded-xl border border-stone-200 bg-white shadow-lg p-2 z-20">
                <div className="grid grid-cols-5 gap-1.5">
                  {numbers.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={[
                        "py-2 rounded-lg border text-sm",
                        form.number === n ? "bg-amber-600 text-white border-amber-600 shadow" : "bg-white text-stone-800 border-stone-300 hover:bg-amber-50",
                      ].join(" ")}
                      onClick={() => {
                        setForm((f) => ({ ...f, number: n }));
                        setOpen((o) => ({ ...o, number: false }));
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 이름 */}
        <div className={rowClass}>
          <span className={headClass}>이름</span>
          <div className="ml-auto relative" ref={nameRef}>
            <button
              type="button"
              className={[
                "px-4 py-2.5 rounded-xl border transition text-base md:text-lg",
                form.name.trim() ? "bg-amber-600 text-white border-amber-600 shadow" : "bg-white text-stone-800 border-stone-300 hover:bg-amber-50",
              ].join(" ")}
              aria-haspopup="dialog"
              aria-expanded={open.name}
              onClick={() => setOpen((o) => ({ ...o, name: !o.name, number: false }))}
              disabled={loading}
            >
              {form.name.trim() ? form.name : "이름 입력"}
            </button>

            {open.name && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-stone-200 bg-white shadow-lg p-3 z-20">
                <label className="sr-only" htmlFor="name-input">
                  이름 입력
                </label>
                <input
                  id="name-input"
                  type="text"
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-base text-stone-900 placeholder-stone-400 focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                  placeholder="이름을 입력하세요"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    className="px-3 py-2 rounded-lg border border-stone-300 text-sm text-stone-800 hover:bg-amber-50"
                    onClick={() => setOpen((o) => ({ ...o, name: false }))}
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    className="px-3 py-2 rounded-lg bg-amber-600 text-white text-sm hover:bg-amber-700"
                    onClick={() => setOpen((o) => ({ ...o, name: false }))}
                    disabled={!form.name.trim()}
                  >
                    적용
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {err && <p className="text-base text-rose-600">{err}</p>}

      <button type="submit" disabled={loading || loadingTask || task === null} className={submitBtn}>
        {loadingTask ? "차시 불러오는 중..." : loading ? "확인 중..." : "시작하기"}
      </button>
    </form>
  );
}
