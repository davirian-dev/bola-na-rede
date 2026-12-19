// ==============================================================================
// BOLA NA REDE: FORMAÇÕES COORDENADAS (src/engine/formationEngine.ts)
// Prancheta, escalação e partida falam a mesma língua: a formação define as
// 11 vagas, quem joga fora de posição perde OVR efetivo de verdade na força
// do time, e formação × formação tem pedra-papel-tesoura com bônus de
// confronto na partida (teto anti-hierarquia: encaixe ajuda, não decide).
// ==============================================================================

import type { Club, Player, TacticalFormation } from '@/types/game';
import { getFormationRoles, positionPenaltyValue } from './positionEngine';

export const ALL_FORMATIONS: TacticalFormation[] = [
  '4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '5-3-2', '4-1-4-1',
];

export const FORMATION_LABEL: Record<TacticalFormation, string> = {
  '4-3-3': '4-3-3 Largura e pressão',
  '4-4-2': '4-4-2 Linhas compactas',
  '3-5-2': '3-5-2 Superioridade no meio',
  '4-2-3-1': '4-2-3-1 Controle e camisa 10',
  '5-3-2': '5-3-2 Retranca e contra-ataque',
  '4-1-4-1': '4-1-4-1 Equilíbrio e amplitude',
};

/**
 * Pedra-papel-tesoura das formações (ciclo de 6): cada uma vence as duas
 * seguintes do ciclo, perde das duas anteriores e empata com a oposta.
 * Leitura de futebol: largura abre bloco, bloco trava meio povoado,
 * meio povoado sufoca ponta isolado.
 */
const CYCLE: TacticalFormation[] = ['4-3-3', '5-3-2', '4-4-2', '3-5-2', '4-1-4-1', '4-2-3-1'];

export interface FormationMatchup {
  /** Bônus de força efetiva p/ o primeiro time (-0,8 · 0 · +0,8). */
  bonus: number;
  verdict: 'vantagem' | 'desvantagem' | 'neutro';
  label: string;
}

export function formationMatchup(
  mine: TacticalFormation,
  theirs: TacticalFormation,
): FormationMatchup {
  const i = CYCLE.indexOf(mine);
  const j = CYCLE.indexOf(theirs);
  const diff = ((j - i) % 6 + 6) % 6; // 1-2: eu venço · 4-5: eu perco · 0/3: neutro
  if (diff === 1 || diff === 2) {
    return {
      bonus: 0.8,
      verdict: 'vantagem',
      label: `${mine} encaixa contra ${theirs}: +0,8 de força no confronto`,
    };
  }
  if (diff === 4 || diff === 5) {
    return {
      bonus: -0.8,
      verdict: 'desvantagem',
      label: `${theirs} encaixa contra ${mine}: -0,8 de força no confronto`,
    };
  }
  return { bonus: 0, verdict: 'neutro', label: `${mine} × ${theirs}: confronto neutro` };
}

export function formationsBeatenBy(formation: TacticalFormation): TacticalFormation[] {
  return ALL_FORMATIONS.filter((f) => formationMatchup(formation, f).verdict === 'vantagem');
}

export function formationsThatBeat(formation: TacticalFormation): TacticalFormation[] {
  return ALL_FORMATIONS.filter((f) => formationMatchup(formation, f).verdict === 'desvantagem');
}

/** Formação vigente do clube (treinador-usuário manda no clube dele). */
export function formationOfClub(
  club: Club,
  manager?: { clubId: string; formation?: string },
): TacticalFormation {
  const candidate = manager && manager.clubId === club.id
    ? manager.formation
    : club.tactics?.formation;
  return (ALL_FORMATIONS as string[]).includes(candidate || '')
    ? (candidate as TacticalFormation)
    : '4-3-3';
}

export interface SlotAssignment {
  player: Player;
  role: string;
  penalty: number;
  effectiveOverall: number;
}

/**
 * Encaixa os 11 nas vagas da formação pelo melhor OVR efetivo (fora de
 * posição perde). Ordem do retorno = ordem das vagas da prancheta.
 */
export function assignLineupToFormation(
  lineup: Player[],
  formation: TacticalFormation,
): SlotAssignment[] {
  const roles = getFormationRoles(formation);
  // Caminho rápido (simulação de temporada): XI já ordenado pelas vagas
  // (selectLineup/prancheta) com encaixe bom não precisa de busca global.
  if (lineup.length === roles.length) {
    const byIndex = lineup.map((player, i) => ({
      player,
      role: roles[i],
      penalty: positionPenaltyValue(player.position, roles[i]),
    }));
    if (byIndex.every((a) => a.penalty <= 4)) {
      return byIndex.map((a) => ({ ...a, effectiveOverall: Math.max(35, a.player.overall - a.penalty) }));
    }
  }
  const remaining = [...lineup];
  const assignments: (SlotAssignment | null)[] = roles.map(() => null);
  const assignBest = (slotIndex: number) => {
    let bestIdx = -1;
    let bestScore = -Infinity;
    remaining.forEach((player, idx) => {
      const penalty = positionPenaltyValue(player.position, roles[slotIndex]);
      const score = (player.overall - penalty) * 100 - penalty * 15;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    if (bestIdx < 0) return;
    const [player] = remaining.splice(bestIdx, 1);
    const penalty = positionPenaltyValue(player.position, roles[slotIndex]);
    assignments[slotIndex] = {
      player,
      role: roles[slotIndex],
      penalty,
      effectiveOverall: Math.max(35, player.overall - penalty),
    };
  };
  assignBest(0);
  while (assignments.some((a) => a === null) && remaining.length) {
    let targetSlot = -1;
    let worstBestPenalty = -1;
    roles.forEach((role, slotIndex) => {
      if (assignments[slotIndex]) return;
      let bestPenalty = Infinity;
      for (const p of remaining) {
        bestPenalty = Math.min(bestPenalty, positionPenaltyValue(p.position, role));
      }
      if (bestPenalty > worstBestPenalty) {
        worstBestPenalty = bestPenalty;
        targetSlot = slotIndex;
      }
    });
    if (targetSlot < 0) break;
    assignBest(targetSlot);
  }
  return assignments.filter((a): a is SlotAssignment => a !== null);
}

/** Penalidade média fora de posição do XI na formação (0 = todo mundo em casa). */
export function lineupPositionPenalty(lineup: Player[], formation: TacticalFormation): number {
  const assignments = assignLineupToFormation(lineup, formation);
  if (!assignments.length) return 0;
  return Number(
    (assignments.reduce((acc, a) => acc + a.penalty, 0) / assignments.length).toFixed(2),
  );
}
