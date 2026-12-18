import type { CardType, NoteKind } from "./constants";

export type NoteRow = {
  id: string;
  user_id: string;
  study_date: string;
  title: string;
  source: string | null;
  memo: string | null;
  tags: string[];
  kind: NoteKind;
  created_at: string;
  updated_at: string;
};

export type ScriptLineRow = {
  id: string;
  note_id: string;
  user_id: string;
  position: number;
  text: string;
  meaning: string | null;
  created_at: string;
};

/** 폼에서 주고받는 스크립트 한 줄 */
export type ScriptLineDraft = { text: string; meaning: string };

export type CardRow = {
  id: string;
  note_id: string;
  user_id: string;
  expression: string;
  meaning: string;
  example: string | null;
  my_note: string | null;
  type: CardType;
  stage: number;
  next_review_date: string;
  last_reviewed_at: string | null;
  review_count: number;
  lapse_count: number;
  created_at: string;
  updated_at: string;
};

/** 폼에서 주고받는 카드 (id 가 있으면 기존 카드) */
export type CardDraft = {
  id?: string;
  expression: string;
  meaning: string;
  example: string;
  my_note: string;
  type: CardType;
};
