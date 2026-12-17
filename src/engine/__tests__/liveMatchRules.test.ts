import { describe, expect, it } from 'vitest';
import {
  concededAfterDefensiveFailChance,
  computeNpcRating,
  computeUserRating,
  EFFORT_ENERGY_COST,
  emptyMatchCounters,
  goalConversionChance,
  injuryChancePerMoment,
  pickMvp,
  pickWeightedScorer,
  POSTURE_EFFECTS,
  summarizeMatchStats,
  teammateFinishChance,
  userAttackShare,
} from '../liveMatchRules';

describe('postura afeta o motor, não só a posse exibida', () => {
  it('retranca cumpre -35% de gols sofridos e cria menos; pressão cria e sofre mais', () => {
    expect(POSTURE_EFFECTS.defensive.attackAgainst).toBe(0.65);
    expect(POSTURE_EFFECTS.defensive.attackFor).toBeLessThan(1);
    expect(POSTURE_EFFECTS.attacking.attackFor).toBeGreaterThan(1.3);
    expect(POSTURE_EFFECTS.attacking.attackAgainst).toBeGreaterThan(1);
    expect(POSTURE_EFFECTS.possession.possession).toBe(68);
  });

  it('conversão do adversário cai na retranca e sobe na pressão total', () => {
    const base = { attackingIsUser: false, attackingPlayers: 11 };
    const retranca = goalConversionChance({ posture: 'defensive', ...base });
    const equilibrado = goalConversionChance({ posture: 'balanced', ...base });
    const pressao = goalConversionChance({ posture: 'attacking', ...base });
    expect(retranca).toBeCloseTo(equilibrado * 0.65, 5);
    expect(pressao).toBeGreaterThan(equilibrado);
  });

  it('vermelho (um a menos) reduz participação ofensiva do time', () => {
    const onze = userAttackShare({ posture: 'balanced', isUserHome: true, userPlayers: 11, oppPlayers: 11 });
    const dez = userAttackShare({ posture: 'balanced', isUserHome: true, userPlayers: 10, oppPlayers: 11 });
    const rivalDez = userAttackShare({ posture: 'balanced', isUserHome: true, userPlayers: 11, oppPlayers: 10 });
    expect(dez).toBeLessThan(onze);
    expect(rivalDez).toBeGreaterThan(onze);
    expect(goalConversionChance({ posture: 'balanced', attackingIsUser: true, attackingPlayers: 10 }))
      .toBeLessThan(goalConversionChance({ posture: 'balanced', attackingIsUser: true, attackingPlayers: 11 }));
  });
});

describe('esforço cobra energia e lesão é por partida', () => {
  it('custos 12/25/45 e lesão total 0%/2%/8% (não ~40%)', () => {
    expect(EFFORT_ENERGY_COST).toEqual({ 1: 12, 2: 25, 3: 45 });
    expect(injuryChancePerMoment(1)).toBe(0);
    const total = (effort: 2 | 3, moments: number) =>
      1 - Math.pow(1 - injuryChancePerMoment(effort), moments);
    expect(total(2, 2)).toBeCloseTo(0.02, 5);
    expect(total(3, 4)).toBeCloseTo(0.08, 5);
  });
});

