const BASE = "https://app.invalid";

/**
 * 로그인 후 돌아갈 경로(next)를 같은 사이트 안의 경로로만 제한한다.
 * 문자열 모양이 아니라 브라우저가 실제로 해석하는 URL 로 판단한다.
 * ("//evil.com", "/\\evil.com", "/\t/evil.com" 처럼 공백·제어문자가 지워지면 외부로 가는 값도 막는다)
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/")) return fallback;
  // 제어문자(탭·줄바꿈 등)와 역슬래시는 URL 해석을 바꿀 수 있으니 아예 거부
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;

  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;

  // 로그인·인증 경로로 다시 보내지 않는다
  if (url.pathname === "/login" || url.pathname.startsWith("/auth/")) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}
