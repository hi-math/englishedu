"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";

const COLORS = [
  "rgba(239,154,154,0.9)",
  "rgba(246,197,141,0.9)",
  "rgba(249,227,163,0.9)",
  "rgba(207,232,214,0.9)",
  "rgba(207,224,241,0.9)",
  "rgba(157,183,232,0.9)",
  "rgba(214,198,240,0.9)",
  "rgba(210,180,140,0.9)",
] as const;

const RESET_PREVIEW = "rgba(30,41,59,0.65)";
const DEFAULT_BG = "#efefefff";
const DEFAULT_BORDER = "rgba(0,0,0,.18)";

const LEGEND_LABELS = [
  "mispronunciation",
  "substitution",
  "refusal",
  "insertion",
  "omission",
  "repetition",
  "reversal",
  "self-correction",
] as const;

const KEY_TO_INDEX: Record<string, number> = {
  q: 0,
  w: 1,
  e: 2,
  r: 3,
  a: 4,
  s: 5,
  d: 6,
  f: 7,
};

type Selection = number | null;

type WordAnnotatorProps = {
  passage: string;
  perRow?: number;
  onUncoloredCountChange?: (count: number) => void;
  // DB에서 불러온 초기 점수 (score1~146)
  initialSelections?: (number | null)[] | undefined;
  // 현재 selections를 부모로 올려주는 콜백
  onSelectionsChange?: (map: Record<number, Selection>) => void;
};

type Token = {
  text: string;
  sentenceEnd: boolean;
  punct: string;
};

