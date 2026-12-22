-- ==============================================================================
-- BOLA NA REDE — Trava do PRO em profiles.plan (correção P0 21/12/2026)
-- Rodar no Supabase Dashboard > SQL Editor (projeto do jogo), uma vez,
-- DEPOIS que o cliente novo estiver no ar (ele não manda mais `plan` no
-- upsert do cadastro). NÃO rodar sem o Davi colar/confirmar.
--
-- Por que a trava anterior não segurava:
--   `revoke update (plan) on public.profiles from authenticated` NÃO tem
--   efeito quando existe GRANT de UPDATE na TABELA inteira (padrão do
--   Supabase p/ authenticated): o privilégio de tabela cobre todas as
--   colunas. E a policy de UPDATE não tinha WITH CHECK, então dava p/
--   gravar a linha nova com plan='pro' (auto-promoção pela API).
--
-- Correção: revoga UPDATE/INSERT de tabela e concede só as colunas que o
-- cliente pode mexer (username, theme_pref; id no cadastro), + WITH CHECK
-- amarrando a linha ao próprio usuário. plan só muda pelo painel/SQL do
-- dono (service role), como já é a ativação manual após conferir o Pix.
-- ==============================================================================

-- 1) Grants por coluna (o coração da correção).
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username, theme_pref) on public.profiles to authenticated;
grant update (username, theme_pref) on public.profiles to authenticated;

-- 2) Policies com WITH CHECK (linha nova também tem que ser do próprio
--    usuário; no cadastro, plan nasce 'free' pelo default da coluna).
drop policy if exists "Usuário edita o próprio perfil" on public.profiles;
create policy "Usuário edita o próprio perfil" on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Usuário cria o próprio perfil" on public.profiles;
create policy "Usuário cria o próprio perfil" on public.profiles
  for insert
  with check (auth.uid() = id and plan = 'free');

-- Conferência opcional depois de rodar (esperado: só username/theme_pref
-- em INSERT/UPDATE p/ authenticated; nenhuma linha com plan):
--   select grantee, privilege_type, column_name
--   from information_schema.column_privileges
--   where table_schema = 'public' and table_name = 'profiles'
--     and grantee in ('anon', 'authenticated')
--   order by grantee, privilege_type, column_name;
--
-- Rollback manual, se precisar (reabre a auto-promoção — não recomendado):
--   grant insert, update on public.profiles to authenticated;
