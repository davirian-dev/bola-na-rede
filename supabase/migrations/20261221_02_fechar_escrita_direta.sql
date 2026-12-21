-- ==============================================================================
-- BOLA NA REDE — Fase 2 da trava ranking/PRO (21/12/2026)
-- Rodar no Supabase Dashboard > SQL Editor SOMENTE depois que:
--   1. a fase 1 (20261221_01_ranking_pro_lock.sql) rodou sem erro;
--   2. o cliente novo está no ar (bolanarede.davirian.live);
--   3. uma conta de teste logou, sincronizou e apareceu no ranking.
-- Efeito: ninguém grava no leaderboard direto pela API — só pela RPC
-- submit_leaderboard (que valida contra o save na nuvem + tetos).
-- Leitura pública do ranking continua. Save local/visitante não muda.
-- Rollback (se algo quebrar): recriar a policy e os grants comentados no fim.
-- ==============================================================================

drop policy if exists "Usuário atualiza seu próprio ranking" on public.leaderboard;

revoke insert, update, delete on public.leaderboard from anon, authenticated;

-- A RPC continua sendo o único caminho de escrita:
revoke all on function public.submit_leaderboard(text, text, text, int, int, int) from public, anon;
grant execute on function public.submit_leaderboard(text, text, text, int, int, int) to authenticated;

-- Rollback manual, se precisar:
--   grant insert, update, delete on public.leaderboard to authenticated;
--   create policy "Usuário atualiza seu próprio ranking"
--     on public.leaderboard for all using (auth.uid() = user_id);
