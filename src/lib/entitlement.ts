// ==============================================================================
// BOLA NA REDE: entitlement PRO + tetos do ranking (src/lib/entitlement.ts)
// ==============================================================================
// Fonte da verdade do PRO logado é `profiles.plan` no Supabase (coluna sem
// UPDATE para authenticated/anon — ver supabase/schema.sql), com o
// vencimento do mensal em `profiles.pro_expires_at` (null = vitalício).
// O `planTier` local é só cache p/ jogar offline/visitante: quem edita o
// próprio navegador ainda forja o PRO local, mas ao logar o servidor
// manda. Sem perfil/sem rede, mantém o local (nunca quebra o save).
//
// Tetos do ranking espelham os CHECKs/RPC da migração
// supabase/migrations/20261221_01_ranking_pro_lock.sql. Carreira legítima
// fica muito abaixo ("Lenda Imortal" = 150 pts no scoringEngine); o teto
// existe para matar ponto absurdo, não para apertar jogador de verdade.

export type PlanTier = 'free' | 'pro';

export const MAX_RANKING_POINTS = 5000;
export const MAX_RANKING_TROPHIES = 500;
export const MIN_RANKING_SEASON_YEAR = 2026;
export const MAX_RANKING_SEASON_YEAR = 2400;
export const MAX_RANKING_NAME_LENGTH = 60;

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}

export function clampRankingPoints(points: unknown): number {
  return clampInt(points, 0, MAX_RANKING_POINTS);
}

export function clampRankingTrophies(trophies: unknown): number {
  return clampInt(trophies, 0, MAX_RANKING_TROPHIES);
}

export function clampRankingSeasonYear(year: unknown): number {
  return clampInt(year, MIN_RANKING_SEASON_YEAR, MAX_RANKING_SEASON_YEAR);
}

export function clampRankingName(name: unknown, fallback: string): string {
  const clean = typeof name === 'string' ? name.trim().slice(0, MAX_RANKING_NAME_LENGTH) : '';
  return clean || fallback;
}

/**
 * Teto de pontos coerente com os troféus do save na nuvem — mesma fórmula
 * da RPC submit_leaderboard. Maior prêmio por troféu no scoringEngine é
 * 40 (Copa do Mundo); prêmios individuais/patrimônio somam no máximo ~110,
 * então +200 de folga cobre carreira legítima sem abrir a porteira.
 */
export function rankingPointsCeiling(trophiesCount: unknown): number {
  return Math.min(MAX_RANKING_POINTS, clampRankingTrophies(trophiesCount) * 40 + 200);
}

/**
 * Plano do servidor manda quando existe e é válido; qualquer outra coisa
 * (sem perfil, erro de rede, valor estranho) mantém o plano local.
 *
 * Mensal com vencimento (`profiles.pro_expires_at`, migração
 * 20261221_04): servidor 'pro' com data de expiração no passado vira
 * 'free'. `proExpiresAt` null/ausente = vitalício (ou cliente antigo que
 * ainda não lê a coluna) e segue 'pro'. Data inválida NÃO rebaixa quem
 * pagou: lixo na coluna não pode quebrar o save — segue 'pro' e o dono
 * corrige a data no painel. `now` injetável p/ teste determinístico.
 */
export function resolvePlanTier(
  local: PlanTier,
  serverPlan: unknown,
  proExpiresAt?: string | number | Date | null,
  now?: number | Date,
): PlanTier {
  if (serverPlan === 'free') return 'free';
  if (serverPlan !== 'pro') return local;
  if (proExpiresAt === null || proExpiresAt === undefined) return 'pro';

  const expiresMs =
    proExpiresAt instanceof Date ? proExpiresAt.getTime() : new Date(proExpiresAt).getTime();
  if (!Number.isFinite(expiresMs)) return 'pro';

  const nowMs = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.now();
  const referenceMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  // No instante exato do vencimento o mensal já acabou.
  return expiresMs > referenceMs ? 'pro' : 'free';
}

/**
 * A coluna `pro_expires_at` ainda não existe no banco (migração
 * 20261221_04 não rodada)? Só nesse caso o cliente relê só `plan`
 * (comportamento antigo: pro sem vencimento). Outro erro qualquer não
 * dispara a segunda leitura — mantém o plano local, como sempre.
 */
export function isMissingProExpiresAtColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  // 42703 = undefined_column (Postgres); PGRST204 = coluna fora do
  // schema cache do PostgREST.
  if (error.code === '42703' || error.code === 'PGRST204') return true;
  const msg = (error.message || '').toLowerCase();
  return msg.includes('pro_expires_at');
}

/**
 * A RPC ainda não foi instalada no Supabase? Só nesse caso o cliente cai
 * para o upsert direto (com tetos). Rejeição de validação da RPC NÃO pode
 * cair para o caminho direto, senão a trava vira enfeite.
 */
export function isMissingRpcError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === 'PGRST202' || error.code === '42883') return true;
  const msg = (error.message || '').toLowerCase();
  return msg.includes('submit_leaderboard') && (msg.includes('not found') || msg.includes('does not exist') || msg.includes('schema cache'));
}
