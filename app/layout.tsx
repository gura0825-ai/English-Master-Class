import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "English Master Class",
  description: "매일 공부한 영어 표현을 기록하고 간격 반복으로 복습해요.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 폰이 다크 모드여도 흰 배경 디자인에 맞게 날짜 선택·드롭다운 등을 밝게 그린다
  colorScheme: "light",
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        {/* Pretendard 글꼴 (한글·영문) */}
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
