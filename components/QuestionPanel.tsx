// components/QuestionPanel.tsx

type OptionKey = "A" | "B" | "C";
type Option = { key: OptionKey; text: string };
type Question = {
  id: number;
  title: string;
  memo: string; // 문자열로 변경된 스키마
  options: Option[];
  ask: string;
};

type Props = {
  qId: string;
  question: Question;
  selected: OptionKey | null;
  onChange: (k: OptionKey) => void;
};

export default function QuestionPanel({
  qId,
  question,
  selected,
  onChange,
}: Props) {
  return (
    <div className="flex w-full flex-col">
      {/* 제목 크게 */}
      <h2 className="mb-6 text-3xl font-bold leading-tight text-stone-900 md:text-[32px]">
        {question.title}
      </h2>

      {/* 지문: memo를 HTML로 렌더 (볼드/줄바꿈 지원) */}
      <div
        className="mb-6 whitespace-pre-line border border-stone-300 bg-stone-50 p-5 text-[17px] leading-8 text-stone-700 md:text-[18px]"
        // memo에 들어오는 HTML을 그대로 렌더합니다. 신뢰된 콘텐츠만 넣으세요.
        dangerouslySetInnerHTML={{ __html: question.memo }}
      />

      {/* 질문 문장 */}
      <p className="mb-5 text-2xl font-semibold text-stone-900 md:text-[22px]">
        {question.ask}
      </p>

      {/* 선택지 */}
      <fieldset className="space-y-3" aria-labelledby={`legend-${qId}-${question.id}`}>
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
                "flex cursor-pointer items-center gap-3 border p-4 transition-colors",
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
                className="h-5 w-5 border-amber-600 accent-amber-800 focus:ring-amber-700"
                aria-checked={checked ?? false}
              />
              <span className="text-lg md:text-xl">
                <span className="mr-2 font-bold">{opt.key})</span> {opt.text}
              </span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
