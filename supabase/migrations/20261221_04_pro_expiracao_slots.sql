-- ==============================================================================
-- BOLA NA REDE — PRO mensal com vencimento + saves em 3 slots (21/12/2026)
-- Rodar no Supabase Dashboard > SQL Editor (projeto do jogo), uma vez,
-- DEPOIS que o cliente novo estiver no ar (ele lê pro_expires_at com
-- fallback se a coluna não existir, e grava save por slot). NÃO rodar sem
-- o Davi colar/confirmar. Idempotente: rodar de novo não quebra nem apaga
-- save de ninguém (só some duplicata exata do mesmo slot, fica a mais
-- recente — mesmo critério da fase 1, 20261221_01).
--
-- O que esta migração faz:
--   1. profiles.pro_expires_at: vencimento do PRO mensal.
--      null = vitalício (ou free); data no passado = mensal vencido e o
--      cliente rebaixa pra free ao sincronizar (resolvePlanTier).
--   2. saves.slot_number (1..3) + unique(user_id, slot_number): 3
--      carreiras na nuvem por conta, uma por slot. A unique antiga só de
--      user_id (1 save por conta) sai, senão o slot 2/3 nunca grava.
--
-- Ativação manual (dono, painel/SQL — cliente não tem grant nestas
-- colunas, ver 20261221_03):
--   Mensal (30 dias):
--     update public.profiles
--        set plan = 'pro', pro_expires_at = now() + interval '30 days'
--      where id = '<uuid da conta>';
--   Renovar mensal sem perder dias restantes:
--     update public.profiles
--        set plan = 'pro',
--            pro_expires_at = greatest(coalesce(pro_expires_at, now()), now())
--                             + interval '30 days'
--      where id = '<uuid da conta>';
--   Vitalício (sem vencimento):
--     update public.profiles
--        set plan = 'pro', pro_expires_at = null
--      where id = '<uuid da conta>';
-- ==============================================================================

-- 1) Vencimento do PRO mensal. Sem default: null é o estado normal
-- (free ou vitalício); quem ativa mensal grava a data junto do plan.
alter table public.profiles
  add column if not exists pro_expires_at timestamptz;

comment on column public.profiles.pro_expires_at is
  'Vencimento do PRO mensal. null = vitalício (plan=pro) ou free. '
  'Ativação mensal: plan=pro + pro_expires_at = now() + 30 dias. '
  'Vitalício: plan=pro + pro_expires_at = null.';

-- pro_expires_at fora do alcance do cliente, igual ao plan: reaplica os
-- grants por coluna da 20261221_03 (revoke de coluna sozinho não vence
-- grant de tabela). Idempotente e cobre o caso de a 03 não ter rodado.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username, theme_pref) on public.profiles to authenticated;
grant update (username, theme_pref) on public.profiles to authenticated;

-- 2) Slot do save na nuvem (1..3, espelha os 3 slots do aparelho).
alter table public.saves
  add column if not exists slot_number int default 1;

-- Save antigo (antes da coluna) nasce no slot 1; valor fora da faixa é
-- aparado pra dentro dela antes do CHECK (senão a migração falha).
update public.saves
   set slot_number = least(greatest(coalesce(slot_number, 1), 1), 3)
 where slot_number is null or slot_number not between 1 and 3;

alter table public.saves
  alter column slot_number set default 1,
  alter column slot_number set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'saves_slot_number_range') then
    alter table public.saves
      add constraint saves_slot_number_range check (slot_number between 1 and 3);
  end if;
end $$;

-- Duplicata exata do mesmo slot (só existe se a coluna já existia sem a
-- unique): fica o save mais recente de cada (conta, slot).
delete from public.saves s
using public.saves newer
where s.user_id = newer.user_id
  and s.slot_number = newer.slot_number
  and (coalesce(s.updated_at, '-infinity'::timestamptz)
         < coalesce(newer.updated_at, '-infinity'::timestamptz)
       or (coalesce(s.updated_at, '-infinity'::timestamptz)
             = coalesce(newer.updated_at, '-infinity'::timestamptz)
           and s.id < newer.id));

-- 3 carreiras por conta: uma por slot. Cliente novo faz upsert
-- onConflict 'user_id,slot_number'.
create unique index if not exists saves_user_slot_key
  on public.saves (user_id, slot_number);

-- A unique antiga de 1 save por conta (constraint do schema.sql ou índice
-- da fase 1, mesmo nome) precisa sair: com ela, slot 2/3 viola a unique
-- de user_id sozinho. Rodar só com o cliente novo no ar — cliente velho
-- em cache faz upsert onConflict 'user_id' e passa a falhar na nuvem
-- (save local segue intacto).
alter table public.saves drop constraint if exists saves_user_id_key;
drop index if exists public.saves_user_id_key;

comment on column public.saves.slot_number is
  'Slot da carreira na nuvem (1..3), um save por (user_id, slot_number).';

-- Conferência opcional depois de rodar:
--   select column_name, data_type from information_schema.columns
--    where table_schema = 'public'
--      and ((table_name = 'profiles' and column_name = 'pro_expires_at')
--        or (table_name = 'saves' and column_name = 'slot_number'));
--   select indexname from pg_indexes
--    where schemaname = 'public' and tablename = 'saves';
-- Esperado: as duas colunas, saves_user_slot_key presente e
-- saves_user_id_key ausente.
--
-- Pendência conhecida (fora desta migração): a RPC submit_leaderboard
-- (20261221_01) lê `select * from saves where user_id = ...` sem slot;
-- com 3 saves ela pega uma linha qualquer. Ajustar pra save mais recente
-- (order by updated_at desc limit 1) antes de liberar slot na nuvem.
--
-- Rollback manual, se precisar (volta a 1 save por conta; saves de
-- slot 2/3 teriam que sair antes, senão a unique antiga não volta):
--   drop index if exists public.saves_user_slot_key;
--   create unique index saves_user_id_key on public.saves (user_id);
--   alter table public.saves drop column if exists slot_number;
--   alter table public.profiles drop column if exists pro_expires_at;
