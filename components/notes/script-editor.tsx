"use client";

import { useMemo, useState } from "react";
import { ClipboardPaste, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/notes/constants";
import { pairScript, splitScript } from "@/lib/notes/script-parse";
import type { ScriptLineDraft } from "@/lib/notes/types";
import { cn } from "@/lib/utils";

export type ScriptRow = ScriptLineDraft & { key: string };

let keySeq = 0;
export const newScriptRowKey = () => `line-${++keySeq}`;

type ScriptEditorProps = {
  formId: string;
  rows: ScriptRow[];
  setRows: (updater: (prev: ScriptRow[]) => ScriptRow[]) => void;
  errors: Record<string, string>;
};

/** 스크립트 노트: 영문 대본과 번역을 붙여넣어 문장별로 나누고, 줄마다 영문·뜻을 고친다 */
export function ScriptEditor({ formId, rows, setRows, errors }: ScriptEditorProps) {
  const hasContent = rows.some((r) => r.text.trim() || r.meaning.trim());
  const [pasteOpen, setPasteOpen] = useState(!hasContent);
  const [englishText, setEnglishText] = useState("");
  const [meaningText, setMeaningText] = useState("");
  const [bySentence, setBySentence] = useState(true);

  const preview = useMemo(
    () => pairScript(splitScript(englishText, bySentence), splitScript(meaningText, bySentence)),
    [englishText, meaningText, bySentence]
  );
  const mismatch = preview.meaningCount > 0 && preview.meaningCount !== preview.englishCount;

  const applyPaste = () => {
    if (preview.pairs.length === 0) return;
    setRows((prev) => {
      const filled = prev.filter((r) => r.text.trim() || r.meaning.trim());
      return [...filled, ...preview.pairs.map((p) => ({ ...p, key: newScriptRowKey() }))];
    });
    setEnglishText("");
    setMeaningText("");
    setPasteOpen(false);
  };

  const update = (key: string, patch: Partial<ScriptRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const insertAfter = (key: string) =>
    setRows((prev) => {
      const i = prev.findIndex((r) => r.key === key);
      const next = [...prev];
      next.splice(i + 1, 0, { key: newScriptRowKey(), text: "", meaning: "" });
      return next;
    });

  const remove = (key: string) => setRows((prev) => prev.filter((r) => r.key !== key));

  const lineCount = rows.filter((r) => r.text.trim()).length;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          스크립트 <span className="text-muted-foreground">{lineCount}문장</span>
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPasteOpen((v) => !v)}
          aria-expanded={pasteOpen}
        >
          <ClipboardPaste />
          {hasContent ? "더 붙여넣기" : "붙여넣기"}
        </Button>
      </div>
      {errors.lines && <p className="text-sm text-destructive">{errors.lines}</p>}

      {pasteOpen && (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-accent/40 p-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-script-en`}>영문 스크립트</Label>
            <Textarea
              id={`${formId}-script-en`}
              value={englishText}
              onChange={(e) => setEnglishText(e.target.value)}
              rows={7}
              lang="en"
              placeholder={
                "뉴스 기사, 영상 대본 등을 통째로 붙여넣으세요.\n\nInflation rose sharply last month. Economists expect rates to climb."
              }
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-script-ko`}>
              뜻 <span className="font-normal text-muted-foreground">(선택 · 번역을 같은 순서로)</span>
            </Label>
            <Textarea
              id={`${formId}-script-ko`}
              value={meaningText}
              onChange={(e) => setMeaningText(e.target.value)}
              rows={5}
              placeholder={"지난달 물가가 급격히 올랐다. 경제학자들은 금리가 오를 것으로 본다."}
            />
          </div>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={bySentence}
              onChange={(e) => setBySentence(e.target.checked)}
              className="size-5 accent-[var(--primary)]"
            />
            문장 단위로 나누기 <span className="text-muted-foreground">(끄면 줄바꿈 기준)</span>
          </label>

          {englishText.trim() && (
            <p className={cn("text-sm", mismatch && "text-destructive")}>
              영문 <strong>{preview.englishCount}</strong>문장
              {preview.meaningCount > 0 && (
                <>
                  {" "}· 뜻 <strong>{preview.meaningCount}</strong>문장
                </>
              )}
              {mismatch && " — 개수가 달라요. 추가한 뒤 줄마다 짝을 확인해 주세요."}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="ghost" onClick={() => setPasteOpen(false)}>
              닫기
            </Button>
            <Button type="button" onClick={applyPaste} disabled={preview.pairs.length === 0}>
              {preview.pairs.length}문장 추가
            </Button>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <ol className="flex flex-col gap-2">
          {rows.map((row, index) => {
            const p = `${formId}-line-${row.key}`;
            const textError = errors[`lines.${index}.text`];
            const meaningError = errors[`lines.${index}.meaning`];
            return (
              <li
                key={row.key}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border bg-card p-3",
                  (textError || meaningError) && "border-destructive/60"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="pl-1 text-sm font-medium text-muted-foreground">{index + 1}</span>
                  <span className="flex">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => insertAfter(row.key)}
                      aria-label={`${index + 1}번 문장 아래에 줄 추가`}
                    >
                      <Plus />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(row.key)}
                      aria-label={`${index + 1}번 문장 지우기`}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                </div>
                <label htmlFor={`${p}-text`} className="sr-only">
                  {index + 1}번 영문
                </label>
                <Textarea
                  id={`${p}-text`}
                  value={row.text}
                  onChange={(e) => update(row.key, { text: e.target.value })}
                  rows={2}
                  lang="en"
                  placeholder="영문 문장"
                  maxLength={LIMITS.scriptText}
                  aria-invalid={!!textError || undefined}
                  className="min-h-14"
                />
                {textError && <p className="text-sm text-destructive">{textError}</p>}
                <label htmlFor={`${p}-meaning`} className="sr-only">
                  {index + 1}번 뜻
                </label>
                <Textarea
                  id={`${p}-meaning`}
                  value={row.meaning}
                  onChange={(e) => update(row.key, { meaning: e.target.value })}
                  rows={2}
                  placeholder="뜻 (선택)"
                  maxLength={LIMITS.scriptMeaning}
                  aria-invalid={!!meaningError || undefined}
                  className="min-h-14 bg-muted/40"
                />
                {meaningError && <p className="text-sm text-destructive">{meaningError}</p>}
              </li>
            );
          })}
        </ol>
      )}

      <Button
        type="button"
        variant="outline"
        onClick={() => setRows((prev) => [...prev, { key: newScriptRowKey(), text: "", meaning: "" }])}
      >
        <Plus />
        문장 추가
      </Button>
    </section>
  );
}
