import { describe, expect, it } from "vitest";

import { pairScript, splitScript, splitSentences } from "./script-parse";

describe("splitSentences", () => {
  it("마침표·물음표·느낌표 뒤에서 나눈다", () => {
    expect(splitSentences("Prices rose sharply. Why? Nobody knows! Markets fell.")).toEqual([
      "Prices rose sharply.",
      "Why?",
      "Nobody knows!",
      "Markets fell.",
    ]);
  });

  it("약어·이니셜·U.S. 에서는 나누지 않는다", () => {
    expect(
      splitSentences("Mr. Smith met Dr. Lee in the U.S. capital. J. K. Rowling wrote it at 7 a.m. Today it rained.")
    ).toEqual(["Mr. Smith met Dr. Lee in the U.S. capital.", "J. K. Rowling wrote it at 7 a.m. Today it rained."]);
  });

  it("따옴표·괄호로 끝나는 문장과 말줄임표", () => {
    expect(splitSentences('He said, "I quit." Then he left... (It was over.) Done.')).toEqual([
      'He said, "I quit."',
      "Then he left...",
      "(It was over.)",
      "Done.",
    ]);
  });

  it("다음 글자가 소문자면 나누지 않는다, 숫자 소수점도 그대로", () => {
    expect(splitSentences("It costs approx. five dollars, i.e. cheap. Rates hit 3.5 percent.")).toEqual([
      "It costs approx. five dollars, i.e. cheap.",
      "Rates hit 3.5 percent.",
    ]);
  });

  it("한국어 번역도 나눈다", () => {
    expect(splitSentences("물가가 급등했다. 왜일까요? 아무도 모른다!")).toEqual([
      "물가가 급등했다.",
      "왜일까요?",
      "아무도 모른다!",
    ]);
  });
});

describe("splitScript", () => {
  const text = "Ross: Hi. How are you?\r\n\r\n  Rachel: Fine.  \n";
  it("bySentence 면 줄 안의 문장까지 나눈다", () => {
    expect(splitScript(text, true)).toEqual(["Ross: Hi.", "How are you?", "Rachel: Fine."]);
  });
  it("아니면 줄 단위만 (빈 줄 제외)", () => {
    expect(splitScript(text, false)).toEqual(["Ross: Hi. How are you?", "Rachel: Fine."]);
  });
});

describe("pairScript", () => {
  it("순서대로 짝짓고, 번역이 모자라면 빈 뜻", () => {
    expect(pairScript(["A.", "B.", "C."], ["가.", "나."])).toEqual({
      pairs: [
        { text: "A.", meaning: "가." },
        { text: "B.", meaning: "나." },
        { text: "C.", meaning: "" },
      ],
      englishCount: 3,
      meaningCount: 2,
    });
  });
  it("번역이 더 많으면 마지막 줄 뜻에 이어 붙인다", () => {
    expect(pairScript(["A."], ["가.", "나.", "다."]).pairs).toEqual([{ text: "A.", meaning: "가. 나. 다." }]);
  });
});
