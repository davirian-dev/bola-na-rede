// ==============================================================================
// BOLA NA REDE: CARREIRA - ENGINE CALCULATIONS (src/lib/calculations.ts)
// ==============================================================================

import { Position, PlayerAttributes } from '@/types/game';
import { weightedOverall } from './ovrModel';

/**
 * OVR ponderado por posição (modelo EA FC/eFootball adaptado, ver ovrModel):
 * 6 macroatributos RIT/CHU/PAS/DRI/DEF/FIS derivados dos 14 do jogo, pesos
 * por posição, goleiro com 5 atributos próprios e reputação +1..+3.
 */
export function calculateOverall(
  pos: Position,
  attrs: PlayerAttributes,
  reputation?: number,
): number {
  return weightedOverall(pos, attrs, reputation);
}

/**
 * Calcula o valor de mercado estimado em R$ com base em overall, potencial e idade.
 */
export function calculateMarketValue(overall: number, potential: number, age: number): number {
  const baseValue = Math.pow(overall / 10, 4.2) * 500;
  const youthBonus = age <= 20 ? 1.5 : age <= 23 ? 1.25 : age >= 31 ? 0.6 : 1.0;
  const potentialFactor = 1 + Math.max(0, (potential - overall)) * 0.04;
  return Math.round((baseValue * youthBonus * potentialFactor) / 1000) * 1000;
}

/**
 * Calcula salário semanal sugerido em R$.
 */
export function calculateWeeklyWage(overall: number, isYouth: boolean): number {
  if (isYouth) {
    return Math.max(600, Math.round(overall * 22));
  }
  // Onda B: escala pagável em todas as divisões (antes um OVR 58 da Série D
  // custava ~R$ 64 mil/semana e a folha estourava qualquer orçamento).
  // 50→R$900 · 58→R$3,2k · 65→R$9,9k · 71→R$26k · 78→R$79k · 85→R$243k
  const base = 900 * Math.exp((overall - 50) * 0.16);
  return Math.max(800, Math.round(base / 100) * 100);
}

/**
 * Formata moeda em Real Brasileiro (R$)
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Retorna cor do badge com base no Overall (0 a 99)
 */
export function getOverallColorClass(overall: number): {
  bg: string;
  text: string;
  border: string;
} {
  if (overall >= 85) return { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/40' };
  if (overall >= 78) return { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/40' };
  if (overall >= 70) return { bg: 'bg-sky-500/15', text: 'text-sky-400', border: 'border-sky-500/40' };
  if (overall >= 60) return { bg: 'bg-indigo-500/15', text: 'text-indigo-400', border: 'border-indigo-500/40' };
  return { bg: 'bg-zinc-500/15', text: 'text-zinc-400', border: 'border-zinc-500/40' };
}
