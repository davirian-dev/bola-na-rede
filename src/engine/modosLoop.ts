// ==============================================================================
// BOLA NA REDE: LOOP DOS MODOS MENORES (src/engine/modosLoop.ts)
// Altinha 3D, Arena X1, Lendas e Freestyle ganham motivo pra voltar:
// meta do dia, escada de dificuldade e recompensa que alimenta a carreira
// com teto anti-farm. Lógica pura, testável, sem tocar save por dentro.
// ==============================================================================

function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash;
}

// ---------------------------------------------------------------------------
// Altinha 3D: meta do dia + níveis de toque
// ---------------------------------------------------------------------------

export interface AltinhaTier { min: number; label: string }

export const ALTINHA_TIERS: AltinhaTier[] = [
  { min: 0, label: 'Aprendiz da praia' },
  { min: 15, label: 'Dono da roda' },
  { min: 30, label: 'Mestre da altinha' },
  { min: 50, label: 'Lenda da areia' },
  { min: 80, label: 'Fenômeno do futevôlei' },
];

export function altinhaTier(best: number): AltinhaTier {
  return [...ALTINHA_TIERS].reverse().find((t) => best >= t.min) || ALTINHA_TIERS[0];
}

export function altinhaNextTier(best: number): AltinhaTier | null {
  return ALTINHA_TIERS.find((t) => t.min > best) || null;
}

/** Meta do dia: perto do recorde pessoal, nunca impossível nem de graça. */
export function altinhaDailyTarget(dateKey: string, best: number): number {
  const base = 15 + (hashKey(`altinha-${dateKey}`) % 21); // 15–35
  if (best <= 0) return base;
  return Math.max(10, Math.min(base + 15, Math.round(best * 0.8) + 5));
}

// ---------------------------------------------------------------------------
// Arena X1: divisão coerente + recompensa pros dois modos, com teto
// ---------------------------------------------------------------------------

export type ArenaDivision = 'Bronze' | 'Prata' | 'Ouro' | 'Diamante' | 'Mestre';

export function arenaDivisionForElo(elo: number): ArenaDivision {
  if (elo >= 1800) return 'Mestre';
  if (elo >= 1500) return 'Diamante';
  if (elo >= 1300) return 'Ouro';
  if (elo >= 1100) return 'Prata';
  return 'Bronze';
}

export interface ArenaCareerReward {
  money: number;
  morale: number;
  boardConfidence: number;
  fanApproval: number;
  countedForCap: boolean;
}

/**
 * Vitória na Arena alimenta a carreira nos dois modos, mas com teto semanal
 * de 3 premiações pagas — Arena é duelo, não caixa eletrônico nem farm de
 * confiança. Sequência de 3+ vitórias dá moral extra pequena.
 */
export function arenaCareerReward(input: {
  result: 'win' | 'draw' | 'loss';
  mode: 'player' | 'manager';
  rewardsThisWeek: number;
  winStreak: number;
}): ArenaCareerReward {
  const none: ArenaCareerReward = { money: 0, morale: 0, boardConfidence: 0, fanApproval: 0, countedForCap: false };
  if (input.result !== 'win') return none;
  const paid = input.rewardsThisWeek < 3;
  const streakBonus = input.winStreak >= 3 ? 2 : 0;
  if (input.mode === 'player') {
    return {
      money: paid ? 2500 : 0,
      morale: (paid ? 10 : 3) + streakBonus,
      boardConfidence: 0,
      fanApproval: 0,
      countedForCap: paid,
    };
  }
  return {
    money: paid ? 15000 : 0,
    morale: 0,
    boardConfidence: paid ? 2 : 0,
    fanApproval: (paid ? 3 : 1) + streakBonus,
    countedForCap: paid,
  };
}

// ---------------------------------------------------------------------------
// Modo Lendas: escada de divisões (depois de ganhar, sobe a dificuldade)
// ---------------------------------------------------------------------------

export interface LegendsDivision {
  id: string;
  label: string;
  /** Bônus de força dos gigantes nesta divisão. */
  opponentBoost: number;
  /** Títulos nesta divisão pra subir pra próxima. */
  titlesToPromote: number;
}

export const LEGENDS_DIVISIONS: LegendsDivision[] = [
  { id: 'bronze', label: 'Divisão Bronze', opponentBoost: 0, titlesToPromote: 1 },
  { id: 'prata', label: 'Divisão Prata', opponentBoost: 1.2, titlesToPromote: 1 },
  { id: 'ouro', label: 'Divisão Ouro', opponentBoost: 2.4, titlesToPromote: 2 },
  { id: 'diamante', label: 'Divisão Diamante', opponentBoost: 3.6, titlesToPromote: 2 },
  { id: 'mitica', label: 'Divisão Mítica', opponentBoost: 5, titlesToPromote: Infinity },
];

export function legendsDivisionForTitles(titles: number): LegendsDivision {
  let remaining = titles;
  for (const division of LEGENDS_DIVISIONS) {
    if (remaining < division.titlesToPromote) return division;
    remaining -= division.titlesToPromote;
  }
  return LEGENDS_DIVISIONS[LEGENDS_DIVISIONS.length - 1];
}

export function legendsTitlesToNextDivision(titles: number): number | null {
  let remaining = titles;
  for (const division of LEGENDS_DIVISIONS) {
    if (remaining < division.titlesToPromote) {
      return Number.isFinite(division.titlesToPromote) ? division.titlesToPromote - remaining : null;
    }
    remaining -= division.titlesToPromote;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Freestyle: objetivo do dia (submodo + meta de pontos, gira no calendário)
// ---------------------------------------------------------------------------

export interface FreestyleDailyObjective {
  mode: string;
  modeLabel: string;
  targetScore: number;
  rewardShells: number;
}

const FREESTYLE_DAILY_MODES: { mode: string; modeLabel: string; base: number }[] = [
  { mode: 'circuito', modeLabel: 'Circuito da Praia', base: 6000 },
  { mode: 'embaixadinha', modeLabel: 'Embaixadinha', base: 4000 },
  { mode: 'batalha', modeLabel: 'Batalha CPU', base: 7000 },
  { mode: 'x1', modeLabel: 'X1 Freestyle', base: 5000 },
  { mode: 'rua', modeLabel: 'Rua 4x4', base: 5500 },
  { mode: 'altinha', modeLabel: 'Altinha', base: 4500 },
  { mode: 'panna', modeLabel: 'Panna (caneta)', base: 5000 },
  { mode: 'equilibrio', modeLabel: 'Equilíbrio', base: 3500 },
];

export function freestyleDailyObjective(dateKey: string): FreestyleDailyObjective {
  const hash = hashKey(`freestyle-${dateKey}`);
  const picked = FREESTYLE_DAILY_MODES[hash % FREESTYLE_DAILY_MODES.length];
  const step = (hash >> 4) % 5; // 0–4 degraus de 500
  return {
    mode: picked.mode,
    modeLabel: picked.modeLabel,
    targetScore: picked.base + step * 500,
    // Teto real da store: 3 conchas/sessão, 6/semana. Prometer mais que isso
    // era promessa quebrada (auditoria 21/12: anunciava +12, pagava ≤3).
    rewardShells: 3,
  };
}
