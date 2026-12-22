import { describe, expect, it } from 'vitest';
import {
  MAX_RANKING_POINTS,
  clampRankingName,
  clampRankingPoints,
  clampRankingSeasonYear,
  clampRankingTrophies,
  isMissingProExpiresAtColumnError,
  isMissingRpcError,
  rankingPointsCeiling,
  resolvePlanTier,
} from '../entitlement';

describe('entitlement PRO (profiles.plan manda logado)', () => {
  it('servidor pro libera e servidor free rebaixa o local forjado', () => {
    expect(resolvePlanTier('free', 'pro')).toBe('pro');
    expect(resolvePlanTier('pro', 'free')).toBe('free');
  });

  it('sem perfil/erro/valor estranho mantém o plano local (save não quebra)', () => {
    expect(resolvePlanTier('pro', null)).toBe('pro');
    expect(resolvePlanTier('free', undefined)).toBe('free');
    expect(resolvePlanTier('pro', 'superpro')).toBe('pro');
    expect(resolvePlanTier('free', 42)).toBe('free');
  });
});

describe('PRO mensal com vencimento (profiles.pro_expires_at)', () => {
  const now = new Date('2026-12-21T12:00:00.000Z');

  it('mensal dentro do prazo segue pro; vencido rebaixa pra free', () => {
    expect(resolvePlanTier('free', 'pro', '2027-01-20T12:00:00.000Z', now)).toBe('pro');
    expect(resolvePlanTier('pro', 'pro', '2026-12-20T12:00:00.000Z', now)).toBe('free');
    // No instante exato do vencimento já acabou.
    expect(resolvePlanTier('pro', 'pro', now.toISOString(), now)).toBe('free');
    expect(resolvePlanTier('pro', 'pro', new Date(now.getTime() + 1), now)).toBe('pro');
  });

  it('vitalício (null) e cliente antigo (sem a coluna) seguem pro', () => {
    expect(resolvePlanTier('free', 'pro', null, now)).toBe('pro');
    expect(resolvePlanTier('free', 'pro', undefined, now)).toBe('pro');
    expect(resolvePlanTier('free', 'pro')).toBe('pro');
  });

  it('data inválida não quebra nem rebaixa quem pagou', () => {
    expect(resolvePlanTier('free', 'pro', 'não-é-data', now)).toBe('pro');
    expect(resolvePlanTier('free', 'pro', '', now)).toBe('pro');
    expect(resolvePlanTier('free', 'pro', Number.NaN, now)).toBe('pro');
    expect(resolvePlanTier('free', 'pro', new Date('lixo'), now)).toBe('pro');
    // now inválido cai pro relógio real, sem throw.
    expect(resolvePlanTier('free', 'pro', '2999-01-01T00:00:00.000Z', Number.NaN)).toBe('pro');
  });

  it('free do servidor manda mesmo com data futura; estranho mantém local', () => {
    expect(resolvePlanTier('pro', 'free', '2999-01-01T00:00:00.000Z', now)).toBe('free');
    expect(resolvePlanTier('pro', null, '2020-01-01T00:00:00.000Z', now)).toBe('pro');
  });

  it('fallback de leitura só quando a coluna pro_expires_at não existe', () => {
    expect(isMissingProExpiresAtColumnError({ code: '42703', message: 'column profiles.pro_expires_at does not exist' })).toBe(true);
    expect(isMissingProExpiresAtColumnError({ code: 'PGRST204', message: "Could not find the 'pro_expires_at' column" })).toBe(true);
    expect(isMissingProExpiresAtColumnError({ message: 'pro_expires_at missing' })).toBe(true);
    expect(isMissingProExpiresAtColumnError({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isMissingProExpiresAtColumnError(null)).toBe(false);
    expect(isMissingProExpiresAtColumnError(undefined)).toBe(false);
  });
});

describe('tetos do ranking (espelham CHECK/RPC do Supabase)', () => {
  it('pontos e troféus absurdos são cortados; legítimo passa intacto', () => {
    expect(clampRankingPoints(100_000)).toBe(MAX_RANKING_POINTS);
    expect(clampRankingPoints(-50)).toBe(0);
    expect(clampRankingPoints(150)).toBe(150); // Lenda Imortal
    expect(clampRankingPoints(Number.NaN)).toBe(0);
    expect(clampRankingTrophies(10_000)).toBe(500);
    expect(clampRankingTrophies(37)).toBe(37);
  });

  it('ano e nome dentro do que o banco aceita', () => {
    expect(clampRankingSeasonYear(2026)).toBe(2026);
    expect(clampRankingSeasonYear(1999)).toBe(2026);
    expect(clampRankingSeasonYear(9999)).toBe(2400);
    expect(clampRankingName('  Craque  ', 'Jogador')).toBe('Craque');
    expect(clampRankingName('', 'Jogador')).toBe('Jogador');
    expect(clampRankingName('x'.repeat(200), 'Jogador')).toHaveLength(60);
  });

  it('teto coerente com troféus cobre carreira legítima e barra salto', () => {
    // Sem troféu: prêmios individuais/patrimônio no máximo ~110 pts.
    expect(rankingPointsCeiling(0)).toBe(200);
    // 10 troféus: mesmo se todos fossem Copa do Mundo (40), 600 de teto.
    expect(rankingPointsCeiling(10)).toBe(600);
    expect(rankingPointsCeiling(500)).toBe(MAX_RANKING_POINTS);
  });
});

describe('fallback da RPC só quando ela não existe', () => {
  it('função ausente cai pro upsert com tetos', () => {
    expect(isMissingRpcError({ code: 'PGRST202', message: 'Could not find the function' })).toBe(true);
    expect(isMissingRpcError({ code: '42883', message: 'function submit_leaderboard does not exist' })).toBe(true);
  });

  it('rejeição de validação NÃO cai pro caminho direto', () => {
    expect(isMissingRpcError({ code: 'P0001', message: 'sem_save_nuvem' })).toBe(false);
    expect(isMissingRpcError({ code: '23514', message: 'check constraint' })).toBe(false);
    expect(isMissingRpcError(null)).toBe(false);
  });
});
