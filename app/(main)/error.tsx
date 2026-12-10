"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function MainError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-10 text-center">
      <TriangleAlert className="size-10 text-destructive" aria-hidden />
      <p className="text-lg font-semibold">화면을 불러오지 못했어요</p>
      <p className="text-sm text-muted-foreground">
        인터넷 연결을 확인하고 다시 시도해 주세요.
        {error.digest && <span className="mt-1 block font-mono text-xs">오류 코드: {error.digest}</span>}
      </p>
      <div className="mt-2 grid w-full max-w-xs grid-cols-2 gap-2">
        <Button type="button" onClick={reset}>
          다시 시도
        </Button>
        <Button asChild variant="outline">
          <Link href="/">홈으로</Link>
        </Button>
      </div>
    </div>
  );
}
