-- ==============================================================================
-- BOLA NA REDE — Fase 1 da trava ranking/PRO (21/12/2026)
-- Rodar no Supabase Dashboard > SQL Editor (projeto do jogo), uma vez.
-- Custo: R$ 0 (plano atual). Não apaga save de ninguém: só apara valores
-- absurdos já gravados no ranking e duplicatas de save na nuvem (fica o
-- mais recente de cada conta). Passo a passo em docs/ranking-pro-servidor.md.
--
-- O que esta fase faz:
--   1. saves: unique(user_id) — sem isso o upsert do cliente
--      (onConflict: 'user_id') falha e a nuvem nunca grava.
--   2. leaderboard: CHECKs de teto (pontos/troféus/ano/nomes).
--   3. RPC submit_leaderboard: única escrita "de verdade" do ranking —
--      exige login, exige save na nuvem coerente (modo, troféus, ano) e
--      pontos dentro do teto que os troféus do save justificam.
-- A escrita direta antiga continua aberta nesta fase (cliente velho em
-- cache não quebra, mas já fica limitada pelos CHECKs). Fechar de vez é a
-- fase 2 (20261221_02_fechar_escrita_direta.sql), depois de testar.
-- ==============================================================================

-- 1) Apara ranking já gravado fora dos tetos (senão o CHECK falha).
update public.leaderboard set
  points = least(greatest(points, 0), 5000),
  trophies_count = least(greatest(trophies_count, 0), 500),
  season_year = least(greatest(season_year, 2026), 2400),
  username = left(coalesce(nullif(btrim(username), ''), 'Jogador'), 60),
  club_name = left(coalesce(club_name, ''), 60);

-- 2) Saves duplicados da mesma conta: fica o mais recente.
delete from public.saves s
using public.saves newer
where s.user_id = newer.user_id
  and (s.updated_at < newer.updated_at
       or (s.updated_at = newer.updated_at and s.id < newer.id));

create unique index if not exists saves_user_id_key
  on public.saves (user_id);

-- 3) CHECKs do ranking (idempotente).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'leaderboard_points_range') then
    alter table public.leaderboard
      add constraint leaderboard_points_range check (points between 0 and 5000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'leaderboard_trophies_range') then
    alter table public.leaderboard
      add constraint leaderboard_trophies_range check (trophies_count between 0 and 500);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'leaderboard_season_range') then
    alter table public.leaderboard
      add constraint leaderboard_season_range check (season_year between 2026 and 2400);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'leaderboard_username_len') then
    alter table public.leaderboard
      add constraint leaderboard_username_len check (char_length(btrim(username)) between 1 and 60);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'leaderboard_club_len') then
    alter table public.leaderboard
      add constraint leaderboard_club_len check (club_name is null or char_length(club_name) <= 60);
  end if;
end $$;

-- 4) RPC do ranking. SECURITY DEFINER: grava ignorando RLS, mas só depois
-- de validar tudo contra o save na nuvem da própria conta logada.
-- Limite honesto: o save na nuvem é escrito pelo cliente, então isto prova
-- coerência + teto, não que a carreira foi jogada sem edição. Ranking é
-- placar da comunidade; PRO logado é profiles.plan (sem UPDATE pro cliente).
create or replace function public.submit_leaderboard(
  p_mode text,
  p_username text,
  p_club_name text,
  p_points int,
  p_trophies int,
  p_season_year int
)
returns table (points int, trophies_count int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_save public.saves%rowtype;
  v_save_trophies int;
  v_ceiling int;
begin
  if v_uid is null then
    raise exception 'nao_autenticado';
  end if;
  if p_mode not in ('player', 'manager') then
    raise exception 'modo_invalido';
  end if;

  select * into v_save from public.saves where user_id = v_uid;
  if not found then
    raise exception 'sem_save_nuvem';
  end if;
  if v_save.current_mode <> p_mode then
    raise exception 'save_de_outro_modo';
  end if;

  v_save_trophies := case
    when jsonb_typeof(v_save.game_state -> 'trophies') = 'array'
      then jsonb_array_length(v_save.game_state -> 'trophies')
    else 0
  end;

  if p_trophies <> least(v_save_trophies, 500) then
    raise exception 'trofeus_incoerentes_com_save';
  end if;

  -- Maior prêmio por troféu no jogo é 40 (Copa do Mundo); individual +
  -- patrimônio somam no máximo ~110. +200 cobre carreira legítima.
  v_ceiling := least(5000, least(v_save_trophies, 500) * 40 + 200);
  if p_points < 0 or p_points > v_ceiling then
    raise exception 'pontos_acima_do_teto_do_save';
  end if;

  if p_season_year < 2026 or p_season_year > v_save.season_year + 1 then
    raise exception 'ano_incoerente_com_save';
  end if;

  insert into public.leaderboard as lb
    (user_id, username, mode, trophies_count, points, club_name, season_year, updated_at)
  values (
    v_uid,
    left(coalesce(nullif(btrim(p_username), ''), 'Jogador'), 60),
    p_mode,
    p_trophies,
    p_points,
    left(coalesce(p_club_name, ''), 60),
    p_season_year,
    now()
  )
  on conflict (user_id, mode) do update set
    username = excluded.username,
    trophies_count = excluded.trophies_count,
    points = excluded.points,
    club_name = excluded.club_name,
    season_year = excluded.season_year,
    updated_at = excluded.updated_at;

  return query select p_points, p_trophies;
end;
$$;

revoke all on function public.submit_leaderboard(text, text, text, int, int, int) from public, anon;
grant execute on function public.submit_leaderboard(text, text, text, int, int, int) to authenticated;

-- 5) PRO: garante que cliente nenhum se promove. (Já estava no schema;
-- repetido aqui porque o banco real pode divergir do schema.sql.)
revoke update (plan) on public.profiles from authenticated, anon;
