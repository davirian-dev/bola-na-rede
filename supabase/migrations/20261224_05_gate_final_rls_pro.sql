-- ==============================================================================
-- BOLA NA REDE — Gate final RLS/PRO (24/12/2026, matriz de testes)
-- Rodar no Supabase Dashboard > SQL Editor, UMA vez, DEPOIS de
-- 20261221_01 → 02 → 03 → 04 (nessa ordem). Idempotente: rodar de novo
-- não quebra nem apaga save. NÃO rodar sem o Davi colar/confirmar —
-- este arquivo é o passo exato do gate, não uma promessa de que rodou.
--
-- O que faz:
--   1. Reaplica as travas (profiles.plan/pro_expires_at fora do cliente,
--      leaderboard sem escrita direta, saves só do dono, RLS ligado).
--   2. Corrige a RPC submit_leaderboard pra ler o save MAIS RECENTE
--      (com 3 slots, a versão da 01 pegava uma linha qualquer).
--   3. VERIFICA tudo no fim e levanta exceção se algo estiver aberto —
--      se este arquivo terminar sem erro, a trava está provada no banco.
-- Roteiro + conferência visual: docs/gate-sql-davi.md
-- ==============================================================================

-- 1) RLS ligado nas 4 tabelas.
alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.leaderboard enable row level security;
alter table public.community_packs enable row level security;

-- 2) profiles: plan/pro_expires_at só pelo dono (painel/SQL/service role).
--    Grant por coluna: revoke de coluna não vence grant de tabela.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username, theme_pref) on public.profiles to authenticated;
grant update (username, theme_pref) on public.profiles to authenticated;

drop policy if exists "Perfis públicos para leitura" on public.profiles;
create policy "Perfis públicos para leitura" on public.profiles
  for select using (true);
drop policy if exists "Usuário edita o próprio perfil" on public.profiles;
create policy "Usuário edita o próprio perfil" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "Usuário cria o próprio perfil" on public.profiles;
create policy "Usuário cria o próprio perfil" on public.profiles
  for insert with check (auth.uid() = id and plan = 'free');

-- 3) saves: só o dono lê/escreve (USING + WITH CHECK explícitos).
drop policy if exists "Usuário acessa apenas seus saves" on public.saves;
create policy "Usuário acessa apenas seus saves" on public.saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4) leaderboard: leitura pública, escrita SÓ pela RPC. Remove qualquer
--    policy de escrita que exista (nome conhecido ou não) e os grants.
do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'leaderboard' and cmd <> 'SELECT'
  loop
    execute format('drop policy if exists %I on public.leaderboard', p.policyname);
  end loop;
end $$;
revoke insert, update, delete on public.leaderboard from anon, authenticated;

-- 5) RPC do ranking: mesma validação da 01, lendo o save mais recente
--    entre os slots (pendência anotada no fim da migração 04).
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

  select * into v_save
    from public.saves
   where user_id = v_uid
   order by updated_at desc nulls last
   limit 1;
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

-- 6) VERIFICAÇÃO DO GATE: se qualquer trava estiver aberta, para com erro
--    nomeando o problema (nada de "rodou, deve estar ok").
do $$
declare
  v_problemas text := '';
  v_n int;
begin
  -- RLS ligado nas 4 tabelas
  select count(*) into v_n
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relname in ('profiles', 'saves', 'leaderboard', 'community_packs')
     and c.relrowsecurity;
  if v_n <> 4 then
    v_problemas := v_problemas || format(' RLS desligado em alguma tabela (%s/4 ligadas);', v_n);
  end if;

  -- Cliente não escreve plan/pro_expires_at
  select count(*) into v_n
    from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'profiles'
     and grantee in ('anon', 'authenticated')
     and privilege_type in ('INSERT', 'UPDATE')
     and column_name in ('plan', 'pro_expires_at');
  if v_n > 0 then
    v_problemas := v_problemas || ' cliente ainda escreve profiles.plan/pro_expires_at;';
  end if;

  -- Colunas da migração 04 existem (senão ela não rodou)
  select count(*) into v_n
    from information_schema.columns
   where table_schema = 'public'
     and ((table_name = 'profiles' and column_name = 'pro_expires_at')
       or (table_name = 'saves' and column_name = 'slot_number'));
  if v_n <> 2 then
    v_problemas := v_problemas || ' migração 04 não rodou (pro_expires_at/slot_number);';
  end if;

  -- Unique por slot existe, unique antiga de 1 save/conta não
  if not exists (select 1 from pg_indexes
                  where schemaname = 'public' and tablename = 'saves'
                    and indexname = 'saves_user_slot_key') then
    v_problemas := v_problemas || ' falta unique saves_user_slot_key (migração 04);';
  end if;
  if exists (select 1 from pg_indexes
              where schemaname = 'public' and tablename = 'saves'
                and indexname = 'saves_user_id_key') then
    v_problemas := v_problemas || ' unique antiga saves_user_id_key ainda existe (migração 04);';
  end if;

  -- Leaderboard sem escrita direta (grant nem policy)
  select count(*) into v_n
    from information_schema.table_privileges
   where table_schema = 'public' and table_name = 'leaderboard'
     and grantee in ('anon', 'authenticated')
     and privilege_type in ('INSERT', 'UPDATE', 'DELETE');
  if v_n > 0 then
    v_problemas := v_problemas || ' leaderboard aceita escrita direta (grant);';
  end if;
  select count(*) into v_n
    from pg_policies
   where schemaname = 'public' and tablename = 'leaderboard' and cmd <> 'SELECT';
  if v_n > 0 then
    v_problemas := v_problemas || ' leaderboard tem policy de escrita;';
  end if;

  -- RPC existe e anon não executa
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'public' and p.proname = 'submit_leaderboard') then
    v_problemas := v_problemas || ' RPC submit_leaderboard não existe (migração 01);';
  elsif has_function_privilege('anon',
          'public.submit_leaderboard(text,text,text,int,int,int)', 'execute') then
    v_problemas := v_problemas || ' anon executa submit_leaderboard;';
  end if;

  if v_problemas <> '' then
    raise exception 'GATE NÃO FECHOU:%', v_problemas;
  end if;

  raise notice 'GATE OK: RLS ligado, plan travado, ranking só pela RPC, slots prontos.';
end $$;
