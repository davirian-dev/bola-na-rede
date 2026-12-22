// Rescisão de contrato e negociação salarial (modo jogador) — lógica pura.
// Causa raiz do resíduo do playtest: não existia sair do clube; a tela de
// transferências do jogador era o mercado do treinador. Aqui ficam as regras
// testáveis; a store só aplica o resultado.

import { clubWageCap } from './economyRules';
import type { Division } from '@/types/game';

export interface RescissionQuote {
  /** Multa paga pelo atleta (0 se contrato vencido/curto). */
  fine: number;
  weeksRemaining: number;
  moraleDelta: number;
  boardDelta: number;
  fansDelta: number;
  reputationDelta: number;
  message: string;
}

/** Semanas de contrato assumidas p/ save antigo sem o campo (1 temporada). */
export const DEFAULT_CONTRACT_WEEKS = 48;

/**
 * Cotação da rescisão: multa = metade dos salários restantes, teto de
 * 26 semanas de salário (clube não prende o atleta pra sempre, mas sair
 * no meio do contrato custa). Consequência maior se a relação era boa
 * (torcida/diretoria se sentem traídas) e menor se já estava ruim.
 */
export function rescissionQuote(params: {
  weeklyWage: number;
  contractWeeksRemaining?: number;
  boardRelationship?: number;
  relationshipFans?: number;
  isYouthTeam?: boolean;
}): RescissionQuote {
  const weeks = Math.max(0, params.contractWeeksRemaining ?? DEFAULT_CONTRACT_WEEKS);
  const wage = Math.max(0, params.weeklyWage);
  const fine = params.isYouthTeam
    ? 0 // base: rescisão sem multa, o custo é moral/reputação
    : Math.round(Math.min(weeks, 52) * wage * 0.5);
  const board = params.boardRelationship ?? 60;
  const fans = params.relationshipFans ?? 60;
  const betrayal = board >= 70 || fans >= 70;
  return {
    fine,
    weeksRemaining: weeks,
    moraleDelta: -8,
    boardDelta: betrayal ? -25 : -15,
    fansDelta: betrayal ? -20 : -12,
    reputationDelta: -4,
    message: fine > 0
      ? `Multa rescisória de R$ ${fine.toLocaleString('pt-BR')} (${weeks} semanas de contrato restantes). Você fica agente livre: sem salário até assinar com outro clube, mas pode assinar a qualquer momento, mesmo fora da janela.`
      : 'Sem multa (base/contrato curto). Você fica agente livre: sem salário até assinar com outro clube, mas pode assinar a qualquer momento, mesmo fora da janela.',
  };
}

export interface NegotiationResult {
  accepted: boolean;
  /** Novo salário semanal se aceitou (ou o atual, se recusou). */
  weeklyWageOffer: number;
  message: string;
}

/**
 * Negociar salário: pede +15%. Clube aceita se couber no teto da divisão
 * e o OVR justificar (≥ mínimo da divisão + margem) ou na 1ª rodada com
 * sorte determinística via rng injetável. Recusa não mata a proposta:
 * o atleta ainda pode aceitar o valor original ou recusar tudo.
 * Máximo de 2 rodadas — depois o clube encerra a conversa salarial.
 */
export const MAX_NEGOTIATION_ROUNDS = 2;

export function negotiateWage(params: {
  currentOffer: number;
  division: Division;
  overall: number;
  minOverallForClub: number;
  roundsUsed: number;
  rng?: () => number;
}): NegotiationResult {
  const rng = params.rng ?? Math.random;
  if (params.roundsUsed >= MAX_NEGOTIATION_ROUNDS) {
    return {
      accepted: false,
      weeklyWageOffer: params.currentOffer,
      message: 'O clube encerrou a conversa salarial: é pegar ou largar a proposta atual.',
    };
  }
  const ask = Math.round(params.currentOffer * 1.15);
  const cap = clubWageCap({ division: params.division });
  if (ask > cap) {
    return {
      accepted: false,
      weeklyWageOffer: params.currentOffer,
      message: 'O clube diz que esse valor estoura o teto salarial dele. Proposta original segue na mesa.',
    };
  }
  const leverage = params.overall - params.minOverallForClub;
  const chance = Math.min(0.9, 0.35 + leverage * 0.06 - params.roundsUsed * 0.2);
  if (rng() < chance) {
    return {
      accepted: true,
      weeklyWageOffer: ask,
      message: `O clube topou: salário sobe para R$ ${ask.toLocaleString('pt-BR')}/semana.`,
    };
  }
  return {
    accepted: false,
    weeklyWageOffer: params.currentOffer,
    message: 'O clube não aumentou o salário desta vez. A proposta original segue na mesa.',
  };
}

/** Salário-base de agente livre por OVR (sem clube, sem salário atual). */
export function freeAgentBaseWage(overall: number): number {
  if (overall >= 85) return 120000;
  if (overall >= 78) return 45000;
  if (overall >= 70) return 15000;
  if (overall >= 62) return 5000;
  if (overall >= 55) return 2000;
  return 900;
}


export interface ContractExpiryOutcome {
  renewed: boolean;
  contractWeeks: number;
  weeklyWage: number;
  message: string;
}

/**
 * Fim de contrato do jogador: antes o contador zerava e nada acontecia
 * (salário eterno sem contrato). Clube renova quem rende perto/acima do
 * nível dele; abaixo, dispensa p/ agente livre — fracasso tem caminho e
 * recuperação (sondar proposta como agente livre), não softlock.
 */
export function contractExpiryOutcome(params: {
  overall: number;
  clubReputation: number;
  currentWage: number;
  averageRating: number;
  squadStatus?: string;
}): ContractExpiryOutcome {
  const clubLevel = 45 + params.clubReputation * 0.45; // rep 50≈68, rep 90≈86
  const performs = params.overall >= clubLevel - 6 || params.averageRating >= 7.0;
  if (performs) {
    const fair = Math.max(800, Math.round(900 * Math.exp((params.overall - 50) * 0.16) / 100) * 100);
    return {
      renewed: true,
      contractWeeks: params.overall >= 78 ? 144 : 96,
      weeklyWage: Math.max(params.currentWage, fair),
      message: 'Contrato renovado: o clube confia no teu rendimento.',
    };
  }
  return {
    renewed: false,
    contractWeeks: 0,
    weeklyWage: 0,
    message: 'Contrato encerrado sem renovação: você vira agente livre. Sonde propostas no Mercado da Bola p/ assinar com outro clube.',
  };
}
