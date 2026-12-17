import { describe, expect, it } from 'vitest';
import {
  checkClubInterest,
  checkManagerBuy,
  checkManagerSell,
  checkSponsorEligibility,
  clubMinOverallForInterest,
  isTransferWindowOpen,
  offeredWageFor,
  resolveStartingClub,
  sponsorWeeklyIncome,
  TRAINING_WEEKLY_GAIN_LIMIT,
  trainingAttributeCap,
} from '../economyRules';
import { SPONSOR_OFFERS } from '@/data/nssCatalogSeed';
import type { Club, Player } from '@/types/game';

function makeClub(overrides: Partial<Club> = {}): Club {
  return {
    id: 'club-a',
    name: 'Clube A',
    shortName: 'CLA',
    primaryColor: '#000',
    secondaryColor: '#fff',
    division: 'D',
    reputation: 50,
    budget: 5_000_000,
    wageBudget: 100_000,
    stadiumName: 'Estádio',
    stadiumCapacity: 5000,
    stadiumLevel: 1,
    roster: [],
    youthRoster: [],
    ...overrides,
  } as Club;
}

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'p1',
    name: 'Craque',
    age: 25,
    position: 'ATA',
    attributes: {} as Player['attributes'],
    overall: 80,
    potential: 85,
    energy: 100,
    morale: 80,
    marketValue: 10_000_000,
    wage: 30_000,
    contractWeeks: 48,
    isYouth: false,
    ...overrides,
  } as Player;
}

describe('patrocínios: exclusividade, requisito e balanceamento', () => {
  it('iniciante (salário R$1.200, rep 15) só acessa a marca de entrada', () => {
    const rookie = { reputation: 15, overall: 55, sponsors: [] };
    const eligible = SPONSOR_OFFERS.filter((o) => checkSponsorEligibility(o, rookie).ok);
    expect(eligible.map((o) => o.id)).toEqual(['spon_guarana']);
    expect(eligible[0].weeklyPay).toBeLessThan(1200);
  });

  it('não assina dois da mesma categoria nem soma os 8 contratos', () => {
    const star = { reputation: 100, overall: 95, sponsors: [] as typeof SPONSOR_OFFERS };
    for (const offer of SPONSOR_OFFERS) {
      if (checkSponsorEligibility(offer, star).ok) star.sponsors.push(offer);
    }
    // 1 energy + 1 apparel + 1 lifestyle
    expect(star.sponsors).toHaveLength(3);
    const weekly = sponsorWeeklyIncome(star.sponsors, 0);
    expect(weekly).toBeLessThan(10_000); // era R$ 58.900/sem
  });

  it('save antigo com 8 contratos só recebe o maior de cada categoria', () => {
    const legacy = SPONSOR_OFFERS.map((o) => ({
      ...o,
      weeklyPay: { spon_guarana: 1200, spon_betano: 3500, spon_pixbet: 4200, spon_redbull: 6000, spon_itau: 7500, spon_emirates: 12000, spon_spotify: 9500, spon_mastercard: 15000 }[o.id]!,
      goalBonus: 0,
    }));
    // energy 6000 + apparel 3500 + lifestyle 15000
    expect(sponsorWeeklyIncome(legacy, 0)).toBe(24_500);
  });
});

describe('sondagem de transferência: janela, interesse e salário', () => {
  it('janela só nas semanas 1–6 e 22–26', () => {
    expect([1, 6, 22, 26].every(isTransferWindowOpen)).toBe(true);
    expect([7, 21, 27, 48].some(isTransferWindowOpen)).toBe(false);
  });

  it('gigante europeu não sonda OVR baixo nem seleção contrata', () => {
    const real = makeClub({ id: 'rma', name: 'Real Madrid', division: 'LALIGA', reputation: 95 });
    expect(clubMinOverallForInterest(real)).toBeGreaterThanOrEqual(80);
    expect(checkClubInterest(real, { overall: 55, weeklyWage: 1200 }).interested).toBe(false);
    expect(checkClubInterest(real, { overall: 88, weeklyWage: 5000 }).interested).toBe(true);
    const selecao = makeClub({ division: 'SELECOES', isNationalTeam: true });
    expect(checkClubInterest(selecao, { overall: 95, weeklyWage: 1200 }).interested).toBe(false);
  });

  it('salário oferecido sobe no máximo 45% e respeita o teto do clube', () => {
    const serieD = makeClub({ division: 'D' });
    for (let i = 0; i < 50; i++) {
      const offered = offeredWageFor(serieD, 1200);
      expect(offered).toBeGreaterThan(1200);
      expect(offered).toBeLessThanOrEqual(1200 * 1.45 + 1);
    }
    // Quem já ganha acima do teto da Série D não recebe proposta dela.
    expect(checkClubInterest(serieD, { overall: 70, weeklyWage: 20_000 }).interested).toBe(false);
  });
});

