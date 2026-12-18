import Link from "next/link";
import { FileText, Layers } from "lucide-react";

import { createNote } from "@/app/(main)/notes/actions";
import { NoteForm } from "@/components/notes/note-form";
import { todayInSeoul } from "@/lib/dates";
import type { NoteKind } from "@/lib/notes/constants";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic"; // 날짜 기본값(오늘)을 요청마다 계산

const KIND_OPTIONS: { kind: NoteKind; href: string; label: string; hint: string; icon: typeof Layers }[] = [
  { kind: "cards", href: "/notes/new", label: "카드 노트", hint: "단어·숙어·문장·문법", icon: Layers },
  { kind: "script", href: "/notes/new?kind=script", label: "스크립트 노트", hint: "뉴스·대본 전체 + 뜻", icon: FileText },
];

export default async function NewNotePage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const kind: NoteKind = (await searchParams).kind === "script" ? "script" : "cards";

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">노트 작성</h1>

      <nav aria-label="노트 유형" className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
        {KIND_OPTIONS.map((o) => {
          const active = o.kind === kind;
          const Icon = o.icon;
          return (
            <Link
              key={o.kind}
              href={o.href}
              replace
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center transition-colors",
                active ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-1.5 font-semibold">
                <Icon className="size-4" aria-hidden />
                {o.label}
              </span>
              <span className="text-xs">{o.hint}</span>
            </Link>
          );
        })}
      </nav>

      {/* key: 유형을 바꾸면 폼을 새로 그린다 */}
      <NoteForm
        key={kind}
        kind={kind}
        action={createNote}
        submitLabel="저장"
        cancelHref="/notes"
        initialValues={{
          study_date: todayInSeoul(),
          title: "",
          source: "",
          tags: "",
          memo: "",
          cards: [],
          lines: [],
        }}
      />
    </section>
  );
}
