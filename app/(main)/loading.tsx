/** 화면을 불러오는 동안 (느린 모바일 회선에서 눌렀는데 반응이 없는 것처럼 보이지 않게) */
export default function Loading() {
  return (
    <div role="status" aria-label="불러오는 중" className="flex flex-col gap-4">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-muted" />
      <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      <span className="sr-only">불러오는 중…</span>
    </div>
  );
}
