// components/QuestionPanelLite.tsx
import React from "react";

export type OptionKey = "A" | "B" | "C";
export type Option = { key: OptionKey; text: string };

export type Question = {
  id: number;
  title: string;
  options: Option[];
};

type Props = {
  qId: string;
  question: Question;
  selected: OptionKey | null;
  onChange: (k: OptionKey) => void;
};

export default function QuestionPanelLite({ qId, question, selected, onChange }: Props) {
  return (
    <div className="flex w-full flex-col">
      {/* 문항 제목 (기존 대비 1단계 축소) */}
      <h2 className="mb-3 text-xl font-bold leading-tight text-stone-900 md:text-[18px]">
        {question.title}
      </h2>

      {/* 선택지 (기존 대비 1단계 축소) */}
      <fieldset className="space-y-2.5" aria-labelledby={`legend-${qId}-${question.id}`}>
        <legend id={`legend-${qId}-${question.id}`} className="sr-only">
          정답 선택
        </legend>

        {question.options.map((opt) => {
          const checked = selected === opt.key;
          return (
            <label
              key={opt.key}
              htmlFor={`${qId}-${question.id}-${opt.key}`}
              className={[
                "flex cursor-pointer items-center gap-3 border p-3 transition-colors",
                checked ? "border-amber-300 bg-amber-50" : "border-stone-300 bg-white hover:bg-stone-50",
              ].join(" ")}
            >
              <input
                id={`${qId}-${question.id}-${opt.key}`}
                type="radio"
                name={`q-${qId}-${question.id}`}
                value={opt.key}
                checked={checked ?? false}
                onChange={() => onChange(opt.key)}
                className="h-5 w-5 accent-amber-800 border-amber-600 focus:ring-amber-700"
                aria-checked={checked ?? false}
              />
              <span className="text-base md:text-lg">
                <span className="mr-2 font-bold">{opt.key})</span> {opt.text}
              </span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
