import { describe, expect, it } from "vitest";

import { parseTags, validateNoteInput } from "./validation";

const base = {
  study_date: "2026-11-24",
  title: "  드라마 Friends S1E1  ",
  source: "",
  memo: "",
  tags: "drama, #Friends, friends",
  cardsJson: "[]",
};

describe("parseTags", () => {
  it("쉼표·줄바꿈으로 나누고 # 과 중복(대소문자 무시)을 없앤다", () => {
    expect(parseTags("영어, #drama ,\nDrama,  ,##미드")).toEqual(["영어", "drama", "미드"]);
    expect(parseTags("")).toEqual([]);
  });
});

describe("validateNoteInput", () => {
  it("노트 필드를 다듬고 빈 칸은 null 로", () => {
    const result = validateNoteInput(base);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.note).toEqual({
      study_date: "2026-11-24",
      title: "드라마 Friends S1E1",
      source: null,
      memo: null,
      tags: ["drama", "Friends"],
    });
    expect(result.cards).toEqual([]);
  });

  it("제목·날짜 오류", () => {
    const result = validateNoteInput({ ...base, title: "   ", study_date: "2026-02-30" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.title).toBe("제목을 입력해 주세요.");
    expect(result.fieldErrors.study_date).toBeDefined();
  });

  it("완전히 빈 카드 줄은 버리고, 일부만 채운 줄은 화면 줄 번호로 오류", () => {
    const cards = [
      { expression: "", meaning: "", example: "", my_note: "", type: "word" },
      { expression: "break the ice", meaning: "", example: "", my_note: "", type: "idiom" },
      { expression: " serendipity ", meaning: "뜻밖의 행운", example: "", my_note: "", type: "word" },
    ];
    const result = validateNoteInput({ ...base, cardsJson: JSON.stringify(cards) });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toEqual({ "cards.1.meaning": "뜻을 입력해 주세요." });
  });

  it("올바른 카드는 다듬어서 돌려준다", () => {
    const cards = [
      { expression: " serendipity ", meaning: "뜻밖의 행운", example: " ", my_note: "", type: "word" },
      { expression: "", meaning: "", example: "", my_note: "", type: "word" },
    ];
    const result = validateNoteInput({ ...base, cardsJson: JSON.stringify(cards) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cards).toEqual([
      { expression: "serendipity", meaning: "뜻밖의 행운", example: null, my_note: null, type: "word" },
    ]);
  });

  it("잘못된 유형·id·JSON 을 거부한다", () => {
    const bad = [{ id: "not-a-uuid", expression: "a", meaning: "b", type: "phrase" }];
    const r1 = validateNoteInput({ ...base, cardsJson: JSON.stringify(bad) });
    expect(r1.ok).toBe(false);
    if (!r1.ok) {
      expect(r1.fieldErrors["cards.0.id"]).toBeDefined();
      expect(r1.fieldErrors["cards.0.type"]).toBe("유형을 골라 주세요.");
    }
    const r2 = validateNoteInput({ ...base, cardsJson: "{oops" });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.fieldErrors.cards).toBeDefined();
  });
});

describe("validateNoteInput — 스크립트 노트", () => {
  const script = (lines: unknown) => ({ ...base, kind: "script", linesJson: JSON.stringify(lines) });

  it("빈 줄은 버리고 다듬는다, 뜻은 선택", () => {
    const result = validateNoteInput(
      script([
        { text: " Prices rose sharply. ", meaning: " 물가가 급등했다. " },
        { text: "", meaning: "" },
        { text: "Markets fell.", meaning: "" },
      ])
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.kind).toBe("script");
    expect(result.lines).toEqual([
      { text: "Prices rose sharply.", meaning: "물가가 급등했다." },
      { text: "Markets fell.", meaning: null },
    ]);
    expect(result.cards).toEqual([]);
  });

  it("뜻만 있고 영문이 없는 줄은 화면 줄 번호로 오류", () => {
    const result = validateNoteInput(script([{ text: "A.", meaning: "" }, { text: " ", meaning: "뜻만" }]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors).toEqual({ "lines.1.text": "영문 문장을 입력해 주세요." });
  });

  it("스크립트가 비면 오류", () => {
    const result = validateNoteInput(script([{ text: "", meaning: "" }]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors.lines).toBe("스크립트를 한 줄 이상 입력해 주세요.");
  });

  it("카드 노트는 lines 를 무시하고, 모르는 유형은 거부", () => {
    const cardsNote = validateNoteInput({ ...base, kind: "cards", linesJson: "{broken" });
    expect(cardsNote.ok).toBe(true);
    if (cardsNote.ok) expect(cardsNote.lines).toEqual([]);
    const bad = validateNoteInput({ ...base, kind: "video" });
    expect(bad.ok).toBe(false);
  });
});

describe("validateNoteInput — 여러 줄 예문·내 메모", () => {
  it("줄바꿈을 유지하고 \\r\\n 을 \\n 으로, 앞뒤·줄 끝 공백과 지나친 빈 줄을 정리한다", () => {
    const cards = [
      {
        expression: "break the ice",
        meaning: "어색함을 깨다",
        example: "  Let's break the ice.  \r\nIt broke the ice.\r\n\r\n\r\n\r\nGood idea. ",
        my_note: "1) 첫 만남\n2) 회의 시작",
        type: "idiom",
      },
    ];
    const result = validateNoteInput({ ...base, cardsJson: JSON.stringify(cards) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cards[0].example).toBe("Let's break the ice.\nIt broke the ice.\n\nGood idea.");
    expect(result.cards[0].my_note).toBe("1) 첫 만남\n2) 회의 시작");
  });

  it("줄바꿈·공백만 있으면 비어 있는 것으로 본다", () => {
    const cards = [{ expression: "x", meaning: "y", example: "\n \r\n", my_note: "  \n", type: "word" }];
    const result = validateNoteInput({ ...base, cardsJson: JSON.stringify(cards) });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.cards[0]).toMatchObject({ example: null, my_note: null });
  });
});
