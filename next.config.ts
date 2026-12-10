import type { NextConfig } from "next";

/** 모든 응답에 붙이는 기본 보안 헤더 */
const securityHeaders = [
  // 다른 사이트가 이 앱을 iframe 으로 몰래 띄워 클릭을 유도하지 못하게 (특히 /r/[token] 평가 버튼)
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // 외부로 나가는 요청에는 주소의 경로(토큰 등)를 빼고 도메인만 보낸다
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
