import { describe, expect, it } from 'vitest';
import {
  EMPTY_TREINO_SESSION,
  applyTreinoEvent,
  mergeTreinoRecord,
  parseTreinoRecord,
  treinoAccuracy,
  treinoDailyGoal,
  treinoDailyProgress,
  treinoGoalPoints,
  treinoGrade,
  type TreinoChuteSession,
} from '../treinoChute';

function session(events: Parameters<typeof applyTreinoEvent>[1][]): TreinoChuteSession {
  return events.reduce(applyTreinoEvent, EMPTY_TREINO_SESSION);
}

describe('treino de chute — pontuação', () => {
  it('gol direto 100, com passe 150, combo soma com teto', () => {
    expect(treinoGoalPoints(false, 1)).toBe(100);
    expect(treinoGoalPoints(true, 1)).toBe(150);
    expect(treinoGoalPoints(false, 3)).toBe(150);
    expect(treinoGoalPoints(true, 9)).toBe(250);
  });

  it('sessão acumula gols, assistências, combo e zera combo no erro/impedimento', () => {
    const s = session([
      { type: 'goal', viaPass: false },
      { type: 'goal', viaPass: true },
      { type: 'miss' },
      { type: 'goal', viaPass: false },
      { type: 'offside' },
    ]);
    expect(s.goals).toBe(3);
    expect(s.assistGoals).toBe(1);
    expect(s.misses).toBe(1);
    expect(s.offsides).toBe(1);
    expect(s.bestStreak).toBe(2);
    expect(s.streak).toBe(0);
    expect(s.points).toBe(100 + 175 + 100);
    expect(treinoAccuracy(s)).toBe(60);
  });

  it('sessão vazia não inventa aproveitamento', () => {
    expect(treinoAccuracy(EMPTY_TREINO_SESSION)).toBe(0);
    expect(treinoGrade(EMPTY_TREINO_SESSION)).toBe('D');
  });

  it('nota exige volume: 4/4 não é S, 8/10 é', () => {
    const four = session(Array.from({ length: 4 }, () => ({ type: 'goal' as const, viaPass: false })));
    expect(treinoGrade(four)).not.toBe('S');
    const ten = session([
      ...Array.from({ length: 8 }, () => ({ type: 'goal' as const, viaPass: false })),
      { type: 'miss' as const },
      { type: 'miss' as const },
    ]);
    expect(treinoGrade(ten)).toBe('S');
  });
});

describe('treino de chute — meta do dia e recorde', () => {
  it('meta gira pelo calendário e é determinística no mesmo dia', () => {
    const a = treinoDailyGoal(new Date(2026, 11, 19, 8, 0));
    const b = treinoDailyGoal(new Date(2026, 11, 19, 23, 59));
    expect(a.id).toBe(b.id);
    const week = new Set(
      Array.from({ length: 7 }, (_, i) => treinoDailyGoal(new Date(2026, 11, 19 + i)).id),
    );
    expect(week.size).toBe(7);
  });

  it('progresso da meta trava no alvo e marca feito', () => {
    const goal = treinoDailyGoal(new Date(2026, 11, 19));
    const s = { ...EMPTY_TREINO_SESSION, goals: 99, assistGoals: 99, bestStreak: 99, points: 99999 };
    const progress = treinoDailyProgress(s, goal);
    expect(progress.current).toBe(goal.target);
    expect(progress.done).toBe(true);
  });

  it('recorde só sobe e parse aguenta lixo', () => {
    const record = mergeTreinoRecord(
      { points: 900, goals: 7, bestStreak: 4 },
      { ...EMPTY_TREINO_SESSION, points: 300, goals: 9, bestStreak: 2 },
    );
    expect(record).toEqual({ points: 900, goals: 9, bestStreak: 4 });
    expect(parseTreinoRecord(null)).toEqual({ points: 0, goals: 0, bestStreak: 0 });
    expect(parseTreinoRecord('lixo')).toEqual({ points: 0, goals: 0, bestStreak: 0 });
    expect(parseTreinoRecord('{"points":500,"goals":-2,"bestStreak":"x"}')).toEqual({
      points: 500,
      goals: 0,
      bestStreak: 0,
    });
  });
});
