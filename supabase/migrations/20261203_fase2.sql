-- Forja · Fase 2: conversaciones del AI Coach, memoria controlada, caché de resultados y decisiones.
create table public.coach_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index coach_conversations_user on public.coach_conversations (user_id, updated_at desc);
create table public.coach_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.coach_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'model')),
  content text not null check (char_length(content) <= 8000),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index coach_messages_conv on public.coach_messages (conversation_id, id);
create index coach_messages_user on public.coach_messages (user_id);
create table public.coach_memory (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  fact text not null check (char_length(fact) <= 200),
  created_at timestamptz not null default now()
);
create index coach_memory_user on public.coach_memory (user_id, created_at);
create table public.ai_cache (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('recommendations', 'weekly_report')),
  fingerprint text not null,
  value jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, fingerprint)
);
alter table public.user_state add column coach jsonb not null default '{}'::jsonb;
alter table public.coach_conversations enable row level security;
alter table public.coach_messages enable row level security;
alter table public.coach_memory enable row level security;
alter table public.ai_cache enable row level security;
create policy "ver mis conversaciones" on public.coach_conversations for select to authenticated using ((select auth.uid()) = user_id);
create policy "borrar mis conversaciones" on public.coach_conversations for delete to authenticated using ((select auth.uid()) = user_id);
create policy "ver mis mensajes" on public.coach_messages for select to authenticated using ((select auth.uid()) = user_id);
create policy "ver mi memoria" on public.coach_memory for select to authenticated using ((select auth.uid()) = user_id);
create policy "borrar mi memoria" on public.coach_memory for delete to authenticated using ((select auth.uid()) = user_id);
create policy "ver mi caché" on public.ai_cache for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.coach_conversations, public.coach_messages, public.coach_memory, public.ai_cache from anon;
revoke insert, update on public.coach_conversations, public.coach_messages, public.coach_memory, public.ai_cache from authenticated;
revoke delete on public.coach_messages, public.ai_cache from authenticated;
