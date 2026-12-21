// ==============================================================================
// BOLA NA REDE: entitlement PRO + tetos do ranking (src/lib/entitlement.ts)
// ==============================================================================
// Fonte da verdade do PRO logado é `profiles.plan` no Supabase (coluna sem
// UPDATE para authenticated/anon — ver supabase/schema.sql). O `planTier`
// local é só cache para jogar offline/visitante: quem edita o próprio
// navegador ainda forja o PRO local, mas ao logar/sincronizar o servidor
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
 */
export function resolvePlanTier(local: PlanTier, serverPlan: unknown): PlanTier {
  if (serverPlan === 'pro' || serverPlan === 'free') return serverPlan;
  return local;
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
