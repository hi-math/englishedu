"use client";

import { useEffect, useState } from "react";
import Recorder, { type RecorderAPI } from "../../components/Recorder";

type StudentProfile = {
  school: string;
  grade: string;
  klass: number;
  number: number;
  name: string;
};

function isStudentProfile(x: unknown): x is StudentProfile {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.school === "string" &&
    typeof o.grade === "string" &&
    typeof o.klass === "number" &&
    typeof o.number === "number" &&
    typeof o.name === "string"
  );
}

export default function RecordPage() {
  // 미사용 변수 경고를 피하려면 앞에 _ 를 붙여두면 ESLint 규칙상 무시됩니다.
  const [_api, setApi] = useState<RecorderAPI | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("studentProfile");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (isStudentProfile(parsed)) setProfile(parsed);
      else setProfile(null);
    } catch {
      setProfile(null);
    }
  }, []);

  return (
    <main className="relative min-h-screen flex items-center justify-center p-6
                     bg-gradient-to-tr from-orange-50 via-amber-100 to-rose-100 overflow-hidden">
      {/* 배경 장식 */}
      <div className="pointer-events-none absolute inset-0
                      bg-[radial-gradient(900px_500px_at_15%_10%,rgba(255,255,255,0.5),transparent_60%)]" />

      {/* 컨테이너 */}
      <div className="w-full max-w-7xl h-[90vh] bg-white/90 backdrop-blur-md rounded-2xl shadow-2xl flex flex-col">
        {/* 상단(20%) */}
        <div className="flex-[2] px-8 py-6 md:px-10 md:py-6 border-b border-stone-200">
          <div className="grid grid-cols-[1fr_520px] gap-4 items-start">
            {/* 왼쪽: 로그인 정보 + 지시문 */}
            <div className="flex flex-col gap-2">
              {profile && (
                <p className="text-sm text-stone-500 leading-tight">
                  {profile.school} {profile.grade} {profile.klass}반 {profile.number}번 {profile.name}
                </p>
              )}
              <h1 className="text-xl md:text-2xl font-semibold text-stone-600 leading-tight">
                녹음 버튼을 누른 후 글을 소리내어 읽으세요
              </h1>
            </div>

            {/* 오른쪽: 녹음 패널 */}
            <div className="h-[140px] self-start rounded-2xl border border-amber-300 bg-amber-100/60 px-4 py-3">
              <Recorder maxSeconds={60} onExpose={setApi} />
            </div>
          </div>
        </div>

        {/* 하단(80%) - 글 영역 */}
        <div className="flex-[8] p-8 md:p-10 overflow-y-auto">
          <p className="text-lg md:text-2xl text-stone-700 font-serif leading-relaxed whitespace-pre-line">
            &nbsp;&nbsp;My name is Lina. I live in India. There is a big forest near my village. There are many animals in the forest.
            {"\n"}&nbsp;&nbsp;One morning, three elephants came to my village. They could not find food in the forest. So they ate the fruit and vegetables on our farms. Every day, more elephants came and ate our food. My father told everyone, “We have to stop the elephants.”
            {"\n"}&nbsp;&nbsp;The people in my village tried many things. We made loud noises. We also used fire. But the elephants were not scared.
            {"\n"}&nbsp;&nbsp;One day, I said, “Don’t hurt the elephants! They’re just hungry.”
            {"\n"}&nbsp;&nbsp;My father said, “You’re right. We can plant some food for them.” The people in my village planted rice and bananas near the forest. The elephants loved our presents.
            {"\n"}&nbsp;&nbsp;Now, the elephants don’t come to my village anymore. They are happy. We are happy, too.
          </p>
        </div>
      </div>
    </main>
  );
}
