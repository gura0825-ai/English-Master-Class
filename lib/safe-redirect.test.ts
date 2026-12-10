import { describe, expect, it } from "vitest";

import { safeNextPath } from "./safe-redirect";

describe("safeNextPath", () => {
  it("같은 사이트 경로는 그대로", () => {
    expect(safeNextPath("/notes")).toBe("/notes");
    expect(safeNextPath("/notes/new?x=1")).toBe("/notes/new?x=1");
    expect(safeNextPath("/notes?q=break%20the%20ice&tag=%EB%AF%B8%EB%93%9C")).toBe(
      "/notes?q=break%20the%20ice&tag=%EB%AF%B8%EB%93%9C"
    );
  });

  it("외부로 나가는 값은 모두 / 로", () => {
    for (const bad of [
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\r\n/evil.com",
      "/ /evil.com".replace(" ", "\u0000"),
      "https://evil.com",
      "evil.com",
      "javascript:alert(1)",
      "",
      null,
      undefined,
    ]) {
      expect(safeNextPath(bad), JSON.stringify(bad)).toBe("/");
    }
  });

  it("인코딩된 슬래시는 같은 사이트 안의 경로로 남는다", () => {
    expect(safeNextPath("/%2F%2Fevil.com")).toBe("/%2F%2Fevil.com");
  });

  it("로그인·인증 경로로는 다시 보내지 않는다", () => {
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath("/login?next=/notes")).toBe("/");
    expect(safeNextPath("/auth/callback?code=x")).toBe("/");
    expect(safeNextPath("/./login")).toBe("/");
  });
});
