// Treino de chute (antiga Arena 2D) — variedade arcade do Bola na Rede.
// Identidade própria, distinta dos outros modos:
// - MomentPlay/lance decisivo: escolha e timing dentro da partida da carreira.
// - Freestyle: truques, altinha e pontos de estilo.
// - Treino de chute: arrastar-e-soltar mirando o gol, com goleiro e zaga se
//   mexendo, passe pro parceiro e linha de impedimento pra respeitar.
// Lógica pura de pontuação/sessão fica aqui; a cena Phaser só avisa o resultado.

export interface TreinoChuteSession {
  points: number;
  goals: number;
  assistGoals: number;
  misses: number;
  offsides: number;
  streak: number;
  bestStreak: number;
}

export const EMPTY_TREINO_SESSION: TreinoChuteSession = {
  points: 0,
  goals: 0,
  assistGoals: 0,
  misses: 0,
  offsides: 0,
  streak: 0,
  bestStreak: 0,
};

export type TreinoChuteEvent =
  | { type: 'goal'; viaPass: boolean }
  | { type: 'miss' }
  | { type: 'offside' };

/** Pontos de um gol: direto vale 100, com passe (assistência) 150; combo soma 25 por gol seguido além do primeiro, teto +100. */
export function treinoGoalPoints(viaPass: boolean, streakAfterGoal: number): number {
  const base = viaPass ? 150 : 100;
  const comboBonus = Math.min(100, Math.max(0, streakAfterGoal - 1) * 25);
  return base + comboBonus;
}

export function applyTreinoEvent(
  session: TreinoChuteSession,
  event: TreinoChuteEvent,
): TreinoChuteSession {
  if (event.type === 'goal') {
    const streak = session.streak + 1;
    return {
      ...session,
      points: session.points + treinoGoalPoints(event.viaPass, streak),
      goals: session.goals + 1,
      assistGoals: session.assistGoals + (event.viaPass ? 1 : 0),
      streak,
      bestStreak: Math.max(session.bestStreak, streak),
    };
  }
  if (event.type === 'offside') {
    return { ...session, offsides: session.offsides + 1, streak: 0 };
  }
  return { ...session, misses: session.misses + 1, streak: 0 };
}

export function treinoAttempts(session: TreinoChuteSession): number {
  return session.goals + session.misses + session.offsides;
}

/** Aproveitamento 0-100; sessão sem tentativa é 0 (não inventa 100%). */
export function treinoAccuracy(session: TreinoChuteSession): number {
  const attempts = treinoAttempts(session);
  if (attempts === 0) return 0;
  return Math.round((session.goals / attempts) * 100);
}

export type TreinoGrade = 'S' | 'A' | 'B' | 'C' | 'D';

/** Nota da sessão pelo aproveitamento, exigindo volume mínimo pra nota alta. */
export function treinoGrade(session: TreinoChuteSession): TreinoGrade {
  const attempts = treinoAttempts(session);
  const accuracy = treinoAccuracy(session);
  if (attempts >= 10 && accuracy >= 80) return 'S';
  if (attempts >= 5 && accuracy >= 65) return 'A';
  if (attempts >= 5 && accuracy >= 50) return 'B';
  if (attempts >= 3 && accuracy >= 34) return 'C';
  return 'D';
}

export interface TreinoDailyGoal {
  id: string;
  label: string;
  target: number;
  metric: 'goals' | 'assistGoals' | 'bestStreak' | 'points';
}

const DAILY_GOALS: TreinoDailyGoal[] = [
  { id: 'gols-5', label: 'Marque 5 gols no treino', target: 5, metric: 'goals' },
  { id: 'assistencia-2', label: 'Faça 2 gols com passe pro parceiro', target: 2, metric: 'assistGoals' },
  { id: 'combo-3', label: 'Emende um combo de 3 gols seguidos', target: 3, metric: 'bestStreak' },
  { id: 'pontos-800', label: 'Some 800 pontos na sessão', target: 800, metric: 'points' },
  { id: 'gols-8', label: 'Marque 8 gols no treino', target: 8, metric: 'goals' },
  { id: 'combo-4', label: 'Emende um combo de 4 gols seguidos', target: 4, metric: 'bestStreak' },
  { id: 'pontos-1200', label: 'Some 1.200 pontos na sessão', target: 1200, metric: 'points' },
];

/** Meta do dia gira pelo calendário (determinística, igual pra todo mundo no dia). */
export function treinoDailyGoal(date: Date = new Date()): TreinoDailyGoal {
  const dayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
  return DAILY_GOALS[((dayNumber % DAILY_GOALS.length) + DAILY_GOALS.length) % DAILY_GOALS.length];
}

export function treinoDailyProgress(
  session: TreinoChuteSession,
  goal: TreinoDailyGoal,
): { current: number; target: number; done: boolean } {
  const current = Math.min(goal.target, session[goal.metric]);
  return { current, target: goal.target, done: current >= goal.target };
}

export interface TreinoRecord {
  points: number;
  goals: number;
  bestStreak: number;
}

export const EMPTY_TREINO_RECORD: TreinoRecord = { points: 0, goals: 0, bestStreak: 0 };

/** Recorde do aparelho: só sobe, nunca desce com sessão fraca. */
export function mergeTreinoRecord(record: TreinoRecord, session: TreinoChuteSession): TreinoRecord {
  return {
    points: Math.max(record.points, session.points),
    goals: Math.max(record.goals, session.goals),
    bestStreak: Math.max(record.bestStreak, session.bestStreak),
  };
}

export function parseTreinoRecord(raw: string | null): TreinoRecord {
  if (!raw) return EMPTY_TREINO_RECORD;
  try {
    const parsed = JSON.parse(raw) as Partial<TreinoRecord>;
    const safe = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
    return {
      points: safe(parsed.points),
      goals: safe(parsed.goals),
      bestStreak: safe(parsed.bestStreak),
    };
  } catch {
    return EMPTY_TREINO_RECORD;
  }
}
