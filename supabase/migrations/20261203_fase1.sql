-- Forja · Fase 1 (aplicada en el proyecto «forja», UE París)
-- Perfil de entrenamiento, entrenamientos sincronizados, estado (plan, rutinas propias, registros) y consumo de IA.
-- Cada fila pertenece a un usuario y RLS impide leer o escribir datos ajenos.

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  age smallint check (age between 14 and 100),
  height_cm numeric(5,1) check (height_cm between 100 and 250),
  weight_kg numeric(5,1) check (weight_kg between 30 and 300),
  goal text check (goal in ('hipertrofia','fuerza','grasa','mantenimiento','salud','resistencia')),
  level text check (level in ('principiante','intermedio','avanzado')),
  days smallint[] not null default '{}',
  minutes smallint check (minutes between 20 and 120),
  equipment text[] not null default '{}',
  preferences jsonb not null default '{}'::jsonb,
  priority_muscles text[] not null default '{}',
  limitations text[] not null default '{}',
  limitation_notes text check (char_length(limitation_notes) <= 300),
  share_limitations_with_ai boolean not null default false,
  ai_consent_at timestamptz,
  updated_at timestamptz not null default now()
);
create table public.workouts (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  id text not null check (char_length(id) <= 64),
  date timestamptz not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index workouts_user_date on public.workouts (user_id, date desc);
create table public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  plan jsonb,
  custom jsonb not null default '[]'::jsonb,
  custom_exercises jsonb not null default '{}'::jsonb,
  checkins jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  requests integer not null default 0,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  primary key (user_id, day)
);

alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.user_state enable row level security;
alter table public.ai_usage enable row level security;
create policy "perfil propio" on public.profiles for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "entrenos propios" on public.workouts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "estado propio" on public.user_state for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ver mi consumo" on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.profiles, public.workouts, public.user_state, public.ai_usage from anon;
revoke insert, update, delete on public.ai_usage from authenticated;

-- Consumo de IA: solo el servidor (service_role) puede sumar y consultar el total.
create or replace function public.ai_usage_add(p_user uuid, p_in integer, p_out integer)
returns integer language sql security definer set search_path = '' as $$
  insert into public.ai_usage (user_id, day, requests, tokens_in, tokens_out)
  values (p_user, current_date, 1, greatest(p_in,0), greatest(p_out,0))
  on conflict (user_id, day) do update set
    requests = public.ai_usage.requests + 1,
    tokens_in = public.ai_usage.tokens_in + excluded.tokens_in,
    tokens_out = public.ai_usage.tokens_out + excluded.tokens_out
  returning requests;
$$;
create or replace function public.ai_usage_today_total()
returns integer language sql security definer set search_path = '' as $$
  select coalesce(sum(requests), 0)::integer from public.ai_usage where day = current_date;
$$;
revoke execute on function public.ai_usage_add(uuid, integer, integer) from public, anon, authenticated;
revoke execute on function public.ai_usage_today_total() from public, anon, authenticated;
grant execute on function public.ai_usage_add(uuid, integer, integer) to service_role;
grant execute on function public.ai_usage_today_total() to service_role;
