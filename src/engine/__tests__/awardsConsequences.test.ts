import { describe, expect, it } from 'vitest';
import { aggregateSeasonScorers, awardConsequences, calculateSeasonAwards } from '../awardsEngine';
import { earnedSignatureLevel } from '../starPower';
import type { Club, GameState } from '@/types/game';

const club = (id: string, name: string): Club => ({
  id, name, shortName: id.toUpperCase(), primaryColor: '#111', secondaryColor: '#fff',
  division: 'A', reputation: 80, roster: [], youthRoster: [],
} as unknown as Club);

function state(overrides: Record<string, unknown> = {}): GameState {
  const fla = club('fla', 'Flamengo'); const pal = club('pal', 'Palmeiras');
  return {
    mode: 'player', seasonYear: 2026, clubs: { fla, pal },
    playerProfile: {
      id: 'user', name: 'Craque', clubId: 'fla', position: 'ATA', isYouthTeam: false,
      overall: 90, reputation: 80, weeklyWage: 50000,
      stats: { matchesPlayed: 30, goals: 25, assists: 8, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7.8 },
      positionStats: { goals: 25, assists: 8, shotsOnTarget: 60, matches: 30 },
    },
    topScorers: {
      serie_a: [
        { playerId: 'user', playerName: 'Craque', clubId: 'fla', clubName: 'Flamengo', goals: 20, assists: 6, matches: 28, competition: 'serie_a' },
        { playerId: 'rival', playerName: 'Rival', clubId: 'pal', clubName: 'Palmeiras', goals: 24, assists: 4, matches: 30, competition: 'serie_a' },
      ],
      copa_brasil: [
        { playerId: 'user', playerName: 'Craque', clubId: 'fla', clubName: 'Flamengo', goals: 5, assists: 2, matches: 5, competition: 'copa_brasil' },
      ],
      selecoes: [
        { playerId: 'rival', playerName: 'Rival', clubId: 'pal', clubName: 'Palmeiras', goals: 99, assists: 0, matches: 7, competition: 'selecoes' },
      ],
      sub_20: [
        { playerId: 'rival', playerName: 'Rival', clubId: 'pal', clubName: 'Palmeiras', goals: 50, assists: 0, matches: 10, competition: 'sub_20' },
      ],
    },
    ...overrides,
  } as unknown as GameState;
}

describe('Bola de Ouro / Chuteira de Ouro / Copa', () => {
  it('Chuteira soma clube sênior e ignora seleção/Sub-20', () => {
    const scorers = aggregateSeasonScorers(state());
    expect(scorers[0]).toMatchObject({ playerId: 'user', goals: 25, assists: 8 });
    expect(scorers[1]).toMatchObject({ playerId: 'rival', goals: 24 });
    const awards = calculateSeasonAwards(state(), {
      champA: club('fla', 'Flamengo'), champCopa: club('pal', 'Palmeiras'), champSub20: club('pal', 'Palmeiras'),
    });
    expect(awards.goldenBoot?.[0]).toMatchObject({ name: 'Craque', isUser: true, votesPoints: 25 });
    expect(awards.worldBest[0].isUser).toBe(true);
  });

  it('Bola de Ouro exige sênior com rodagem e média mínima', () => {
    const youth = state();
    (youth.playerProfile as { isYouthTeam: boolean }).isYouthTeam = true;
    const awards = calculateSeasonAwards(youth, {
      champA: club('fla', 'Flamengo'), champCopa: club('pal', 'Palmeiras'), champSub20: club('fla', 'Flamengo'),
    });
    expect(awards.worldBest.some((c) => c.isUser)).toBe(false);
    expect(awards.goldenBoot?.some((c) => c.isUser)).toBe(false);
  });

  it('consequências empilham com teto de bônus e salário', () => {
    const cons = awardConsequences({
      worldBestRank: 1, goldenBootRank: 1, wonWorldCup: true, weeklyWage: 500000,
    });
    expect(cons.reputation).toBe(35);
    expect(cons.morale).toBe(35);
    expect(cons.signaturePoints).toBe(95);
    expect(cons.bankBonus).toBe(2000000);
    expect(cons.wageMultiplier).toBe(1.6);
    expect(cons.labels).toHaveLength(3);
  });

  it('convocação sem título também rende, menor que Copa', () => {
    const called = awardConsequences({ calledUpSenior: true, weeklyWage: 10000 });
    const champion = awardConsequences({ wonWorldCup: true, weeklyWage: 10000 });
    expect(called.reputation).toBeGreaterThan(0);
    expect(champion.signaturePoints).toBeGreaterThan(called.signaturePoints);
    expect(champion.wageMultiplier).toBeGreaterThan(called.wageMultiplier);
  });

  it('pontos de prêmio empurram nível de assinatura', () => {
    const base = { overall: 84, reputation: 50, stats: { goals: 20, assists: 5, matchesPlayed: 50, averageRating: 7.0 } };
    expect(earnedSignatureLevel(base)).toBe(1);
    expect(earnedSignatureLevel({ ...base, awardPoints: 35 })).toBe(2);
  });
});