function tokenizeTokens(text: string): Token[] {
  const sentenceMatches = text.match(/[^.!?]*[.!?](?:["”']+)?/g) ?? [];
  const consumed = sentenceMatches.join("");
  const tail = text.slice(consumed.length).trim();
  const sentences = tail ? [...sentenceMatches, tail] : sentenceMatches;

  const out: Token[] = [];
  for (const sent of sentences) {
    const words = sent.match(/[A-Za-z’']+/g) ?? [];
    if (words.length === 0) continue;

    const punctMatch = sent.match(/[.!?]+(?:(?:["”']+))?\s*$/);
    const punct = punctMatch ? punctMatch[0].trim().replace(/["”']+/g, "") : "";

    words.forEach((w, i) => {
      out.push({
        text: w,
        sentenceEnd: i === words.length - 1,
        punct: i === words.length - 1 ? punct : "",
      });
    });
  }
  return out;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

type WordCellProps = {
  label: string;
  selected: Selection;
  onChange: (next: Selection) => void;
  onHoverState: (hovered: boolean) => void;
  isActive: boolean;
};

const BOX_W = 62;
const BOX_H = 26;
const LABEL_FONT = 12;

function WordCell({
  label,
  selected,
  onChange,
  onHoverState,
  isActive,
}: WordCellProps) {
  const areaRef = useRef<HTMLDivElement | null>(null);

  const applySelectedStyle = useCallback(
    (el: HTMLDivElement | null, sel: Selection) => {
      if (!el) return;
      if (sel === null) {
        el.style.backgroundColor = DEFAULT_BG;
        el.style.borderColor = DEFAULT_BORDER;
      } else {
        const c = COLORS[sel as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7];
        el.style.backgroundColor = c;
        el.style.borderColor = c;
      }
    },
    [],
  );

  useEffect(() => {
    applySelectedStyle(areaRef.current, selected);
  }, [applySelectedStyle, selected]);

  const previewEnter = (idx: number) => {
    const el = areaRef.current;
    if (!el) return;
    if (idx === 8) {
      el.style.backgroundColor = DEFAULT_BG;
      el.style.borderColor = DEFAULT_BORDER;
    } else {
      const c = COLORS[idx as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7];
      el.style.backgroundColor = c;
      el.style.borderColor = c;
    }
  };

  const previewLeave = () => {
    applySelectedStyle(areaRef.current, selected);
  };

  const choose = (idx: number) => {
    if (idx === 8) {
      onChange(null);
    } else {
      onChange(idx);
    }
  };

  const onKey = (e: ReactKeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(idx);
    }
  };

  return (
    <div
      ref={areaRef}
      className={`group relative select-none overflow-hidden rounded-none border-2 transition-[background-color,border-color] ${
        isActive ? "ring-2 ring-slate-400/80" : ""
      }`}
      style={{
        backgroundColor: DEFAULT_BG,
        borderColor: DEFAULT_BORDER,
        width: BOX_W,
        height: BOX_H,
      }}
      onMouseEnter={() => onHoverState(true)}
      onMouseLeave={() => onHoverState(false)}
    >
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1 py-[1px] font-bold leading-none text-stone-700"
        style={{ fontSize: LABEL_FONT }}
        aria-hidden="true"
      >
        {label}
      </div>

      {/* 5×2 + 우측 reset */}
      <div className="absolute inset-0 grid grid-cols-5 grid-rows-2 opacity-0 transition-opacity group-hover:opacity-100">
        {[...Array(8).keys()].map((idx) => {
          const row = idx < 4 ? 1 : 2;
          const col = idx < 4 ? idx + 1 : idx - 3;
          const isSelected = selected === idx;

          return (
            <button
              key={idx}
              type="button"
              className={`h-full w-full outline-none ${
                isSelected ? "ring-2 ring-inset ring-white/80" : ""
              }`}
              style={{
                gridRow: row,
                gridColumn: col,
                backgroundColor:
                  COLORS[idx as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7],
              }}
              aria-label={`${label}: ${
                LEGEND_LABELS[idx as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7]
              }`}
              onMouseEnter={() => previewEnter(idx)}
              onMouseLeave={previewLeave}
              onClick={() => choose(idx)}
              onKeyDown={(e) => onKey(e, idx)}
            />
          );
        })}

        <button
          type="button"
          className="h-full w-full outline-none"
          style={{
            gridColumn: 5,
            gridRow: "1 / span 2",
            backgroundColor: RESET_PREVIEW,
          }}
          aria-label={`${label}: reset`}
          onMouseEnter={() => previewEnter(8)}
          onMouseLeave={previewLeave}
          onClick={() => choose(8)}
          onKeyDown={(e) => onKey(e, 8)}
        />
      </div>
    </div>
  );
}

export default function WordAnnotator({
  passage,
  perRow = 5,
  onUncoloredCountChange,
  initialSelections,
  onSelectionsChange,
}: WordAnnotatorProps) {
  const tokens = useMemo(() => tokenizeTokens(passage), [passage]);

  const [selections, setSelections] = useState<Record<number, Selection>>(() => {
    if (!initialSelections || initialSelections.length === 0) {
      return {};
    }
    const next: Record<number, Selection> = {};
    const total = tokens.length;
    for (let i = 0; i < total && i < initialSelections.length; i += 1) {
      const v = initialSelections[i];
      if (v === null || v === undefined) continue;
      next[i] = v;
    }
    return next;
  });

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  
  const lastKeyRef = useRef<{ key: string; time: number } | null>(null);

  
  const setAt = useCallback((i: number, val: Selection) => {
    setSelections((prev) => ({ ...prev, [i]: val }));
  }, []);

  // selections가 바뀔 때마다 uncoloredCount + selections를 부모로 전달
  useEffect(() => {
  const total = tokens.length;
  let errorCount = 0;

  for (const [key, value] of Object.entries(selections)) {
    const idx = Number(key);
    if (idx >= total) continue;
    if (value === null) continue;      // 색 안 칠해진 건 당연히 오류 X

    // ✅ 연갈색(self-correction, 인덱스 7)은 오류에서 제외
    if (value === 7) continue;

    // 나머지 색깔은 전부 오류로 취급
    errorCount += 1;
  }

  // 정확하게 읽은 단어 수 = 전체 단어 - 오류 단어
  const correctCount = Math.max(total - errorCount, 0);

  if (onUncoloredCountChange) {
    onUncoloredCountChange(correctCount);
  }
  if (onSelectionsChange) {
    onSelectionsChange(selections);
  }
}, [tokens.length, selections, onUncoloredCountChange, onSelectionsChange]);

  const totalTokens = tokens.length;

  // 키보드 단축키(qwer/asdf/Space) + 화살표로 포커스 이동
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const keyLower = (e.key || "").toLowerCase();

      // 방향키로 포커스 이동
      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        if (totalTokens === 0) return;
        e.preventDefault();

        let nextIndex = hoveredIndex ?? 0;

        if (e.key === "ArrowRight") {
          nextIndex += 1;
        } else if (e.key === "ArrowLeft") {
          nextIndex -= 1;
        } else if (e.key === "ArrowUp") {
          nextIndex -= perRow;
        } else if (e.key === "ArrowDown") {
          nextIndex += perRow;
        }

        if (nextIndex < 0) nextIndex = 0;
        if (nextIndex >= totalTokens) nextIndex = totalTokens - 1;

        setHoveredIndex(nextIndex);
        return;
      }

      // 색칠 단축키는 활성 인덱스가 있을 때만 동작
      if (hoveredIndex === null) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const now = Date.now();
      const isSpace = e.code === "Space" || e.key === " ";

      let idx: number | undefined;
      let keyForFill: string | null = null;

      if (isSpace) {
        // reset 색 (idx=8 → null)
        idx = 8;
        keyForFill = "space";
      } else if (keyLower in KEY_TO_INDEX) {
        // q w e r a s d f
        idx = KEY_TO_INDEX[keyLower as keyof typeof KEY_TO_INDEX];
        keyForFill = keyLower;
      }

      // 단축키가 아니면 무시
      if (idx === undefined) return;

      // ✅ q/w/e/r/a/s/d/f/Space 더블 프레스 감지
      if (keyForFill !== null) {
        const last = lastKeyRef.current;
        const DOUBLE_PRESS_MS = 300;

        if (last && last.key === keyForFill && now - last.time < DOUBLE_PRESS_MS) {
          // 더블 프레스 → 현재 인덱스 이후 전부 채우기
          e.preventDefault();

          if (idx === 8) {
            // Space 더블프레스 → 이후 전부 reset(null)
            for (let i = hoveredIndex; i < totalTokens; i += 1) {
              setAt(i, null);
            }
          } else {
            // 나머지 단축키 → 이후 전부 해당 색으로 채우기
            for (let i = hoveredIndex; i < totalTokens; i += 1) {
              setAt(i, idx);
            }
          }

          lastKeyRef.current = null; // 다음 더블 프레스 위해 리셋
          return;
        }

        // 첫 번째 입력이거나, 너무 간격이 긴 입력 → 시간만 기록
        lastKeyRef.current = { key: keyForFill, time: now };
      }

      // 기본 동작: 현재 칸에만 적용
      e.preventDefault();
      setAt(hoveredIndex, idx === 8 ? null : idx);
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [hoveredIndex, perRow, setAt, totalTokens]);

  return (
    <div className="flex flex-col gap-3">
      {/* Legend */}
      <div className="sticky top-0 z-10 mx-auto -mt-1 mb-1 flex max-w-[92vw] flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-md border border-stone-200/60 bg-stone-50/80 px-2 py-1 text-[12px] text-stone-800 backdrop-blur">
        {COLORS.map((c, i) => (
          <div key={c} className="flex items-center gap-1 whitespace-nowrap">
            <span
              className="h-[12px] w-[12px] rounded-[3px] border border-black/15"
              style={{ backgroundColor: c }}
              aria-hidden="true"
            />
            {LEGEND_LABELS[i]}
          </div>
        ))}
        <div className="flex items-center gap-1 whitespace-nowrap">
          <span
            className="h-[12px] w-[12px] rounded-[3px] border border-black/15"
            style={{ backgroundColor: RESET_PREVIEW }}
            aria-hidden="true"
          />
          reset (Space)
        </div>
        <span className="ml-1 text-stone-500">q w e r / a s d f</span>
      </div>

      {/* 본문 박스들 */}
      <div className="flex flex-col gap-2">
        {chunk(tokens, perRow).map((row, rowIdx) => (
          <div key={rowIdx} className="flex flex-wrap gap-2">
            {row.map((t, i) => {
              const gIdx = rowIdx * perRow + i;
              const sel = selections[gIdx] ?? null;
              const isActive = hoveredIndex === gIdx;

              return (
                <React.Fragment key={`${t.text}-${gIdx}`}>
                  <div
                    onMouseEnter={() => setHoveredIndex(gIdx)}
                    onMouseLeave={(
                      e: ReactMouseEvent<HTMLDivElement, MouseEvent>,
                    ) => {
                      const rt = e.relatedTarget;
                      if (
                        !(rt instanceof Node) ||
                        !e.currentTarget.contains(rt)
                      ) {
                        setHoveredIndex((prev) =>
                          prev === gIdx ? null : prev,
                        );
                      }
                    }}
                  >
                    <WordCell
                      label={t.text}
                      selected={sel}
                      onChange={(val) => setAt(gIdx, val)}
                      onHoverState={(hover) =>
                        setHoveredIndex((prev) =>
                          hover ? gIdx : prev === gIdx ? null : prev,
                        )
                      }
                      isActive={isActive}
                    />
                  </div>

                  {t.sentenceEnd && t.punct && (
                    <span className="inline-flex items-end text-[14px] font-black leading-none text-black">
                      {t.punct}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
