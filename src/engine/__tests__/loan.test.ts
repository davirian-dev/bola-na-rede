import { describe, it, expect } from 'vitest';
import {
  LOAN_DURATION_WEEKS,
  isOnLoan,
  loanAccept,
  loanFeeFor,
  loanQuote,
  returnExpiredLoans,
  type LoanedPlayer,
} from '../loan';
import { absoluteWeek } from '../economyRules';
import type { Club, Player } from '@/types/game';

function makePlayer(over: Partial<Player> = {}): Player {
  return {
    id: 'p1',
    name: 'Craque Emprestado',
    age: 24,
    position: 'ATA',
    attributes: {
      pace: 80, dribbling: 80, tackling: 40, defending: 40, attacking: 85,
      finishing: 85, passing: 75, positioning: 82, heading: 70, crossing: 70,
      shooting: 84, jumping: 72, playmaker: 74, elasticity: 30,
    },
    overall: 82,
    potential: 88,
    energy: 90,
    morale: 80,
    marketValue: 10_000_000,
    wage: 50_000,
    contractWeeks: 96,
    isYouth: false,
    ...over,
  };
}

function makeClub(id: string, roster: Player[], over: Partial<Club> = {}): Club {
  return {
    id,
    name: `Clube ${id.toUpperCase()}`,
    shortName: id.toUpperCase(),
    primaryColor: '#111111',
    secondaryColor: '#ffffff',
    division: 'A',
    reputation: 70,
    budget: 20_000_000,
    wageBudget: 2_000_000,
    stadiumName: 'Arena',
    stadiumCapacity: 30000,
    stadiumLevel: 3,
    roster,
    youthRoster: [],
    lineup: roster.slice(0, 11).map((p) => p.id),
    ...over,
  };
}

const filler = (n: number, prefix: string) =>
  Array.from({ length: n }, (_, i) => makePlayer({ id: `${prefix}${i}`, name: `${prefix} ${i}`, wage: 1000, marketValue: 100_000 }));

describe('empréstimo: cotação', () => {
  it('taxa é 10% do valor de mercado, com piso de 2 salários', () => {
    expect(loanFeeFor(makePlayer())).toBe(1_000_000);
    expect(loanFeeFor(makePlayer({ marketValue: 0, wage: 3000 }))).toBe(6000);
    expect(loanFeeFor(makePlayer({ marketValue: 100_000, wage: 50_000 }))).toBe(100_000);
  });

  it('cotação válida: 52 semanas, salário de quem recebe, retorno absoluto', () => {
    const player = makePlayer();
    const borrower = makeClub('meu', filler(18, 'b'));
    const lender = makeClub('dono', [player, ...filler(17, 'l')]);
    const q = loanQuote({ borrower, lender, player, week: 2, seasonYear: 2026 });
    expect(q.ok).toBe(true);
    expect(q.fee).toBe(1_000_000);
    expect(q.weeklyWage).toBe(50_000);
    expect(q.wagePayer).toBe('borrower');
    expect(q.durationWeeks).toBe(LOAN_DURATION_WEEKS);
    expect(q.loanUntilWeek).toBe(absoluteWeek(2026, 2) + 52);
  });

  it('recusa fora da janela, agente livre, próprio clube e já emprestado', () => {
    const player = makePlayer();
    const borrower = makeClub('meu', filler(18, 'b'));
    const lender = makeClub('dono', [player, ...filler(17, 'l')]);
    expect(loanQuote({ borrower, lender, player, week: 10, seasonYear: 2026 }).ok).toBe(false);
    expect(loanQuote({ borrower, lender: null, player, week: 2, seasonYear: 2026 }).ok).toBe(false);
    expect(loanQuote({ borrower, lender: borrower, player, week: 2, seasonYear: 2026 }).ok).toBe(false);
    const already: LoanedPlayer = { ...player, loanFromClubId: 'outro', loanUntilWeek: absoluteWeek(2027, 2) };
    expect(loanQuote({ borrower, lender, player: already, week: 2, seasonYear: 2026 }).ok).toBe(false);
  });

  it('recusa sem orçamento pra taxa, elenco cheio e dono no piso de elenco', () => {
    const player = makePlayer();
    const lender = makeClub('dono', [player, ...filler(17, 'l')]);
    const broke = makeClub('meu', filler(18, 'b'), { budget: 500_000 });
    expect(loanQuote({ borrower: broke, lender, player, week: 2, seasonYear: 2026 }).ok).toBe(false);
    const full = makeClub('meu', filler(30, 'b'));
    expect(loanQuote({ borrower: full, lender, player, week: 2, seasonYear: 2026 }).ok).toBe(false);
    const thinLender = makeClub('dono', [player, ...filler(14, 'l')]); // 15 no profissional
    const borrower = makeClub('meu', filler(18, 'b'));
    expect(loanQuote({ borrower, lender: thinLender, player, week: 2, seasonYear: 2026 }).ok).toBe(false);
    // Atleta da base não esvazia o profissional do dono: empresta.
    const youth = makePlayer({ id: 'base1', isYouth: true });
    expect(loanQuote({ borrower, lender: thinLender, player: youth, week: 2, seasonYear: 2026 }).ok).toBe(true);
  });

  it('recusa salário acima do teto do clube que recebe', () => {
    const player = makePlayer({ wage: 900_000 });
    const borrower = makeClub('meu', filler(18, 'b'), { wageBudget: 1_000_000 });
    const lender = makeClub('dono', [player, ...filler(17, 'l')]);
    expect(loanQuote({ borrower, lender, player, week: 2, seasonYear: 2026 }).ok).toBe(false);
  });
});

