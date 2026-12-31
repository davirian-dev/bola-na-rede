-- ==============================================================================
-- BOLA NA REDE: CARREIRA - DATABASE SCHEMA OFICIAL (SUPABASE POSTGRESQL + RLS)
-- ==============================================================================

-- 1. Perfis de Usuário
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  plan text default 'free' check (plan in ('free', 'pro')),
  theme_pref text default 'dark' check (theme_pref in ('dark', 'light')),
  created_at timestamptz default now()
);

-- 2. Saves na Nuvem (1 por conta: o cliente faz upsert onConflict user_id)
create table if not exists public.saves (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null unique,
  slot_name text not null,
  current_mode text not null check (current_mode in ('player', 'manager')),
  season_year int not null default 2026,
  generation int not null default 1,
  game_state jsonb not null,
  updated_at timestamptz default now()
);

-- 3. Ranking Online (separado por modo e baseado em troféus)
create table if not exists public.leaderboard (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  username text not null check (char_length(btrim(username)) between 1 and 60),
  mode text not null check (mode in ('player', 'manager')),
  trophies_count int not null default 0 check (trophies_count between 0 and 500),
  points int not null default 0 check (points between 0 and 5000),
  club_name text check (club_name is null or char_length(club_name) <= 60),
  season_year int not null default 2026 check (season_year between 2026 and 2400),
  updated_at timestamptz default now(),
  unique(user_id, mode)
);

-- 4. Pacotes da Comunidade (Editor de Times)
create table if not exists public.community_packs (
  id uuid default gen_random_uuid() primary key,
  author_id uuid references public.profiles(id) on delete set null,
  name text not null,
  description text,
  data jsonb not null,
  downloads int not null default 0,
  created_at timestamptz default now()
);

-- Segurança (Row Level Security)
alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.leaderboard enable row level security;
alter table public.community_packs enable row level security;

-- Políticas de Acesso
create policy "Usuário lê apenas próprio perfil" on public.profiles for select using (auth.uid() = id);
create policy "Usuário edita o próprio perfil" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "Usuário cria o próprio perfil" on public.profiles for insert with check (auth.uid() = id and plan = 'free');
-- plan fora do alcance do cliente: grant por COLUNA (revoke de coluna não
-- vence grant de tabela). Ver migrations/20261221_03_profiles_plan_lock.sql.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username, theme_pref) on public.profiles to authenticated;
grant update (username, theme_pref) on public.profiles to authenticated;

create policy "Usuário acessa apenas seus saves" on public.saves for all using (auth.uid() = user_id);

create policy "Ranking público para leitura" on public.leaderboard for select using (true);
-- Escrita no ranking SÓ pela RPC submit_leaderboard (migração 20261221_01/02):
-- valida login + save na nuvem coerente + teto de pontos por troféus.
-- Sem policy de insert/update/delete e sem grant de escrita pro cliente.
revoke insert, update, delete on public.leaderboard from anon, authenticated;

create policy "Pacotes da comunidade públicos" on public.community_packs for select using (true);
create policy "Usuários logados criam pacotes" on public.community_packs for insert with check (auth.uid() = author_id and pg_column_size(data) <= 524288);

-- RPC do ranking: ver supabase/migrations/20261221_01_ranking_pro_lock.sql
-- (num banco novo, rode a fase 1 depois deste schema; a fase 2 já está
-- refletida acima). PRO logado = profiles.plan, sem UPDATE pro cliente;
-- ativação manual é o dono gravar plan='pro' no painel do Supabase.
