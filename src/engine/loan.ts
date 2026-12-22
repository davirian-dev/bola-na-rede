// ==============================================================================
// BOLA NA REDE: EMPRÉSTIMO DE JOGADOR (src/engine/loan.ts)
// ==============================================================================
// Lógica pura do empréstimo no Modo Treinador: o clube do treinador traz um
// atleta de outro clube por 1 temporada (52 semanas), pagando uma taxa de
// empréstimo ao clube dono e assumindo 100% do salário semanal enquanto o
// atleta estiver no elenco (a folha semanal sai do roster — ver
// weeklyClubFinances em managerEngine). Ao fim do prazo o atleta volta
// automaticamente pro clube dono (returnExpiredLoans, chamado no
// advanceWeek da store antes da simulação da semana).
//
// Os campos loanFromClubId/loanUntilWeek são opcionais e só existem no
// atleta emprestado: save antigo (sem os campos) segue válido, e atleta sem
// os campos é atleta definitivo. loanUntilWeek é semana ABSOLUTA
// (absoluteWeek de economyRules), pra atravessar a virada de temporada sem
// ambiguidade.

import type { Club, Player } from '@/types/game';
import {
  absoluteWeek,
  isTransferWindowOpen,
  MAX_SQUAD_SIZE,
  MIN_SQUAD_SIZE,
} from './economyRules';

/** Atleta com marca de empréstimo (campos ausentes = definitivo/save antigo). */
export type LoanedPlayer = Player & {
  /** Clube dono do passe; presente só enquanto emprestado. */
  loanFromClubId?: string;
  /** Semana absoluta em que o empréstimo acaba e o atleta volta. */
  loanUntilWeek?: number;
};

/** Duração fixa do empréstimo: 1 temporada = 52 semanas. */
export const LOAN_DURATION_WEEKS = 52;

/** Taxa de empréstimo: 10% do valor de mercado, paga ao clube dono. */
export const LOAN_FEE_RATIO = 0.1;

export function isOnLoan(player: Player): player is LoanedPlayer {
  const loaned = player as LoanedPlayer;
  return Boolean(loaned.loanFromClubId) && typeof loaned.loanUntilWeek === 'number';
}

/** Taxa do empréstimo; piso de 2 semanas de salário (valor 0 não empresta craque de graça). */
export function loanFeeFor(player: Pick<Player, 'marketValue' | 'wage'>): number {
  const byValue = Math.round(Math.max(0, player.marketValue || 0) * LOAN_FEE_RATIO);
  const floor = Math.max(0, player.wage || 0) * 2;
  return Math.max(byValue, floor);
}

export interface LoanQuote {
  ok: boolean;
  message: string;
  /** Taxa paga uma vez ao clube dono, na assinatura. */
  fee: number;
  /** Salário semanal durante o empréstimo — quem paga é o clube que recebe. */
  weeklyWage: number;
  wagePayer: 'borrower';
  durationWeeks: number;
  /** Semana absoluta do retorno automático. */
  loanUntilWeek: number;
}

/**
 * Cotação/validação do empréstimo. `player` deve ser o registro canônico do
 * elenco do clube dono (nunca valores vindos da UI), igual ao checkManagerBuy.
 * Agente livre não tem dono: não empresta, contrata (buyPlayerForClub).
 */
export function loanQuote(params: {
  borrower: Club;
  lender: Club | null;
  player: Player;
  week: number;
  seasonYear: number;
}): LoanQuote {
  const { borrower, lender, player, week, seasonYear } = params;
  const fee = loanFeeFor(player);
  const base: LoanQuote = {
    ok: false,
    message: '',
    fee,
    weeklyWage: Math.max(0, player.wage || 0),
    wagePayer: 'borrower',
    durationWeeks: LOAN_DURATION_WEEKS,
    loanUntilWeek: absoluteWeek(seasonYear, week) + LOAN_DURATION_WEEKS,
  };
  const refuse = (message: string): LoanQuote => ({ ...base, message });

  if (!isTransferWindowOpen(week)) {
    return refuse('Janela de transferências fechada. Janelas: semanas 1–6 e 22–26.');
  }
  if (!lender) {
    return refuse('Agente livre não se empresta: sem clube dono, é contratação definitiva (botão Contratar).');
  }
  if (lender.id === borrower.id) {
    return refuse('O jogador já pertence ao seu clube.');
  }
  if (isOnLoan(player)) {
    return refuse(`${player.name} já está emprestado e volta ao clube dono no fim do prazo.`);
  }
  if ((borrower.roster || []).some((p) => p.id === player.id)) {
    return refuse('O jogador já está no seu elenco.');
  }
  if ((borrower.roster || []).length >= MAX_SQUAD_SIZE) {
    return refuse(`Elenco no teto de ${MAX_SQUAD_SIZE} atletas. Venda alguém antes de trazer reforço.`);
  }
  // Clube dono não fica abaixo do mínimo profissional emprestando titular;
  // atleta da base (youthRoster) não conta pra esse piso.
  if (!player.isYouth && (lender.roster || []).length <= MIN_SQUAD_SIZE) {
    return refuse(`O ${lender.name} não empresta: ficaria com ${MIN_SQUAD_SIZE} ou menos atletas no elenco profissional.`);
  }
  // Mesmos tetos salariais da compra: folha projetada ≤115% do orçamento
  // salarial e salário individual ≤30% dele — empréstimo não fura o fair-play.
  const currentWageBill = (borrower.roster || []).reduce((acc, p) => acc + (p.wage || 0), 0);
  const wageBillCap = Math.round((borrower.wageBudget || 0) * 1.15);
  if (wageBillCap > 0 && currentWageBill + base.weeklyWage > wageBillCap) {
    return refuse(
      `Folha salarial estourada: R$ ${(currentWageBill + base.weeklyWage).toLocaleString('pt-BR')}/semana passaria do teto de R$ ${wageBillCap.toLocaleString('pt-BR')} da diretoria.`,
    );
  }
  const wageCap = Math.max(8000, Math.round((borrower.wageBudget || 0) * 0.3));
  if (base.weeklyWage > wageCap) {
    return refuse(
      `Salário de R$ ${base.weeklyWage.toLocaleString('pt-BR')}/semana acima do teto salarial do clube (R$ ${wageCap.toLocaleString('pt-BR')}).`,
    );
  }
  if (borrower.budget < fee) {
    return refuse(
      `Orçamento insuficiente para a taxa de empréstimo! Você precisa de R$ ${fee.toLocaleString('pt-BR')} e o clube tem R$ ${borrower.budget.toLocaleString('pt-BR')}.`,
    );
  }
  return {
    ...base,
    ok: true,
    message: `Empréstimo de ${player.name} por ${LOAN_DURATION_WEEKS} semanas: taxa de R$ ${fee.toLocaleString('pt-BR')} ao ${lender.name}, salário de R$ ${base.weeklyWage.toLocaleString('pt-BR')}/semana por conta do ${borrower.name} e retorno automático ao fim do prazo.`,
  };
}

