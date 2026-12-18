"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { todayInSeoul } from "@/lib/dates";
import { LIMITS } from "@/lib/notes/constants";
import { validateNoteInput, type ValidCard, type ValidScriptLine } from "@/lib/notes/validation";
import { newCardSchedule } from "@/lib/srs";
import { describeDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type NoteFormState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors: Record<string, string> };

const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";

function readForm(formData: FormData) {
  return validateNoteInput({
    kind: formData.get("kind"),
    study_date: formData.get("study_date"),
    title: formData.get("title"),
    source: formData.get("source"),
    memo: formData.get("memo"),
    tags: formData.get("tags"),
    cardsJson: formData.get("cards"),
    linesJson: formData.get("lines"),
  });
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/** 새 카드 행. created_at 을 1ms 씩 늘려 입력한 순서대로 보이게 한다 */
function newCardRows(cards: ValidCard[], noteId: string, userId: string) {
  const schedule = newCardSchedule(todayInSeoul());
  const base = Date.now();
  return cards.map((card, i) => ({
    note_id: noteId,
    user_id: userId,
    expression: card.expression,
    meaning: card.meaning,
    example: card.example,
    my_note: card.my_note,
    type: card.type,
    stage: schedule.stage,
    next_review_date: schedule.next_review_date,
    created_at: new Date(base + i).toISOString(),
  }));
}

function scriptLineRows(lines: ValidScriptLine[], noteId: string, userId: string) {
  return lines.map((line, position) => ({
    note_id: noteId,
    user_id: userId,
    position,
    text: line.text,
    meaning: line.meaning,
  }));
}

export async function createNote(_prev: NoteFormState, formData: FormData): Promise<NoteFormState> {
  const input = readForm(formData);
  if (!input.ok) return { status: "error", message: input.message, fieldErrors: input.fieldErrors };

  const { supabase, user } = await requireUser();

  const { data: note, error: noteError } = await supabase
    .from("notes")
    // kind 는 스크립트일 때만 보낸다 (카드 노트는 DB 기본값 — 스크립트 SQL 실행 전에도 저장되게)
    .insert({ ...input.note, ...(input.kind === "script" ? { kind: "script" } : {}), user_id: user.id })
    .select("id")
    .single();
  if (noteError || !note) {
    console.error("[createNote] note insert:", describeDbError(noteError));
    return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
  }

  if (input.lines.length > 0) {
    const { error: linesError } = await supabase
      .from("script_lines")
      .insert(scriptLineRows(input.lines, note.id, user.id));
    if (linesError) {
      console.error("[createNote] script_lines insert:", describeDbError(linesError));
      await supabase.from("notes").delete().eq("id", note.id);
      return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
    }
  }

  if (input.cards.length > 0) {
    const { error: cardsError } = await supabase
      .from("cards")
      .insert(newCardRows(input.cards, note.id, user.id));
    if (cardsError) {
      console.error("[createNote] cards insert:", describeDbError(cardsError));
      // 카드 저장이 실패하면 반쪽 노트가 남지 않게 지운다 (스크립트 줄도 cascade 로 함께)
      await supabase.from("notes").delete().eq("id", note.id);
      return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
    }
  }

  revalidatePath("/notes");
  revalidatePath("/");
  redirect(`/notes/${note.id}`);
}

export async function updateNote(
  noteId: string,
  _prev: NoteFormState,
  formData: FormData
): Promise<NoteFormState> {
  if (!z.uuid().safeParse(noteId).success) {
    return { status: "error", message: "노트를 찾을 수 없어요.", fieldErrors: {} };
  }
  const input = readForm(formData);
  if (!input.ok) return { status: "error", message: input.message, fieldErrors: input.fieldErrors };

  const { supabase, user } = await requireUser();

  // 노트 유형(카드/스크립트)은 만든 뒤 바꾸지 않는다. RLS 때문에 남의 노트는 0행 → 찾을 수 없음
  const { data: current, error: currentError } = await supabase
    .from("notes")
    .select("*") // 스크립트 SQL 실행 전에는 kind 컬럼이 없으므로 "*"
    .eq("id", noteId)
    .maybeSingle();
  if (currentError) {
    console.error("[updateNote] note select:", describeDbError(currentError));
    return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
  }
  if (!current) return { status: "error", message: "노트를 찾을 수 없어요.", fieldErrors: {} };
  const currentKind = current.kind === "script" ? "script" : "cards";
  if (currentKind !== input.kind) {
    return { status: "error", message: "노트 유형은 바꿀 수 없어요. 새로고침해 주세요.", fieldErrors: {} };
  }

  const { data: updated, error: noteError } = await supabase
    .from("notes")
    .update(input.note)
    .eq("id", noteId)
    .select("id");
  if (noteError) {
    console.error("[updateNote] note update:", describeDbError(noteError));
    return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
  }
  if (!updated?.length) {
    return { status: "error", message: "노트를 찾을 수 없어요.", fieldErrors: {} };
  }

  // 스크립트는 통째로 바꾼다: 새 줄을 먼저 넣고 성공하면 예전 줄을 지운다 (중간에 실패해도 내용이 사라지지 않게)
  if (input.kind === "script") {
    const { data: oldLines, error: oldLinesError } = await supabase
      .from("script_lines")
      .select("id")
      .eq("note_id", noteId);
    if (oldLinesError) {
      console.error("[updateNote] script_lines select:", describeDbError(oldLinesError));
      return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
    }
    const { error: insertError } = await supabase
      .from("script_lines")
      .insert(scriptLineRows(input.lines, noteId, user.id));
    if (insertError) {
      console.error("[updateNote] script_lines insert:", describeDbError(insertError));
      return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
    }
    const oldIds = (oldLines ?? []).map((l) => l.id as string);
    if (oldIds.length > 0) {
      const { error: deleteError } = await supabase
        .from("script_lines")
        .delete()
        .eq("note_id", noteId)
        .in("id", oldIds);
      if (deleteError) {
        console.error("[updateNote] script_lines delete:", describeDbError(deleteError));
        return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
      }
    }
  }

  const { data: existing, error: existingError } = await supabase
    .from("cards")
    .select("id")
    .eq("note_id", noteId);
  if (existingError) {
    console.error("[updateNote] cards select:", describeDbError(existingError));
    return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
  }

  const existingIds = new Set((existing ?? []).map((c) => c.id as string));
  const keptCards = input.cards.filter((c) => c.id && existingIds.has(c.id));
  const newCards = input.cards.filter((c) => !c.id || !existingIds.has(c.id));
  const keptIds = new Set(keptCards.map((c) => c.id));
  const removedIds = [...existingIds].filter((id) => !keptIds.has(id));

  // 화면에서 지운 카드 삭제 (복습 이력도 cascade 로 삭제)
  if (removedIds.length > 0) {
    const { error } = await supabase.from("cards").delete().eq("note_id", noteId).in("id", removedIds);
    if (error) {
      console.error("[updateNote] cards delete:", describeDbError(error));
      return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
    }
  }

  // 남은 카드는 내용만 고친다 (stage·다음 복습일은 그대로)
  const updateResults = await Promise.all(
    keptCards.map((card) =>
      supabase
        .from("cards")
        .update({
          expression: card.expression,
          meaning: card.meaning,
          example: card.example,
          my_note: card.my_note,
          type: card.type,
        })
        .eq("id", card.id!)
        .eq("note_id", noteId)
    )
  );
  const updateError = updateResults.find((r) => r.error)?.error;
  if (updateError) {
    console.error("[updateNote] cards update:", describeDbError(updateError));
    return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
  }

  if (newCards.length > 0) {
    const { error } = await supabase.from("cards").insert(newCardRows(newCards, noteId, user.id));
    if (error) {
      console.error("[updateNote] cards insert:", describeDbError(error));
      return { status: "error", message: SAVE_FAILED, fieldErrors: {} };
    }
  }

  revalidatePath("/notes");
  revalidatePath(`/notes/${noteId}`);
  revalidatePath("/");
  redirect(`/notes/${noteId}`);
}

export async function deleteNote(noteId: string): Promise<void> {
  if (!z.uuid().safeParse(noteId).success) redirect("/notes");
  const { supabase } = await requireUser();

  // 카드·복습 이력은 on delete cascade 로 함께 삭제
  const { error } = await supabase.from("notes").delete().eq("id", noteId);
  if (error) {
    console.error("[deleteNote]", describeDbError(error));
    throw new Error("노트를 삭제하지 못했어요.");
  }

  revalidatePath("/notes");
  revalidatePath("/");
  redirect("/notes");
}

export type LineToCardResult =
  | { ok: true; status: "created" | "exists" }
  | { ok: false; message: string };

/** 스크립트의 한 줄을 '문장' 카드로 만들어 SRS 복습에 넣는다 (같은 노트에 같은 문장 카드가 있으면 그대로) */
export async function addScriptLineAsCard(noteId: string, lineId: string): Promise<LineToCardResult> {
  if (!z.uuid().safeParse(noteId).success || !z.uuid().safeParse(lineId).success) {
    return { ok: false, message: "잘못된 요청이에요." };
  }
  const { supabase, user } = await requireUser();

  const { data: line, error: lineError } = await supabase
    .from("script_lines")
    .select("text, meaning")
    .eq("id", lineId)
    .eq("note_id", noteId)
    .maybeSingle();
  if (lineError) {
    console.error("[addScriptLineAsCard] line select:", describeDbError(lineError));
    return { ok: false, message: SAVE_FAILED };
  }
  if (!line) return { ok: false, message: "문장을 찾을 수 없어요." };
  if (!line.meaning?.trim()) return { ok: false, message: "뜻을 먼저 적어야 카드로 만들 수 있어요." };
  if (line.text.length > LIMITS.expression) {
    return { ok: false, message: `${LIMITS.expression}자가 넘는 문장은 카드로 만들 수 없어요.` };
  }
  const meaning = line.meaning.trim().slice(0, LIMITS.meaning);

  const { data: existing } = await supabase
    .from("cards")
    .select("id")
    .eq("note_id", noteId)
    .eq("expression", line.text)
    .limit(1);
  if (existing?.length) return { ok: true, status: "exists" };

  const [row] = newCardRows(
    [{ expression: line.text, meaning, example: null, my_note: null, type: "sentence" }],
    noteId,
    user.id
  );
  const { error } = await supabase.from("cards").insert(row);
  if (error) {
    console.error("[addScriptLineAsCard] card insert:", describeDbError(error));
    return { ok: false, message: SAVE_FAILED };
  }

  revalidatePath(`/notes/${noteId}`);
  revalidatePath("/");
  return { ok: true, status: "created" };
}
