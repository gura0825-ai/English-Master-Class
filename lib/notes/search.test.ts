import { describe, expect, it } from "vitest";

import { sanitizeSearchTerm, toPgArrayLiteral } from "./search";

describe("sanitizeSearchTerm", () => {
  it("필터 문법을 깨는 문자를 지운다", () => {
    expect(sanitizeSearchTerm("  break   the ice ")).toBe("break the ice");
    expect(sanitizeSearchTerm("a,b),id.eq.(x")).toBe("a b id.eq. x");
    expect(sanitizeSearchTerm("100%_*")).toBe("100");
    expect(sanitizeSearchTerm("don't")).toBe("don t");
    expect(sanitizeSearchTerm(undefined)).toBe("");
  });
});

describe("toPgArrayLiteral", () => {
  it("값을 따옴표로 감싸 쉼표·중괄호·따옴표가 있어도 한 원소로 남긴다", () => {
    expect(toPgArrayLiteral(["미드"])).toBe('{"미드"}');
    expect(toPgArrayLiteral(["a,b"])).toBe('{"a,b"}');
    expect(toPgArrayLiteral(["a}"])).toBe('{"a}"}');
    expect(toPgArrayLiteral(['say "hi"'])).toBe('{"say \\"hi\\""}');
    expect(toPgArrayLiteral(["back\\slash"])).toBe('{"back\\\\slash"}');
  });
});
