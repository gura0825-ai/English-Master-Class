-- =============================================================
-- 스크립트 노트: 뉴스·영상 대본 같은 긴 글을 문장(줄) 단위로 저장하고 줄마다 뜻을 적는다
-- - notes.kind: 'cards'(기존 카드 노트) | 'script'(스크립트 노트)
-- - script_lines: 스크립트의 한 줄(영문 + 뜻), position 순서로 보여준다
-- Supabase SQL Editor에 붙여넣고 Run (한 번만)
-- =============================================================

alter table public.notes
  add column kind text not null default 'cards'
  check (kind in ('cards', 'script'));

create table public.script_lines (
  id         uuid primary key default gen_random_uuid(),
  note_id    uuid not null,
  user_id    uuid not null default auth.uid(),
  position   integer not null check (position >= 0),
  text       text not null check (char_length(text) between 1 and 2000),
  meaning    text check (char_length(meaning) <= 2000),
  created_at timestamptz not null default now(),
  -- 노트 삭제 시 함께 삭제, 노트 주인과 같은 user_id 만 허용 (cards 와 같은 방식)
  foreign key (note_id, user_id)
    references public.notes (id, user_id) on delete cascade
);

create index script_lines_note_position_idx on public.script_lines (note_id, position);
create index script_lines_user_idx          on public.script_lines (user_id);

-- RLS: 내 데이터만
alter table public.script_lines enable row level security;

create policy "script_lines_select_own" on public.script_lines
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "script_lines_insert_own" on public.script_lines
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "script_lines_update_own" on public.script_lines
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "script_lines_delete_own" on public.script_lines
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 테이블 권한 (20261124000000_grants.sql 과 같은 원칙)
grant select, insert, update, delete on public.script_lines to authenticated;
grant select, insert, update, delete on public.script_lines to service_role;
revoke all on public.script_lines from anon;
