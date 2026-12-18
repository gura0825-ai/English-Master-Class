/** 스크립트(대본·뉴스 등) 붙여넣기를 문장 단위로 나누고 번역과 짝짓는다 */

// 마침표가 붙어도 문장 끝이 아닌 흔한 약어 (소문자, 끝의 . 제외)
const ABBREVIATIONS = new Set([
  "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "mt", "vs", "etc", "inc", "ltd", "co", "corp",
  "no", "vol", "fig", "approx", "dept", "est", "gov", "gen", "sen", "rep", "rev", "capt", "col", "lt", "sgt",
  "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
]);

// 문장 끝 후보: . ! ? (여러 개 가능) 뒤에 닫는 따옴표·괄호가 붙고 공백이 오는 곳
const BOUNDARY = /([.!?]+)(["'”’)\]]*)(\s+)/g;

function isAbbreviation(word: string): boolean {
  const w = word.replace(/^["'“‘(\[]+/, "");
  if (!w) return false;
  if (ABBREVIATIONS.has(w.toLowerCase())) return true;
  if (/^[A-Z]$/.test(w)) return true; // 이니셜: J. K. Rowling
  if (/^(?:[A-Za-z]\.)+[A-Za-z]$/.test(w)) return true; // U.S, e.g, i.e, a.m
  return false;
}

/** 한 단락을 문장으로 나눈다. 한국어 번역(다. 요. ? !)에도 쓸 수 있다 */
export function splitSentences(paragraph: string): string[] {
  const text = paragraph.trim();
  if (!text) return [];
  const sentences: string[] = [];
  let start = 0;
  for (const match of text.matchAll(BOUNDARY)) {
    const punct = match[1];
    const punctIndex = match.index!;
    const end = punctIndex + punct.length + match[2].length; // 문장에 포함되는 끝
    const nextIndex = end + match[3].length;
    const nextChar = text[nextIndex] ?? "";

    if (punct === ".") {
      const before = text.slice(start, punctIndex);
      const lastWord = before.split(/\s+/).pop() ?? "";
      if (isAbbreviation(lastWord)) continue;
    }
    // 다음 글자가 영어 소문자면 문장 중간으로 본다 (approx. five, e.g. this)
    if (/[a-z]/.test(nextChar)) continue;

    sentences.push(text.slice(start, end).trim());
    start = nextIndex;
  }
  const rest = text.slice(start).trim();
  if (rest) sentences.push(rest);
  return sentences;
}

/** 여러 줄 글을 줄(빈 줄 제외)로 나누고, bySentence 면 각 줄을 다시 문장으로 나눈다 */
export function splitScript(text: string, bySentence: boolean): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return bySentence ? lines.flatMap(splitSentences) : lines;
}

export type ScriptPair = { text: string; meaning: string };

/**
 * 영문 줄과 번역 줄을 순서대로 짝짓는다.
 * 번역이 더 많으면 남는 번역은 마지막 줄 뜻 뒤에 이어 붙이고, 모자라면 뜻을 비워 둔다.
 */
export function pairScript(english: string[], meanings: string[]) {
  const pairs: ScriptPair[] = english.map((text, i) => ({ text, meaning: meanings[i] ?? "" }));
  const extra = meanings.slice(english.length);
  if (extra.length > 0 && pairs.length > 0) {
    const last = pairs[pairs.length - 1];
    last.meaning = [last.meaning, ...extra].filter(Boolean).join(" ");
  }
  return { pairs, englishCount: english.length, meaningCount: meanings.length };
}