describe('nota honesta e MVP', () => {
  it('defensor perfeito (bônus + clean sheet) passa de 6,5 sem gol', () => {
    const rating = computeUserRating({
      goals: 0, assists: 0, ratingBonus: 0.9, ratingPenalty: 0,
      cleanSheet: true, goalsConceded: 0, position: 'ZAG', sentOff: false, injured: false,
    });
    expect(rating).toBeGreaterThan(7.5);
  });

  it('goleiro perfeito também; quem falha e sofre gol perde nota', () => {
    const perfeito = computeUserRating({
      goals: 0, assists: 0, ratingBonus: 1.0, ratingPenalty: 0,
      cleanSheet: true, goalsConceded: 0, position: 'GOL', sentOff: false, injured: false,
    });
    const falhou = computeUserRating({
      goals: 0, assists: 0, ratingBonus: 0, ratingPenalty: 0.8,
      cleanSheet: false, goalsConceded: 2, position: 'GOL', sentOff: false, injured: false,
    });
    expect(perfeito).toBeGreaterThan(7.5);
    expect(falhou).toBeLessThan(5.5);
  });

  it('ratingBonus entra na nota e penalidade tira; teto 10', () => {
    const semBonus = computeUserRating({
      goals: 1, assists: 0, ratingBonus: 0, ratingPenalty: 0,
      cleanSheet: false, goalsConceded: 1, position: 'ATA', sentOff: false, injured: false,
    });
    const comBonus = computeUserRating({
      goals: 1, assists: 0, ratingBonus: 0.5, ratingPenalty: 0,
      cleanSheet: false, goalsConceded: 1, position: 'ATA', sentOff: false, injured: false,
    });
    expect(comBonus).toBeCloseTo(semBonus + 0.5, 5);
    expect(computeUserRating({
      goals: 4, assists: 3, ratingBonus: 2, ratingPenalty: 0,
      cleanSheet: true, goalsConceded: 0, position: 'ATA', sentOff: false, injured: false,
    })).toBe(10);
  });

  it('MVP é a maior nota, não o primeiro autor de gol', () => {
    const ratings = { primeiroGol: 7.2, defensorPerfeito: 8.4, outro: 6.8 };
    const scorers = [{ playerId: 'primeiroGol' }, { playerId: 'outro' }];
    expect(pickMvp(ratings, scorers)).toBe('defensorPerfeito');
    // Empate de nota desempata por gols.
    expect(pickMvp({ a: 8.0, b: 8.0 }, [{ playerId: 'b' }])).toBe('b');
  });

  it('nota NPC premia clean sheet de defensor e pune derrota', () => {
    const base = { id: 'x', goals: 0, assists: 0, noise: 0 };
    const zagClean = computeNpcRating({ ...base, position: 'ZAG', teamWon: true, teamLost: false, cleanSheet: true, goalsConceded: 0 });
    const zagGoleado = computeNpcRating({ ...base, position: 'ZAG', teamWon: false, teamLost: true, cleanSheet: false, goalsConceded: 3 });
    expect(zagClean).toBeGreaterThan(zagGoleado + 1);
  });
});

describe('passe certo não é gol garantido; falhar na defesa custa', () => {
  it('finalização do companheiro cresce com o OVR e nunca é 100%', () => {
    expect(teammateFinishChance(55)).toBeLessThan(teammateFinishChance(70));
    expect(teammateFinishChance(70)).toBeLessThan(teammateFinishChance(90));
    expect(teammateFinishChance(99)).toBeLessThan(1);
    expect(teammateFinishChance(40)).toBeGreaterThan(0);
  });

  it('falha defensiva gera chance real de gol sofrido', () => {
    expect(concededAfterDefensiveFailChance(75, 60)).toBeGreaterThan(0.4);
    expect(concededAfterDefensiveFailChance(60, 85)).toBeGreaterThanOrEqual(0.2);
    expect(concededAfterDefensiveFailChance(99, 40)).toBeLessThanOrEqual(0.6);
  });
});

describe('autor de gol automático ponderado, sem goleiro nem usuário', () => {
  const lineup = [
    { id: 'gol', name: 'Goleiro', position: 'GOL', overall: 90 },
    { id: 'zag', name: 'Zagueiro', position: 'ZAG', overall: 80 },
    { id: 'ata', name: 'Atacante', position: 'ATA', overall: 80 },
    { id: 'user', name: 'Você', position: 'ATA', overall: 95, isUser: true },
  ];
  it('nunca sorteia GK nem o usuário; atacante marca mais que zagueiro', () => {
    const counts: Record<string, number> = {};
    let seed = 42;
    const rng = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 2000; i++) {
      const scorer = pickWeightedScorer(lineup, rng)!;
      counts[scorer.id] = (counts[scorer.id] || 0) + 1;
    }
    expect(counts.gol).toBeUndefined();
    expect(counts.user).toBeUndefined();
    expect(counts.ata).toBeGreaterThan(counts.zag * 4);
  });
});

describe('estatísticas coerentes com o placar', () => {
  it('chutes >= no gol >= gols; posse é média da postura no tempo', () => {
    const counters = emptyMatchCounters();
    counters.shotsHome = 3;
    counters.shotsOnTargetHome = 2;
    counters.possessionHomeSum = 68 * 45 + 35 * 45; // posse 1º tempo, retranca 2º
    counters.possessionMinutes = 90;
    const stats = summarizeMatchStats(counters, 4, 1);
    expect(stats.shotsOnTargetHome).toBeGreaterThanOrEqual(4);
    expect(stats.shotsHome).toBeGreaterThanOrEqual(stats.shotsOnTargetHome);
    expect(stats.shotsAway).toBeGreaterThanOrEqual(1);
    expect(stats.possessionHome).toBe(52); // (68+35)/2 arredondado
    expect(stats.passesAccHome).toBeGreaterThanOrEqual(66);
    expect(stats.passesAccHome).toBeLessThanOrEqual(92);
  });
});
