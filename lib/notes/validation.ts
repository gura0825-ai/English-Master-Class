import { z } from "zod";

import { isDateString } from "@/lib/dates";

import { CARD_TYPES, LIMITS, NOTE_KINDS, type NoteKind } from "./constants";

/** "영어, #drama , 영어" → ["영어", "drama"] (앞의 #·공백 제거, 대소문자 무시 중복 제거) */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of input.split(/[,\n]/)) {
    const tag = raw.trim().replace(/^#+/, "").trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}은(는) ${max.toLocaleString()}자 이하로 입력해 주세요.`)
    .transform((v) => (v === "" ? null : v));

/** 여러 줄 입력(예문·내 메모): 줄바꿈을 \n 으로 맞추고, 줄 끝 공백과 3줄 이상 빈 줄을 정리한다 */
const multilineText = (max: number, label: string) =>
  z
    .string()
    .transform((v) =>
      v
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((line) => line.trimEnd())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    )
    .pipe(optionalText(max, label));

export const noteFieldsSchema = z.object({
  study_date: z
    .string()
    .refine(isDateString, "날짜를 다시 선택해 주세요."),
  title: z
    .string()
    .trim()
    .min(1, "제목을 입력해 주세요.")
    .max(LIMITS.title, `제목은 ${LIMITS.title}자 이하로 입력해 주세요.`),
  source: optionalText(LIMITS.source, "출처"),
  memo: optionalText(LIMITS.memo, "메모"),
  tags: z
    .string()
    .transform(parseTags)
    .pipe(
      z
        .array(z.string().max(LIMITS.tag, `태그는 하나에 ${LIMITS.tag}자 이하로 입력해 주세요.`))
        .max(LIMITS.tags, `태그는 ${LIMITS.tags}개까지 넣을 수 있어요.`)
    ),
});

export const cardSchema = z.object({
  id: z.uuid().optional(),
  expression: z
    .string()
    .trim()
    .min(1, "표현을 입력해 주세요.")
    .max(LIMITS.expression, `표현은 ${LIMITS.expression}자 이하로 입력해 주세요.`),
  meaning: z
    .string()
    .trim()
    .min(1, "뜻을 입력해 주세요.")
    .max(LIMITS.meaning, `뜻은 ${LIMITS.meaning}자 이하로 입력해 주세요.`),
  example: multilineText(LIMITS.example, "예문"),
  my_note: multilineText(LIMITS.myNote, "내 메모"),
  type: z.enum(CARD_TYPES, "유형을 골라 주세요."),
});

export const scriptLineSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "영문 문장을 입력해 주세요.")
    .max(LIMITS.scriptText, `문장은 ${LIMITS.scriptText.toLocaleString()}자 이하로 입력해 주세요.`),
  meaning: optionalText(LIMITS.scriptMeaning, "뜻"),
});

export type ValidCard = z.output<typeof cardSchema>;
export type ValidScriptLine = z.output<typeof scriptLineSchema>;
export type ValidNoteFields = z.output<typeof noteFieldsSchema>;

const rawCardSchema = z.object({
  id: z.string().optional(),
  expression: z.string().default(""),
  meaning: z.string().default(""),
  example: z.string().default(""),
  my_note: z.string().default(""),
  type: z.string().default("word"),
});

const rawScriptLineSchema = z.object({
  text: z.string().default(""),
  meaning: z.string().default(""),
});

export type NoteValidationResult =
  | { ok: true; kind: NoteKind; note: ValidNoteFields; cards: ValidCard[]; lines: ValidScriptLine[] }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

/**
 * 폼 값 검증. 완전히 빈 카드·스크립트 줄은 버리고, 오류 키는 화면의 줄 번호
 * (cards.{i}.필드, lines.{i}.필드)를 쓴다. 스크립트 노트는 문장이 1줄 이상 있어야 하고 카드는 선택.
 */
