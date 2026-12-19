import { describe, expect, it } from 'vitest';
import { canClaimReward, dailyObjective, dailyReward, dayKey, nextReturnLoop, objectiveDone, type ObjectiveBaseline } from '../returnLoop';

describe('voltar amanhã: sequência de dias', () => {
  it('primeira visita começa em 1', () => {
    expect(nextReturnLoop(null, new Date(2026, 11, 18, 21, 0))).toEqual({ day: '2026-12-18', streak: 1 });
  });

  it('mesmo dia não soma de novo', () => {
    expect(nextReturnLoop({ day: '2026-12-18', streak: 3 }, new Date(2026, 11, 18, 23, 59)))
      .toEqual({ day: '2026-12-18', streak: 3 });
  });

  it('dia seguinte soma; faltar um dia recomeça', () => {
    expect(nextReturnLoop({ day: '2026-12-18', streak: 3 }, new Date(2026, 11, 19, 8, 0)).streak).toBe(4);
    expect(nextReturnLoop({ day: '2026-12-18', streak: 3 }, new Date(2026, 11, 20, 8, 0)).streak).toBe(1);
  });

  it('dayKey usa o dia local', () => {
    expect(dayKey(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});

describe('voltar amanhã: objetivo curto verdadeiro', () => {
  it('com jogo na semana, objetivo é a rodada', () => {
    expect(dailyObjective({ hasMatchThisWeek: true, opponentName: 'Tombense', currentWeek: 3 }))
      .toContain('Tombense');
  });

  it('folga com treino disponível manda treinar; sem treino, preparar', () => {
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 3, trainingGainsLeft: 2 })).toContain('treina');
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 3, trainingGainsLeft: 0 })).toContain('folga');
  });

  it('aposentado e fim de temporada têm objetivo próprio', () => {
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 3, retired: true })).toContain('legado');
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 49 })).toContain('temporada');
  });
});

describe('recompensa do objetivo: balanceada e anti-farm', () => {
  const base: ObjectiveBaseline = {
    profileKey: 'Davi|aguia', seasonYear: 2026, week: 3, matchesPlayed: 2, trainingGainsThisWeek: 0,
  };

  it('recompensa cresce com a sequência e trava no 7º dia', () => {
    expect(dailyReward(1)).toEqual({ money: 150, morale: 2, energy: 3 });
    expect(dailyReward(7)).toEqual({ money: 450, morale: 5, energy: 8 });
    expect(dailyReward(30)).toEqual(dailyReward(7));
    // Teto diário bem abaixo de missão (R$2 mil+) e do salário semanal base.
    expect(dailyReward(99).money).toBeLessThan(600);
  });

  it('só cumpre jogando partida ou treinando desde a foto do dia', () => {
    expect(objectiveDone(base, base)).toBe(false);
    expect(objectiveDone(base, { ...base, matchesPlayed: 3 })).toBe(true);
    expect(objectiveDone(base, { ...base, trainingGainsThisWeek: 1 })).toBe(true);
    // Trocar de slot não herda progresso; virada de temporada recaptura.
    expect(objectiveDone(base, { ...base, profileKey: 'Outro|clube', matchesPlayed: 9 })).toBe(false);
    expect(objectiveDone(base, { ...base, seasonYear: 2027, matchesPlayed: 9 })).toBe(false);
    expect(objectiveDone(undefined, base)).toBe(false);
  });

  it('resgate é 1x por dia neste aparelho', () => {
    const today = new Date(2026, 11, 18, 21, 0);
    expect(canClaimReward({ day: '2026-12-18', streak: 2 }, today, true)).toBe(true);
    expect(canClaimReward({ day: '2026-12-18', streak: 2, claimedDay: '2026-12-18' }, today, true)).toBe(false);
    expect(canClaimReward({ day: '2026-12-18', streak: 2 }, today, false)).toBe(false);
  });

  it('dia novo recaptura a foto mas mantém a trava do resgate', () => {
    const next = nextReturnLoop(
      { day: '2026-12-18', streak: 2, claimedDay: '2026-12-18', baseline: base },
      new Date(2026, 11, 19, 8, 0),
    );
    expect(next.streak).toBe(3);
    expect(next.baseline).toBeUndefined();
    expect(next.claimedDay).toBe('2026-12-18');
    expect(canClaimReward(next, new Date(2026, 11, 19, 8, 0), true)).toBe(true);
  });
});

describe('objetivo de hoje por modo (playtest 19/12)', () => {
  it('treinador comanda, não busca nota', () => {
    const txt = dailyObjective({ hasMatchThisWeek: true, opponentName: 'Tombense', currentWeek: 3, mode: 'manager' });
    expect(txt).toContain('Comanda');
    expect(txt).not.toContain('nota 7');
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 3, trainingGainsLeft: 2, mode: 'manager' })).toContain('tática');
  });
});
