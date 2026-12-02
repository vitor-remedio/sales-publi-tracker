-- Notes workspace: private user-owned notes with optional brand association.

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  title text not null default '',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notes_user_updated_idx
  on public.notes(user_id, updated_at desc);

create index if not exists notes_user_brand_idx
  on public.notes(user_id, brand_id);

create trigger set_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

alter table public.notes enable row level security;

grant select, insert, update, delete on public.notes to authenticated;

create policy "Users manage their own notes"
on public.notes for all
to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and (
    brand_id is null
    or exists (
      select 1 from public.brands b
      where b.id = notes.brand_id
        and b.user_id = (select auth.uid())
    )
  )
);
