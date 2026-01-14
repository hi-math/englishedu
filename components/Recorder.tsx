"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// ==== Public API (pause 제거 버전) ====
export type RecorderAPI = {
  start: () => Promise<void>;
  stop: () => void;
  getState: () => "idle" | "recording" | "stopped";
  getSeconds: () => number;
};

// ==== Props ====
type Props = {
  maxSeconds?: number;
  onExpose?: (api: RecorderAPI) => void;
};

// ==== UI style ====
const BTN_STYLE =
  "inline-flex items-center justify-center h-10 px-4 rounded-md text-sm leading-none " +
  "border border-stone-300 bg-[#F5EFE6] text-stone-800 " +
  "hover:bg-amber-400/40 hover:border-amber-200 transition-colors " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CBDCEB] focus-visible:ring-offset-2";

export default function Recorder({ maxSeconds = 120, onExpose }: Props) {
  const router = useRouter();

  // ==== State ====
  const [supported, setSupported] = useState(false);
  const [recState, setRecState] = useState<"idle" | "recording" | "stopped">("idle");
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);

  // ==== Refs ====
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null); // auto-stop timer
  const streamRef = useRef<MediaStream | null>(null);

  // waveform refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);

  // modal
  const [showRestartModal, setShowRestartModal] = useState(false);

  // ==== Helpers ====
  const stopViz = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;

    const canvas = canvasRef.current;
    if (canvas) {
      const g = canvas.getContext("2d");
      if (g) g.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const startViz = useCallback((stream: MediaStream) => {
    type AudioContextCtor = { new (): AudioContext };
    const AC =
      (window as unknown as { AudioContext?: AudioContextCtor }).AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!AC) return;

    const ctx = new AC();
    audioCtxRef.current = ctx;

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.85;
    analyserRef.current = analyser;
    source.connect(analyser);

    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth * dpr;
    const h = canvas.clientHeight * dpr;
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    if (!g) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(dataArray);

      g.clearRect(0, 0, w, h);
      // mid line
      g.strokeStyle = "rgba(253, 186, 116, 0.25)";
      g.lineWidth = 1 * dpr;
      g.beginPath();
      g.moveTo(0, h / 2);
      g.lineTo(w, h / 2);
      g.stroke();

      // waveform
      g.strokeStyle = "rgba(245, 158, 11, 0.9)";
      g.lineWidth = 2 * dpr;
      g.beginPath();
      const slice = w / bufferLength;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * h) / 2;
        const x = i * slice;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    };

    draw();
  }, []);

  // ==== Effects ====
  useEffect(() => {
    setSupported(!!(navigator.mediaDevices && "MediaRecorder" in window));
    return () => {
      // global cleanup on unmount
      stopViz();
      stopTimer();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stopTimer, stopViz]);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      startViz(stream);

      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const rec = new MediaRecorder(stream, { mimeType: mime });
      mediaRecRef.current = rec;

      const localChunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) localChunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(localChunks, { type: "audio/webm" });
        setBlobUrl(URL.createObjectURL(blob));
        setRecState("stopped");
        stopTimer();
        stopViz();
        stream.getTracks().forEach((t) => t.stop());
      };

      setSeconds(0);
      rec.start(100);
      startTimer();
      setRecState("recording");

      // auto stop by maxSeconds
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, maxSeconds * 1000);
    } catch {
      alert("마이크 권한을 허용해 주세요 (브라우저 설정).");
    }
  }, [maxSeconds, startTimer, stopTimer, stopViz, startViz]);

  const stop = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      mediaRecRef.current.stop();
    }
  }, []);

  const reset = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setBlobUrl(null);
    setSeconds(0);
    setRecState("idle");
    streamRef.current?.getTracks().forEach((t) => t.stop());
    stopTimer();
    stopViz();
  }, [stopTimer, stopViz]);

  const toggleRecord = useCallback(async () => {
    if (recState === "recording") stop();
    else await start();
  }, [recState, start, stop]);

  const upload = useCallback(async () => {
    if (!blobUrl) return;

    const userId = localStorage.getItem("userId") || "unknown";
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, "0");
    const MM = pad(now.getMonth() + 1);
    const DD = pad(now.getDate());
    const HH = pad(now.getHours());
    const MN = pad(now.getMinutes());
    const SS = pad(now.getSeconds());
    const filename = `${userId}-${MM}-${DD}-${HH}-${MN}-${SS}.webm`;

    const blob = await (await fetch(blobUrl)).blob();
    const meta = { userId, takenAt: now.toISOString() } as const;

    const form = new FormData();
    form.append("audio", blob, filename);
    form.append("meta", JSON.stringify(meta));

    const res = await fetch("/api/upload", { method: "POST", body: form });
    let data: UploadOk | UploadErr | null = null;
    try {
      data = (await res.json()) as UploadOk | UploadErr;
    } catch {
      data = null;
    }

    if (!res.ok || !data || "error" in data) {
      const msg = data && "error" in data ? data.error : res.statusText;
      alert(`업로드 실패: ${msg}`);
      return;
    }

    localStorage.setItem("lastVoicePath", data.path);
    router.replace("/quiz");
  }, [blobUrl, router]);

  const confirmRestart = useCallback(async () => {
    setShowRestartModal(false);
    reset();
    await start();
  }, [reset, start]);

  const cancelRestart = useCallback(() => setShowRestartModal(false), []);

  // expose API
  useEffect(() => {
    if (!onExpose) return;
    const api: RecorderAPI = {
      start: async () => start(),
      stop: () => stop(),
      getState: () => recState,
      getSeconds: () => seconds,
    };
    onExpose(api);
  }, [onExpose, start, stop, recState, seconds]);

  // ==== Types for upload response ====
  type UploadOk = {
    id: string;
    path: string;
    bytes: number;
    type: string;
    createdAt: string;
    meta?: Record<string, unknown>;
  };
  type UploadErr = { error: string };

  if (!supported) {
    return (
      <div className="rounded-xl p-4 border border-stone-200 bg-white text-stone-700">
        이 브라우저는 직접 녹음을 지원하지 않습니다. Chrome/Edge 최신 버전을 권장합니다.
      </div>
    );
  }

  // ==== UI ====
  return (
    <div className="space-y-2">
      {/* 파형 + 토글 버튼 */}
      <div className="relative rounded-xl border border-amber-200 bg-stone-300/40 p-2">
        <canvas ref={canvasRef} className="h-12 w-full block" aria-label="audio waveform" />
        <button
          onClick={toggleRecord}
          aria-label={recState === "recording" ? "녹음 중지" : "녹음 시작"}
          className={[
            "absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full shadow-lg border",
            "flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2",
            recState === "recording"
              ? "bg-rose-600 hover:bg-rose-700 border-rose-700 text-white focus:ring-rose-600"
              : "bg-amber-600 hover:bg-amber-700 border-amber-700 text-white focus:ring-amber-600",
          ].join(" ")}
        >
          <span className="sr-only">{recState === "recording" ? "녹음 중지" : "녹음 시작"}</span>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 1 1-10 0H5a7 7 0 0 0 6 6.92V21H9v2h6v-2h-2v-3.08A7 7 0 0 0 19 11h-2z"/>
          </svg>
        </button>
      </div>

      {/* 컨트롤 영역 */}
      <div className="min-h-[44px] flex items-center justify-center">
        {recState === "recording" && (
          <button onClick={stop} className={BTN_STYLE}>완료</button>
        )}

        {recState === "stopped" && (
          <div className="flex gap-2">
            <button onClick={() => setShowRestartModal(true)} className={BTN_STYLE}>다시 하기</button>
            <button onClick={upload} className={BTN_STYLE}>제출하기</button>
          </div>
        )}
      </div>

      {/* 중앙 모달 */}
      {showRestartModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
          {/* 배경 (a11y) */}
          <div
            className="absolute inset-0 bg-black/40"
            role="button"
            tabIndex={0}
            onClick={cancelRestart}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") cancelRestart();
              if (e.key === "Escape") cancelRestart();
            }}
          />
          {/* 카드 */}
          <div className="relative z-10 w-[90%] max-w-md rounded-2xl border border-stone-200 bg-white shadow-xl">
            <div className="p-6">
              <h2 className="text-base font-semibold text-stone-800">확인</h2>
              <p className="mt-2 text-sm text-stone-600">녹음된 파일을 삭제하시겠습니까?</p>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={cancelRestart}
                  className="inline-flex h-10 items-center justify-center rounded-md px-4 text-sm border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CBDCEB] focus-visible:ring-offset-2"
                >
                  아니오
                </button>
                <button
                  onClick={confirmRestart}
                  className="inline-flex h-10 items-center justify-center rounded-md px-4 text-sm border border-rose-300 bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2"
                >
                  예
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
