import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil } from "lucide-react";
import { z } from "zod";

import { updateNote } from "@/app/(main)/notes/actions";
import { DeleteNoteButton } from "@/components/notes/delete-note-button";
import { Markdown } from "@/components/notes/markdown";
import { NoteForm } from "@/components/notes/note-form";
import { ScriptView } from "@/components/notes/script-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateKo, relativeDayKo, todayInSeoul } from "@/lib/dates";
import { CARD_TYPE_LABELS, type NoteKind } from "@/lib/notes/constants";
import type { CardRow, NoteRow, ScriptLineRow } from "@/lib/notes/types";
import { MAX_STAGE } from "@/lib/srs";
import { describeDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export default async function NoteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id } = await params;
  const { edit } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: note }, { data: cardsData }, linesResult] = await Promise.all([
    supabase.from("notes").select("*").eq("id", id).maybeSingle<NoteRow>(),
    supabase
      .from("cards")
      .select("*")
      .eq("note_id", id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .returns<CardRow[]>(),
    supabase
      .from("script_lines")
      .select("*")
      .eq("note_id", id)
      .order("position", { ascending: true })
      .returns<ScriptLineRow[]>(),
  ]);
  if (!note) notFound();
  const cards = cardsData ?? [];
  // 스크립트 SQL(20261218000000_scripts.sql)을 아직 실행하지 않았으면 kind 가 없다 → 카드 노트로 본다
  const kind: NoteKind = note.kind === "script" ? "script" : "cards";
  if (linesResult.error && kind === "script") {
    console.error("[note] script_lines:", describeDbError(linesResult.error));
  }
  const lines = linesResult.data ?? [];

  if (edit === "1") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">노트 수정</h1>
        <NoteForm
          kind={kind}
          action={updateNote.bind(null, note.id)}
          submitLabel="저장"
          cancelHref={`/notes/${note.id}`}
          initialValues={{
            study_date: note.study_date,
            title: note.title,
            source: note.source ?? "",
            tags: note.tags.join(", "),
            memo: note.memo ?? "",
            cards: cards.map((c) => ({
              id: c.id,
              expression: c.expression,
              meaning: c.meaning,
              example: c.example ?? "",
              my_note: c.my_note ?? "",
              type: c.type,
              stage: c.stage,
            })),
            lines: lines.map((l) => ({ text: l.text, meaning: l.meaning ?? "" })),
          }}
        />
      </section>
    );
  }

  const today = todayInSeoul();

  return (
    <article className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/notes"
          className="-ml-2 flex h-12 w-fit items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          노트 목록
        </Link>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          {kind === "script" && <Badge variant="accent">스크립트</Badge>}
          <span>
            {formatDateKo(note.study_date, today)}
            {note.source && <> · {note.source}</>}
          </span>
        </p>
        <h1 className="text-2xl font-bold break-words">{note.title}</h1>
        {note.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {note.tags.map((tag) => (
              <Link
                key={tag}
                href={`/notes?tag=${encodeURIComponent(tag)}`}
                className="flex h-12 items-center rounded-full border bg-accent/50 px-4 text-sm text-accent-foreground hover:bg-accent"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button asChild variant="outline">
            <Link href={`/notes/${note.id}?edit=1`}>
              <Pencil />
              수정
            </Link>
          </Button>
          <DeleteNoteButton noteId={note.id} cardCount={cards.length} />
        </div>
      </div>

      {note.memo && (
        <section className="rounded-xl border bg-card p-4">
          <Markdown>{note.memo}</Markdown>
        </section>
      )}

      {kind === "script" && (
        <ScriptView
          noteId={note.id}
          lines={lines.map((l) => ({ id: l.id, text: l.text, meaning: l.meaning }))}
          cardExpressions={cards.map((c) => c.expression)}
        />
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          {kind === "script" ? "외울 표현 카드" : "카드"} <span className="text-muted-foreground">{cards.length}</span>
        </h2>
        {cards.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            {kind === "script"
              ? "문장 아래 [카드로]를 누르거나 [수정]에서 표현을 추가하면 복습 일정에 들어가요."
              : "아직 카드가 없어요. [수정]에서 표현을 추가해 보세요."}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {cards.map((card) => (
              <li key={card.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <p lang="en" className="text-lg font-semibold break-words">
                    {card.expression}
                  </p>
                  <Badge variant="secondary">{CARD_TYPE_LABELS[card.type]}</Badge>
                </div>
                <p className="break-words">{card.meaning}</p>
                {card.example && (
                  <p lang="en" className="text-sm italic whitespace-pre-line text-muted-foreground break-words">
                    {card.example}
                  </p>
                )}
                {card.my_note && (
                  <p className="rounded-md bg-muted px-3 py-2 text-sm whitespace-pre-line break-words">{card.my_note}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {card.stage >= MAX_STAGE ? "졸업" : `${card.stage}단계`} · 다음 복습{" "}
                  {formatDateKo(card.next_review_date, today)} ({relativeDayKo(card.next_review_date, today)})
                  {card.review_count > 0 && <> · 복습 {card.review_count}회</>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