describe('empréstimo: aceite e retorno automático', () => {
  it('aceite move sem clone, marca o atleta e transfere a taxa', () => {
    const player = makePlayer();
    const borrower = makeClub('meu', filler(18, 'b'));
    const lender = makeClub('dono', [player, ...filler(17, 'l')]);
    const quote = loanQuote({ borrower, lender, player, week: 2, seasonYear: 2026 });
    const result = loanAccept({ borrower, lender, player, quote });

    expect(result.lender.roster.some((p) => p.id === 'p1')).toBe(false);
    expect(result.lender.lineup).not.toContain('p1');
    expect(result.lender.budget).toBe(21_000_000);
    expect(result.borrower.budget).toBe(19_000_000);
    const moved = result.borrower.roster.find((p) => p.id === 'p1') as LoanedPlayer;
    expect(isOnLoan(moved)).toBe(true);
    expect(moved.loanFromClubId).toBe('dono');
    expect(moved.loanUntilWeek).toBe(absoluteWeek(2026, 2) + 52);
    // Entrada intacta (puro).
    expect(borrower.roster).toHaveLength(18);
    expect(lender.roster).toHaveLength(18);
  });

  it('volta sozinho no fim das 52 semanas, sem a marca, fora da escalação', () => {
    const player = makePlayer();
    const borrower = makeClub('meu', filler(18, 'b'));
    const lender = makeClub('dono', [player, ...filler(17, 'l')]);
    const quote = loanQuote({ borrower, lender, player, week: 2, seasonYear: 2026 });
    const accepted = loanAccept({ borrower, lender, player, quote });
    const clubs = {
      meu: { ...accepted.borrower, lineup: [...(accepted.borrower.lineup || []), 'p1'] },
      dono: accepted.lender,
    };

    // Antes do prazo: nada muda, mesmo objeto.
    const early = returnExpiredLoans(clubs, 2026, 30);
    expect(early.clubs).toBe(clubs);
    expect(early.returns).toHaveLength(0);

    // Semana absoluta do vencimento: 2026 sem.2 + 52 = 2027 sem.6 (48/ano).
    const done = returnExpiredLoans(clubs, 2027, 6);
    expect(done.returns).toHaveLength(1);
    expect(done.returns[0]).toMatchObject({ playerId: 'p1', fromClubId: 'meu', toClubId: 'dono' });
    expect(done.clubs.meu.roster.some((p) => p.id === 'p1')).toBe(false);
    expect(done.clubs.meu.lineup).not.toContain('p1');
    const back = done.clubs.dono.roster.find((p) => p.id === 'p1') as LoanedPlayer;
    expect(back).toBeDefined();
    expect(isOnLoan(back)).toBe(false);
    expect(back.loanFromClubId).toBeUndefined();
    expect(back.loanUntilWeek).toBeUndefined();
  });

  it('save antigo sem campos de empréstimo é definitivo e nunca é movido', () => {
    const clubs = {
      meu: makeClub('meu', filler(18, 'b')),
      dono: makeClub('dono', filler(18, 'l')),
    };
    const result = returnExpiredLoans(clubs, 2030, 40);
    expect(result.clubs).toBe(clubs);
    expect(result.returns).toHaveLength(0);
    expect(isOnLoan(makePlayer())).toBe(false);
  });

  it('dono sumiu do save: atleta fica definitivo onde está, sem sumir', () => {
    const loaned: LoanedPlayer = {
      ...makePlayer(),
      loanFromClubId: 'fantasma',
      loanUntilWeek: absoluteWeek(2026, 2),
    };
    const clubs = { meu: makeClub('meu', [loaned, ...filler(17, 'b')]) };
    const result = returnExpiredLoans(clubs, 2026, 3);
    const kept = result.clubs.meu.roster.find((p) => p.id === 'p1') as LoanedPlayer;
    expect(kept).toBeDefined();
    expect(isOnLoan(kept)).toBe(false);
    expect(result.returns).toHaveLength(0);
  });
});