describe('treino em minigame: limite e teto', () => {
  it('limite semanal pequeno e teto ligado ao potencial', () => {
    expect(TRAINING_WEEKLY_GAIN_LIMIT).toBeLessThanOrEqual(3);
    expect(trainingAttributeCap(70)).toBe(75);
    expect(trainingAttributeCap(99)).toBe(99);
  });
});

describe('mercado do treinador: recusa, janela e tetos', () => {
  const buyer = makeClub({ id: 'buyer', division: 'A', wageBudget: 1_000_000, budget: 50_000_000 });
  const seller = makeClub({ id: 'seller', division: 'A' });
  const star = makePlayer();

  it('proposta R$ 0 / abaixo de 80% do valor é recusada', () => {
    expect(checkManagerBuy({ buyer, seller, player: star, fee: 0, week: 2 }).ok).toBe(false);
    expect(checkManagerBuy({ buyer, seller, player: star, fee: 7_000_000, week: 2 }).ok).toBe(false);
    expect(checkManagerBuy({ buyer, seller, player: star, fee: 8_000_000, week: 2 }).ok).toBe(true);
  });

  it('fora da janela não compra nem vende', () => {
    expect(checkManagerBuy({ buyer, seller, player: star, fee: 10_000_000, week: 10 }).ok).toBe(false);
    const myClub = makeClub({ roster: Array.from({ length: 20 }, (_, i) => makePlayer({ id: `x${i}` })) });
    expect(checkManagerSell({ club: myClub, player: star, fee: 10_000_000, week: 10 }).ok).toBe(false);
  });

  it('agente livre exige luvas e não renasce depois de assinar', () => {
    const free = makePlayer({ id: 'free-1', marketValue: 0, wage: 45_000 });
    expect(checkManagerBuy({ buyer, seller: null, player: free, fee: 0, week: 2 }).ok).toBe(false);
    expect(checkManagerBuy({ buyer, seller: null, player: free, fee: 90_000, week: 2 }).ok).toBe(true);
    expect(
      checkManagerBuy({ buyer, seller: null, player: free, fee: 90_000, week: 2, alreadySignedFreeAgent: true }).ok
    ).toBe(false);
  });

  it('teto de elenco e teto salarial individual', () => {
    const full = makeClub({
      id: 'buyer',
      division: 'A',
      wageBudget: 1_000_000,
      budget: 50_000_000,
      roster: Array.from({ length: 30 }, (_, i) => makePlayer({ id: `y${i}` })),
    });
    expect(checkManagerBuy({ buyer: full, seller, player: star, fee: 10_000_000, week: 2 }).ok).toBe(false);
    const poor = makeClub({ id: 'buyer', division: 'D', wageBudget: 90_000, budget: 50_000_000 });
    expect(checkManagerBuy({ buyer: poor, seller, player: star, fee: 10_000_000, week: 2 }).ok).toBe(false);
  });

  it('venda acima do teto de mercado é recusada (sem dinheiro infinito)', () => {
    const myClub = makeClub({ roster: Array.from({ length: 20 }, (_, i) => makePlayer({ id: `z${i}` })) });
    expect(checkManagerSell({ club: myClub, player: star, fee: 100_000_000, week: 2 }).ok).toBe(false);
    expect(checkManagerSell({ club: myClub, player: star, fee: 10_000_000, week: 2 }).ok).toBe(true);
  });
});

describe('gate free/pro do clube inicial', () => {
  const clubs = {
    rma: makeClub({ id: 'rma', name: 'Real Madrid', division: 'LALIGA' }),
    agu: makeClub({ id: 'agu', name: 'Águia', division: 'D' }),
    fla: makeClub({ id: 'fla', name: 'Flamengo', division: 'A' }),
  };
  it('free buscando Real Madrid cai para a Série D; pro mantém a escolha', () => {
    expect(resolveStartingClub(clubs, 'rma', 'free')?.division).toBe('D');
    expect(resolveStartingClub(clubs, 'fla', 'free')?.division).toBe('D');
    expect(resolveStartingClub(clubs, 'rma', 'pro')?.id).toBe('rma');
    expect(resolveStartingClub(clubs, 'agu', 'free')?.id).toBe('agu');
  });
});