export function validateNoteInput(input: {
  kind?: unknown;
  study_date: unknown;
  title: unknown;
  source: unknown;
  memo: unknown;
  tags: unknown;
  cardsJson: unknown;
  linesJson?: unknown;
}): NoteValidationResult {
  const fieldErrors: Record<string, string> = {};

  const kindResult = z.enum(NOTE_KINDS).safeParse(input.kind ?? "cards");
  const kind: NoteKind = kindResult.success ? kindResult.data : "cards";
  if (!kindResult.success) fieldErrors.kind = "노트 유형을 다시 골라 주세요.";

  const noteResult = noteFieldsSchema.safeParse({
    study_date: String(input.study_date ?? ""),
    title: String(input.title ?? ""),
    source: String(input.source ?? ""),
    memo: String(input.memo ?? ""),
    tags: String(input.tags ?? ""),
  });
  if (!noteResult.success) {
    for (const issue of noteResult.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
  }

  let rawCards: z.output<typeof rawCardSchema>[] = [];
  try {
    const parsed = z.array(rawCardSchema).safeParse(JSON.parse(String(input.cardsJson ?? "[]")));
    if (parsed.success) rawCards = parsed.data;
    else fieldErrors.cards = "카드 정보를 읽지 못했어요. 새로고침 후 다시 시도해 주세요.";
  } catch {
    fieldErrors.cards = "카드 정보를 읽지 못했어요. 새로고침 후 다시 시도해 주세요.";
  }

  const cards: ValidCard[] = [];
  rawCards.forEach((raw, index) => {
    const isEmpty = [raw.expression, raw.meaning, raw.example, raw.my_note].every((v) => !v.trim());
    if (isEmpty) return;
    const result = cardSchema.safeParse(raw);
    if (result.success) {
      cards.push(result.data);
    } else {
      for (const issue of result.error.issues) {
        const key = `cards.${index}.${String(issue.path[0] ?? "expression")}`;
        fieldErrors[key] ??= issue.message;
      }
    }
  });

  if (cards.length > LIMITS.cards) {
    fieldErrors.cards = `카드는 한 노트에 ${LIMITS.cards}개까지 넣을 수 있어요.`;
  }

  const lines: ValidScriptLine[] = [];
  if (kind === "script") {
    let rawLines: z.output<typeof rawScriptLineSchema>[] = [];
    try {
      const parsed = z.array(rawScriptLineSchema).safeParse(JSON.parse(String(input.linesJson ?? "[]")));
      if (parsed.success) rawLines = parsed.data;
      else fieldErrors.lines = "스크립트를 읽지 못했어요. 새로고침 후 다시 시도해 주세요.";
    } catch {
      fieldErrors.lines = "스크립트를 읽지 못했어요. 새로고침 후 다시 시도해 주세요.";
    }

    rawLines.forEach((raw, index) => {
      if (!raw.text.trim() && !raw.meaning.trim()) return;
      const result = scriptLineSchema.safeParse(raw);
      if (result.success) {
        lines.push(result.data);
      } else {
        for (const issue of result.error.issues) {
          const key = `lines.${index}.${String(issue.path[0] ?? "text")}`;
          fieldErrors[key] ??= issue.message;
        }
      }
    });

    if (!fieldErrors.lines && lines.length === 0 && !Object.keys(fieldErrors).some((k) => k.startsWith("lines."))) {
      fieldErrors.lines = "스크립트를 한 줄 이상 입력해 주세요.";
    }
    if (lines.length > LIMITS.scriptLines) {
      fieldErrors.lines = `스크립트는 ${LIMITS.scriptLines}줄까지 넣을 수 있어요. 노트를 나눠 주세요.`;
    }
  }

  if (Object.keys(fieldErrors).length > 0 || !noteResult.success) {
    return { ok: false, message: "입력한 내용을 확인해 주세요.", fieldErrors };
  }
  return { ok: true, kind, note: noteResult.data, cards, lines };
}
