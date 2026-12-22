# Ranking/PRO com trava de servidor — custo, risco e passo do Davi

Estado em 21/12/2026. Cliente novo já publicado; falta só colar SQL no
painel do Supabase (não há conector nem chave de servidor aqui — e não
precisa criar nenhuma). Custo: **R$ 0** no plano atual do Supabase.

## O que já está no código (publicado)

- **PRO logado = `profiles.plan`.** Ao logar/cadastrar/sincronizar/carregar
  da nuvem, o jogo lê o plano do servidor e aplica. Sem perfil ou sem rede,
  mantém o plano local — save e visitante não quebram.
  - Antes, ninguém conseguia virar PRO pela interface e o jogo nem lia
    `profiles.plan`: ativação manual não chegava no comprador. Agora chega.
  - Visitante continua local: quem edita o próprio navegador forja o PRO
    **no próprio aparelho**. Isso não vaza pra ninguém; ao logar numa conta
    free, o servidor rebaixa.
- **Ranking com uma fórmula só** (`calculateCareerScore`) nos dois caminhos
  de sincronização — antes cada um gravava uma escala diferente na mesma
  linha. Tetos no cliente: 5.000 pts / 500 troféus (Lenda Imortal = 150).
- **RPC-first:** o cliente chama `submit_leaderboard`; se a função ainda não
  existe no banco, cai pro upsert direto com os mesmos tetos. Rejeição de
  validação da RPC não cai pro caminho direto.
- Visitante não entra mais no ranking da nuvem com id falso (`anon-...`
  nunca gravava, era erro silencioso): mensagem honesta de conta logada.

## Passo do Davi (5 min, no painel)

1. Supabase Dashboard → projeto do jogo → **SQL Editor** → colar
   `supabase/migrations/20261221_01_ranking_pro_lock.sql` → **Run**.
   - Cria `unique(user_id)` em `saves` (sem isso o save na nuvem do cliente
     falha — conferir se já não existe), CHECKs de teto no ranking, a RPC
     `submit_leaderboard` e reafirma `revoke update (plan)`.
   - Não apaga save: só apara ponto absurdo já gravado e duplicata de save
     na nuvem da mesma conta (fica o mais recente).
2. Testar com uma conta: entrar no jogo logado, jogar/sincronizar, abrir
   `/online` e conferir que aparece no ranking. Ativar PRO de teste:
   **Table Editor → profiles → plan = `pro`** na conta de teste → sair e
   entrar de novo no jogo → selo PRO tem que aparecer. Depois voltar pra
   `free` se era só teste.
3. Só depois do teste: colar `supabase/migrations/20261221_02_fechar_escrita_direta.sql`
   → **Run**. A partir daí ninguém grava no ranking direto pela API, só
   pela RPC. Rollback está comentado no fim do arquivo.
4. Colar `supabase/migrations/20261221_03_profiles_plan_lock.sql` → **Run**
   (correção P0 21/12: o `revoke update (plan)` da fase 1 não segurava —
   grant de tabela vence revoke de coluna e a policy não tinha WITH CHECK,
   então conta logada conseguia se promover a PRO pela API). A fase 3 troca
   por grant só nas colunas `username`/`theme_pref` + WITH CHECK. Rodar só
   com o cliente novo no ar (ele não manda mais `plan` no cadastro).
   Conferência no fim do arquivo lista os grants esperados.

Ativação de comprador daqui pra frente: conferir Pix → Table Editor →
`profiles` → achar o username → `plan = pro`. O comprador sai e entra (ou
sincroniza) e o PRO liga. Cancelamento/expiração mensal: voltar pra `free`
do mesmo jeito. O botão "Cancelar PRO" dentro do jogo só mexe no aparelho;
quem manda é o painel.

## Limite honesto (não vender além disso)

- A RPC valida **coerência com o save na nuvem + teto** (troféus do save,
  modo, ano, pontos ≤ troféus×40+200, máx. 5.000). O save na nuvem é
  escrito pelo cliente, então um save editado com coerência ainda passa.
  Fechar de verdade exigiria o servidor simular/registrar cada partida —
  custo e complexidade fora de proporção pro tamanho atual. Ranking segue
  **placar da comunidade com teto**, não anti-cheat.
- PRO de visitante/offline segue forjável no próprio aparelho (modelo de
  jogo local). Entitlement verificável é o da conta logada.
- Banco real pode divergir do `schema.sql` (nunca foi conferido ao vivo):
  se a fase 1 der erro de policy/constraint com outro nome, parar e mandar
  o erro — não forçar. Conferência opcional no SQL Editor:
  `select tablename, policyname, cmd from pg_policies where schemaname='public';`
