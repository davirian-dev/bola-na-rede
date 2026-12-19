// ==============================================================================
// BOLA NA REDE: LESÃO & DISCIPLINA (src/engine/injuryDiscipline.ts)
// Auditoria 18/12/2026: lesão era só "1–6 semanas" sem tipo/gravidade, cartão
// tinha 3 motivos fixos e suspensão NUNCA era aplicada (isSuspended existia
// no tipo mas ninguém setava — vermelho não tirava ninguém do próximo jogo).
// Aqui: catálogo de lesões ponderado, motivos variados e regra de suspensão.
// ==============================================================================

export type InjurySeverity = 'leve' | 'moderada' | 'grave';

export interface InjuryKind {
  id: string;
  label: string;
  minWeeks: number;
  maxWeeks: number;
  /** Peso relativo no sorteio (soma = 1). */
  weight: number;
}

/** Catálogo ponderado: pancada é comum, ligamento é raro e longo. */
export const INJURY_CATALOG: InjuryKind[] = [
  { id: 'contusao', label: 'Contusão', minWeeks: 1, maxWeeks: 2, weight: 0.3 },
  { id: 'desconforto', label: 'Desconforto muscular', minWeeks: 1, maxWeeks: 3, weight: 0.25 },
  { id: 'estiramento', label: 'Estiramento muscular', minWeeks: 2, maxWeeks: 5, weight: 0.2 },
  { id: 'entorse', label: 'Entorse de tornozelo', minWeeks: 3, maxWeeks: 6, weight: 0.12 },
  { id: 'muscular_grave', label: 'Lesão muscular grave', minWeeks: 6, maxWeeks: 10, weight: 0.08 },
  { id: 'fratura', label: 'Fratura', minWeeks: 10, maxWeeks: 16, weight: 0.03 },
  { id: 'ligamento', label: 'Lesão de ligamento do joelho', minWeeks: 16, maxWeeks: 28, weight: 0.02 },
];

export function severityForWeeks(weeks: number): InjurySeverity {
  if (weeks <= 2) return 'leve';
  if (weeks <= 6) return 'moderada';
  return 'grave';
}

export interface InjuryDetail {
  weeks: number;
  type: string;
  label: string;
  severity: InjurySeverity;
}

/**
 * Sorteia o tipo de lesão (kindRoll 0–1) e a duração dentro da faixa
 * (durationRoll 0–1). Veterano tem mais chance de cair nas faixas graves:
 * o roll é empurrado pra cauda conforme a idade.
 */
export function rollInjuryKind(age: number, kindRoll: number, durationRoll: number): InjuryDetail {
  const agePush = Math.min(0.18, Math.max(0, age - 30) * 0.02);
  const roll = Math.min(0.999, Math.max(0, kindRoll) + agePush);
  let acc = 0;
  let kind = INJURY_CATALOG[INJURY_CATALOG.length - 1];
  for (const k of INJURY_CATALOG) {
    acc += k.weight;
    if (roll < acc) { kind = k; break; }
  }
  const span = kind.maxWeeks - kind.minWeeks + 1;
  const weeks = kind.minWeeks + Math.floor(Math.min(0.999, Math.max(0, durationRoll)) * span);
  return { weeks, type: kind.id, label: kind.label, severity: severityForWeeks(weeks) };
}

/**
 * Recuperação semanal: fisio contratado acelera lesão longa (corta 1 semana
 * extra enquanto restam mais de 3) — antes fisio só dava energia.
 */
export function weeklyRecoveryStep(remainingWeeks: number, hasPhysio: boolean): number {
  if (remainingWeeks <= 0) return 0;
  const step = 1 + (hasPhysio && remainingWeeks > 3 ? 1 : 0);
  return Math.max(0, remainingWeeks - step);
}

// ---------------------------------------------------------------------------
// Cartões: motivos variados (antes 3 frases fixas pra todo mundo)
// ---------------------------------------------------------------------------

export const YELLOW_REASONS = [
  'Falta tática no meio de campo',
  'Entrada atrasada no adversário',
  'Reclamação com a arbitragem',
  'Segurou a camisa pra matar o contra-ataque',
  'Demorou pra repor a bola em jogo',
  'Falta dura na lateral do campo',
  'Carrinho por trás sem tocar na bola',
  'Empurrão em disputa aérea',
] as const;

export const SECOND_YELLOW_REASONS = [
  'Segundo cartão amarelo por entrada dura',
  'Segundo amarelo: falta tática já pendurado',
  'Segundo amarelo por reclamação',
] as const;

export const DIRECT_RED_REASONS = [
  'Vermelho direto por falta perigosa como último homem',
  'Vermelho direto: entrada violenta com a sola da chuteira',
  'Vermelho direto por agressão fora do lance',
  'Vermelho direto: mão na bola pra evitar o gol',
] as const;

export function pickReason<T extends readonly string[]>(reasons: T, roll: number): T[number] {
  const idx = Math.floor(Math.min(0.999, Math.max(0, roll)) * reasons.length);
  return reasons[idx];
}

// ---------------------------------------------------------------------------
// Suspensão: vermelho = fora do próximo jogo; 3 amarelos acumulados idem.
// Vermelho direto por agressão/violência rende 2 jogos (tribunal).
// ---------------------------------------------------------------------------

export interface CardTally {
  yellowsThisMatch: number;
  /** Vermelho por 2º amarelo. */
  secondYellowReds: number;
  /** Vermelho direto (reason indica agressão/violência = 2 jogos). */
  directReds: number;
  directRedReasons?: string[];
  /** Amarelos acumulados antes da partida (0–2). */
  accumulatedYellowsBefore: number;
}

export interface SuspensionResult {
  /** Jogos de suspensão gerados nesta partida. */
  suspensionMatches: number;
  /** Acumulado de amarelos depois (zera ao cumprir por acúmulo). */
  accumulatedYellows: number;
  reason?: string;
}

const AGGRESSION_RE = /agress|violenta|sola/i;

export function suspensionForCards(tally: CardTally): SuspensionResult {
  let suspension = 0;
  const reasons: string[] = [];

  if (tally.secondYellowReds > 0) {
    suspension += tally.secondYellowReds;
    reasons.push('expulsão por 2º amarelo');
  }
  for (let i = 0; i < tally.directReds; i++) {
    const aggressive = AGGRESSION_RE.test(tally.directRedReasons?.[i] ?? '');
    suspension += aggressive ? 2 : 1;
    reasons.push(aggressive ? 'vermelho direto por agressão (2 jogos)' : 'vermelho direto');
  }

  // Acúmulo: amarelo de expulsão por 2º amarelo não entra no acúmulo
  // (regra real: os dois amarelos da expulsão não contam pra série de 3).
  const countableYellows = tally.secondYellowReds > 0
    ? Math.max(0, tally.yellowsThisMatch - 2)
    : tally.yellowsThisMatch;
  let accumulated = tally.accumulatedYellowsBefore + countableYellows;
  if (accumulated >= 3) {
    suspension += 1;
    accumulated -= 3;
    reasons.push('3º cartão amarelo acumulado');
  }

  return {
    suspensionMatches: suspension,
    accumulatedYellows: accumulated,
    reason: reasons.length ? reasons.join(' + ') : undefined,
  };
}
