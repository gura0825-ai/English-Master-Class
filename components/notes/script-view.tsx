"use client";

import { useState, useTransition } from "react";
import { Check, Eye, EyeOff, Layers } from "lucide-react";

import { addScriptLineAsCard } from "@/app/(main)/notes/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Line = { id: string; text: string; meaning: string | null };

type CardState = "idle" | "pending" | "done" | { error: string };

/**
 * 스크립트 읽기 화면. [뜻 가리기]로 영어만 보며 읽고, 문장을 누르면 그 줄의 뜻만 보인다.
 * 문장마다 [카드로] 버튼으로 '문장' 카드를 만들어 복습 일정에 넣는다.
 */
export function ScriptView({
  noteId,
  lines,
  cardExpressions,
}: {
  noteId: string;
  lines: Line[];
  /** 이 노트에 이미 있는 카드의 표현 — 같은 문장이면 '카드 있음'으로 표시 */
  cardExpressions: string[];
}) {
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [cardState, setCardState] = useState<Record<string, CardState>>({});
  const [, startTransition] = useTransition();
  const existing = new Set(cardExpressions);
  const hasMeanings = lines.some((l) => l.meaning);

  const toggleAll = () => {
    setHideMeanings((v) => !v);
    setRevealed(new Set());
  };

  const reveal = (id: string) =>
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const makeCard = (line: Line) => {
    setCardState((s) => ({ ...s, [line.id]: "pending" }));
    startTransition(async () => {
      const result = await addScriptLineAsCard(noteId, line.id);
      setCardState((s) => ({ ...s, [line.id]: result.ok ? "done" : { error: result.message } }));
    });
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          스크립트 <span className="text-muted-foreground">{lines.length}문장</span>
        </h2>
        {hasMeanings && (
          <Button type="button" variant="outline" size="sm" onClick={toggleAll} aria-pressed={hideMeanings}>
            {hideMeanings ? <Eye /> : <EyeOff />}
            {hideMeanings ? "뜻 보기" : "뜻 가리기"}
          </Button>
        )}
      </div>
      {hideMeanings && (
        <p className="text-sm text-muted-foreground">영어만 읽어 보고, 모르는 문장을 누르면 그 줄의 뜻이 보여요.</p>
      )}

      <ol className="flex flex-col divide-y rounded-xl border bg-card">
        {lines.map((line, index) => {
          const showMeaning = !hideMeanings || revealed.has(line.id);
          const state = cardState[line.id] ?? "idle";
          const isCard = state === "done" || existing.has(line.text);
          return (
            <li key={line.id} className="flex gap-3 px-4 py-3">
              <span className="w-6 shrink-0 pt-0.5 text-right text-sm text-muted-foreground">{index + 1}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {hideMeanings && line.meaning ? (
                  <button
                    type="button"
                    onClick={() => reveal(line.id)}
                    aria-expanded={showMeaning}
                    className="min-h-12 text-left"
                  >
                    <span lang="en" className="block text-[17px] leading-relaxed break-words">
                      {line.text}
                    </span>
                    {showMeaning && (
                      <span className="mt-1 block leading-relaxed break-words text-muted-foreground">
                        {line.meaning}
                      </span>
                    )}
                  </button>
                ) : (
                  <>
                    <p lang="en" className="text-[17px] leading-relaxed break-words">
                      {line.text}
                    </p>
                    {line.meaning && (
                      <p className="leading-relaxed break-words text-muted-foreground">{line.meaning}</p>
                    )}
                  </>
                )}

                {line.meaning && (
                  <div className="flex items-center gap-2">
                    {isCard ? (
                      <span className="flex h-12 items-center gap-1 text-sm text-primary">
                        <Check className="size-4" aria-hidden />
                        카드 있음
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => makeCard(line)}
                        disabled={state === "pending"}
                        className="-ml-3 text-muted-foreground"
                      >
                        <Layers />
                        {state === "pending" ? "만드는 중…" : "카드로"}
                      </Button>
                    )}
                    {typeof state === "object" && (
                      <span role="alert" className={cn("text-sm text-destructive")}>
                        {state.error}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
