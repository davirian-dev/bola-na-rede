import { describe, expect, it } from 'vitest';
import {
  LEGEND_CARDS,
  achievementStatsFromProfiles,
  effectiveTrainingBonus,
  getLegendCard,
  legacyPoints,
  legacyPointsBreakdown,
  legendRarity,
  nextLegendCard,
  unlockedLegendCards,
} from '@/engine/achievements';

describe('cartas de lenda — curva, raridade e afinidade (19/12/2026)', () => {
  it('196 cartas, requisito crescente e topo é o rating 98', () => {
    expect(LEGEND_CARDS).toHaveLength(196);
    for (let i = 1; i < LEGEND_CARDS.length; i++) {
      expect(LEGEND_CARDS[i].legacyPointsRequired).toBeGreaterThanOrEqual(LEGEND_CARDS[i - 1].legacyPointsRequired);
    }
    const top = LEGEND_CARDS[LEGEND_CARDS.length - 1];
    expect(top.rating).toBe(98);
    expect(top.legacyPointsRequired).toBe(2700);
    expect(top.rarity).toBe('mitica');
  });

  it('ritmo: 1ª temporada não inunda, carreira grande não fecha tudo cedo', () => {
    // ~62 pts = base aos 17 (13 jogos, 7 gols): só as Bronze e o começo das Prata.
    expect(unlockedLegendCards(62).length).toBeLessThanOrEqual(6);
    expect(unlockedLegendCards(62).length).toBeGreaterThan(0);
    // Carreira simulada até aposentar sem título grande (~2.060 pts):
    // abre até as Míticas 96, mas Pelé/Maradona/CR7 (97) e Messi (98) ficam pro topo.
    const late = unlockedLegendCards(2060);
    expect(late.length).toBeGreaterThan(160);
    expect(late).not.toContain('legend-lionel-messi');
    expect(unlockedLegendCards(2700)).toHaveLength(196);
    expect(unlockedLegendCards(0)).toHaveLength(0);
  });

  it('save antigo não perde carta já desbloqueada na curva nova', () => {
    const merged = unlockedLegendCards(0, ['legend-pele', 'legend-lionel-messi']);
    expect(merged).toContain('legend-pele');
    expect(merged).toContain('legend-lionel-messi');
  });

  it('raridade por faixa de rating', () => {
    expect(legendRarity(87)).toBe('bronze');
    expect(legendRarity(89)).toBe('prata');
    expect(legendRarity(92)).toBe('ouro');
    expect(legendRarity(95)).toBe('lendaria');
    expect(legendRarity(98)).toBe('mitica');
    expect(LEGEND_CARDS.filter((c) => c.rarity === 'mitica')).toHaveLength(9);
  });

  it('afinidade: mesma posição rende cheio, fora rende metade, treinador cheio', () => {
    const pele = getLegendCard('legend-pele')!;
    expect(effectiveTrainingBonus(pele, 'ATA')).toBe(pele.trainingBonus);
    expect(effectiveTrainingBonus(pele, 'PE')).toBe(pele.trainingBonus);
    expect(effectiveTrainingBonus(pele, 'ZAG')).toBeCloseTo(pele.trainingBonus / 2, 3);
    expect(effectiveTrainingBonus(pele, 'GOL')).toBeCloseTo(pele.trainingBonus / 2, 3);
    expect(effectiveTrainingBonus(pele, undefined)).toBe(pele.trainingBonus);
  });

  it('legado explicado: breakdown soma o total (jogador e treinador)', () => {
    const player = achievementStatsFromProfiles({
      mode: 'player',
      playerProfile: {
        stats: { goals: 20, assists: 10, matchesPlayed: 60 },
        careerRecords: { hatTricks: 1, derbyPlayed: 4, derbyWins: 2, bestInvincibleStreak: 5, promotedToSenior: true },
      },
      trophiesCount: 1,
    });
    const total = legacyPoints(player);
    const parts = legacyPointsBreakdown(player);
    expect(parts.reduce((acc, p) => acc + p.points, 0)).toBe(total);
    expect(parts.some((p) => p.label.includes('gols'))).toBe(true);

    const manager = achievementStatsFromProfiles({
      mode: 'manager',
      managerProfile: { stats: { wins: 30, matchesPlayed: 50 }, careerRecords: { derbyPlayed: 3, derbyWins: 1, bestInvincibleStreak: 4 } },
      trophiesCount: 2,
    });
    expect(legacyPointsBreakdown(manager).reduce((acc, p) => acc + p.points, 0)).toBe(legacyPoints(manager));
  });

  it('próxima carta aponta o marco seguinte', () => {
    const next = nextLegendCard(62, unlockedLegendCards(62));
    expect(next).toBeDefined();
    expect(next!.legacyPointsRequired).toBeGreaterThan(62);
    expect(nextLegendCard(2700, unlockedLegendCards(2700))).toBeUndefined();
  });
});
