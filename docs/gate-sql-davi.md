# Gate SQL do Bola — passo exato pro Davi (24/12/2026)

Estado honesto: as migrações existem no repo, mas **ninguém provou que
rodaram no Supabase de produção** (matriz 24/12). Enquanto este gate não
fechar, PRO logado e ranking são promessa de arquivo. Não anunciar venda
PRO como "libera sozinho" antes disso — ativação segue manual.

## Ordem (Supabase Dashboard → SQL Editor, projeto do jogo)

Colar e rodar **um arquivo por vez, nesta ordem**, parando se der erro:

1. `supabase/migrations/20261221_01_ranking_pro_lock.sql`
2. `supabase/migrations/20261221_02_fechar_escrita_direta.sql`
3. `supabase/migrations/20261221_03_profiles_plan_lock.sql`
4. `supabase/migrations/20261221_04_pro_expiracao_slots.sql`
5. `supabase/migrations/20261224_05_gate_final_rls_pro.sql`
6. `supabase/migrations/20261231_06_audit_rls_and_leaderboard.sql`

Se algum já rodou antes, rodar de novo não quebra (idempotentes; a 01
apara ranking absurdo e duplicata de save, como diz o cabeçalho dela).
A 05 termina com `GATE OK` nos notices — ou levanta `GATE NÃO FECHOU:`
nomeando o que falta. **Print dessa tela é a prova do gate.**

## Conferência rápida (colar depois, esperado ao lado)

```sql
-- 1) Cliente não escreve plan: esperado ZERO linhas
select grantee, privilege_type, column_name
from information_schema.column_privileges
where table_schema = 'public' and table_name = 'profiles'
  and grantee in ('anon', 'authenticated')
  and privilege_type in ('INSERT', 'UPDATE')
  and column_name in ('plan', 'pro_expires_at');

-- 2) RLS ligado: esperado 4 linhas, todas true
select relname, relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and relname in ('profiles', 'saves', 'leaderboard', 'community_packs');

-- 3) Leaderboard sem escrita direta: esperado ZERO linhas
select grantee, privilege_type
from information_schema.table_privileges
where table_schema = 'public' and table_name = 'leaderboard'
  and grantee in ('anon', 'authenticated')
  and privilege_type in ('INSERT', 'UPDATE', 'DELETE');
```

## Depois do GATE OK (teste com conta de verdade, 2 contas)

1. Conta A (free): logar, jogar, sincronizar, aparecer no ranking.
2. Conta A tentando se promover pela API deve falhar (sem grant em plan).
3. Dono ativa PRO manual (SQL da migração 04: mensal ou vitalício),
   conta A reloga/sincroniza e o PRO aparece; vencido rebaixa pra free.
4. Conta B não lê save da conta A.

Só depois disso o gate SQL sai da lista — junto do dedo na Arena,
Pix real e Safari/celular fraco, que são os outros itens do gate dele.
