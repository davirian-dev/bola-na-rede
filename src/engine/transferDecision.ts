// ==============================================================================
// Decisão automática de transferência NA SIMULAÇÃO de temporada inteira.
// Jogando semana a semana a escolha é do Davi (modal). No "simular ano" ele
// delegou: o jogador aceita salto de divisão/reputação ou salário muito
// maior, recusa troca lateral/rebaixamento. Sem isso o simulado nunca saía
// do clube inicial (resíduo da simulação completa de 18/12/2026).
// ==============================================================================

import type { Division } from '@/types/game';
import { divisionRank } from '@/engine/economyRules';

export interface SimulatedTransferInput {
  mode: 'player' | 'manager';
  currentDivision?: Division | string;
  currentReputation: number;
  targetDivision?: Division | string;
  targetReputation: number;
  currentWage?: number;
  wageOffer?: number;
  isYouthTeam?: boolean;
}

export interface SimulatedTransferDecision {
  accept: boolean;
  reason: string;
}

export function decideSimulatedTransfer(input: SimulatedTransferInput): SimulatedTransferDecision {
  const divJump = divisionRank((input.targetDivision || 'D') as Division) - divisionRank((input.currentDivision || 'D') as Division);
  const repJump = input.targetReputation - input.currentReputation;

  if (input.mode === 'manager') {
    if (divJump > 0 || repJump >= 8) {
      return { accept: true, reason: 'salto de divisão/reputação no comando' };
    }
    return { accept: false, reason: 'troca lateral não vale largar o projeto' };
  }

  // Base recebendo proposta de profissional: aceita, é a promoção.
  if (input.isYouthTeam) {
    return { accept: true, reason: 'promoção da base pro profissional' };
  }
  if (divJump > 0) return { accept: true, reason: 'subiu de divisão' };
  if (divJump < 0) return { accept: false, reason: 'não desce de divisão' };
  if (repJump >= 6) return { accept: true, reason: 'clube maior, mais vitrine' };

  const wage = input.currentWage || 0;
  const offer = input.wageOffer || 0;
  if (wage > 0 && offer >= wage * 1.5 && repJump >= -2) {
    return { accept: true, reason: 'salário muito maior sem perder nível' };
  }
  return { accept: false, reason: 'troca lateral sem ganho claro' };
}