export interface LoanAcceptResult {
  borrower: Club;
  lender: Club;
  player: LoanedPlayer;
}

/**
 * Aplica o empréstimo já cotado/aprovado: atleta sai do clube dono (sem
 * clone), entra no elenco de quem recebe marcado como emprestado, taxa sai
 * do caixa de quem recebe e entra no caixa do dono. Puro: não muta a entrada.
 */
export function loanAccept(params: {
  borrower: Club;
  lender: Club;
  player: Player;
  quote: LoanQuote;
}): LoanAcceptResult {
  const { borrower, lender, player, quote } = params;
  const loanedPlayer: LoanedPlayer = {
    ...player,
    isYouth: false,
    loanFromClubId: lender.id,
    loanUntilWeek: quote.loanUntilWeek,
  };
  return {
    player: loanedPlayer,
    borrower: {
      ...borrower,
      budget: borrower.budget - quote.fee,
      roster: [...(borrower.roster || []), loanedPlayer],
    },
    lender: {
      ...lender,
      budget: lender.budget + quote.fee,
      roster: (lender.roster || []).filter((p) => p.id !== player.id),
      youthRoster: (lender.youthRoster || []).filter((p) => p.id !== player.id),
      lineup: (lender.lineup || []).filter((id) => id !== player.id),
    },
  };
}

export interface LoanReturn {
  playerId: string;
  playerName: string;
  fromClubId: string;
  fromClubName: string;
  toClubId: string;
  toClubName: string;
}

/**
 * Retorno automático: todo atleta emprestado cujo prazo venceu volta pro
 * clube dono (elenco profissional, sem a marca de empréstimo) e sai do
 * elenco/escalação de quem o recebeu. Se o clube dono não existe mais no
 * save, a marca é limpa e o atleta fica definitivo onde está (nunca some).
 * Sem retorno vencido, devolve o MESMO objeto clubs (custo zero por semana).
 */
export function returnExpiredLoans(
  clubs: Record<string, Club>,
  seasonYear: number,
  week: number,
): { clubs: Record<string, Club>; returns: LoanReturn[] } {
  const now = absoluteWeek(seasonYear, week);
  let next: Record<string, Club> | null = null;
  const returns: LoanReturn[] = [];

  for (const club of Object.values(clubs)) {
    const expired = (club.roster || []).filter(
      (p): p is LoanedPlayer => isOnLoan(p) && (p.loanUntilWeek as number) <= now,
    );
    if (expired.length === 0) continue;
    next ??= { ...clubs };
    const expiredIds = new Set(expired.map((p) => p.id));
    const currentBorrower = next[club.id] ?? club;
    next[club.id] = {
      ...currentBorrower,
      roster: (currentBorrower.roster || []).filter((p) => !expiredIds.has(p.id)),
      lineup: (currentBorrower.lineup || []).filter((id) => !expiredIds.has(id)),
    };
    for (const player of expired) {
      const lender = next[player.loanFromClubId as string] ?? clubs[player.loanFromClubId as string];
      const { loanFromClubId: _from, loanUntilWeek: _until, ...rest } = player;
      const returned: Player = { ...rest, isYouth: false };
      if (lender) {
        next[lender.id] = {
          ...lender,
          roster: [...(lender.roster || []), returned],
        };
        returns.push({
          playerId: player.id,
          playerName: player.name,
          fromClubId: club.id,
          fromClubName: club.name,
          toClubId: lender.id,
          toClubName: lender.name,
        });
      } else {
        // Dono sumiu do save: fica definitivo no clube atual, sem sumir.
        const holder = next[club.id];
        next[club.id] = { ...holder, roster: [...(holder.roster || []), returned] };
      }
    }
  }

  return { clubs: next ?? clubs, returns };
}
