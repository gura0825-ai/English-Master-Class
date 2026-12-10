import Link from "next/link";
import { SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-3 text-center">
        <SearchX className="size-10 text-muted-foreground" aria-hidden />
        <h1 className="text-lg font-semibold">찾는 화면이 없어요</h1>
        <p className="text-sm text-muted-foreground">주소가 바뀌었거나 지워진 노트일 수 있어요.</p>
        <Button asChild className="mt-2 w-full">
          <Link href="/">홈으로</Link>
        </Button>
      </div>
    </main>
  );
}
