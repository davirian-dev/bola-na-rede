import { beforeAll, describe, expect, it } from 'vitest';
import type { Club, Player, PlayerCareerProfile } from '@/types/game';
import {
  applyMissionXp,
  attributeCap,
  nextAverageRating,
  progressPlayerAttributes,
} from '../progression';
import { expectedGoals, pickWeightedPlayer, poissonSample, simulateMatch } from '../quickSim';
import {
  applyManagerTraining,
  boardObjectiveFor,
  evaluateBoard,
  selectLineup,
  teamStrength,
  weeklyClubFinances,
} from '../managerEngine';
import {
  achievementValue,
  evaluateAchievements,
  LEGEND_CARDS,
  legacyPoints,
  unlockedLegendCards,
} from '../achievements';
import { INITIAL_TIERED_ACHIEVEMENTS } from '@/data/tieredAchievementsSeed';
import { evaluateCallUp, isUserNationalFixture } from '../nationalTeam';
import { dampFactor, frameDtScale, FrameClock } from '@/lib/frameClock';
import { calculateWeeklyWage } from '@/lib/calculations';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ATTRS = {
  pace: 60, dribbling: 60, tackling: 50, defending: 50, attacking: 60,
  finishing: 60, passing: 60, positioning: 60, heading: 55, crossing: 55,
  shooting: 60, jumping: 55, playmaker: 55, elasticity: 45,
};

function profile(overrides: Partial<PlayerCareerProfile> = {}): PlayerCareerProfile {
  return {
    id: 'player-user-1', name: 'Davi', nickname: 'Davi', age: 18, position: 'PE',
    style: 'velocista', clubId: 'agu', isYouthTeam: true, height: 178, weight: 74,
    preferredFoot: 'right', jerseyNumber: 11, specialties: [], careerLength: 12,
    matchSimSystem: 'instant', energyDrinksCount: 0, staff: {}, sponsors: [],
    attributes: { ...ATTRS }, overall: 60, potential: 88, energy: 100, morale: 80,
    weeklyWage: 1200, bankBalance: 5000, reputation: 15,
    relationshipManager: 70, relationshipFans: 60, relationshipFamily: 90,
    stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 6 },
    lifestyleAssets: [], trainingFocus: 'pace', trainingProgress: {},
    ...overrides,
  } as PlayerCareerProfile;
}

function npc(id: string, position: Player['position'], overall: number, extra: Partial<Player> = {}): Player {
  return {
    id, name: id, age: 24, position, attributes: { ...ATTRS }, overall,
    potential: overall + 4, energy: 90, morale: 75, marketValue: 1_000_000,
    wage: 10_000, contractWeeks: 52, isYouth: false, ...extra,
  } as Player;
}

function club(id: string, overall: number, division: Club['division'] = 'A'): Club {
  const positions: Player['position'][] = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'ATA', 'PE', 'MC', 'ATA'];
  const roster = positions.map((pos, i) => npc(`${id}-${i}`, pos, overall));
  return {
    id, name: id, shortName: id.slice(0, 3).toUpperCase(), primaryColor: '#000',
    secondaryColor: '#fff', division, reputation: 75, budget: 20_000_000,
    wageBudget: 1_000_000, stadiumName: 'Estádio', stadiumCapacity: 30000,
    stadiumLevel: 3, roster, youthRoster: [], lineup: roster.slice(0, 11).map((p) => p.id),
    rivalClubIds: ['rival'],
  } as Club;
}

describe('treino com acumulador fracionário (item 6)', () => {
  it('ritmo/passe de jovem sobem de verdade em poucas semanas (sem +0 eterno)', () => {
    let p = profile();
    for (let week = 0; week < 6; week++) {
      p = progressPlayerAttributes(p, 7.0).updatedProfile;
    }
    expect(p.attributes.pace).toBeGreaterThan(60);
    expect(p.attributes.dribbling).toBeGreaterThan(60);
    expect(p.trainingProgress?.pace).toBeGreaterThanOrEqual(0);
    expect(p.trainingProgress?.pace).toBeLessThan(1);
  });

  it('nota média da estreia é a própria nota, nunca 13+', () => {
    expect(nextAverageRating(6.0, 0, 8.4)).toBe(8.4);
    expect(nextAverageRating(8.4, 1, 6.4)).toBe(7.4);
    expect(nextAverageRating(9.9, 3, 10)).toBeLessThanOrEqual(10);
  });

  it('XP de missão vira progresso de treino', () => {
    let p = profile();
    for (let i = 0; i < 4; i++) p = applyMissionXp(p, 80);
    expect(p.attributes.pace).toBeGreaterThan(60);
  });

  it('potencial não é teto igual p/ tudo: foco especializa, fora do foco para antes', () => {
    expect(attributeCap(85, 'finishing', 'finishing')).toBe(89);
    expect(attributeCap(85, 'finishing', 'defending')).toBe(81);
  });

  it('lesão decrementa e cura', () => {
    const hurt = profile({ isInjured: true, injuryWeeks: 1 });
    const healed = progressPlayerAttributes(hurt).updatedProfile;
    expect(healed.isInjured).toBe(false);
    expect(healed.injuryWeeks).toBe(0);
  });
});

describe('simulação calibrada (item 8)', () => {
  it('iguais: mandante ~45%, empate ~27%, 0x0 existe, ~2,5 gols', () => {
    const random = rng(42);
    const { homeLambda, awayLambda } = expectedGoals(70, 70, 70, 70);
    let home = 0; let draw = 0; let nil = 0; let goals = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const h = poissonSample(homeLambda, random);
      const a = poissonSample(awayLambda, random);
      if (h > a) home++; else if (h === a) draw++;
      if (h === 0 && a === 0) nil++;
      goals += h + a;
    }
    expect(home / n).toBeGreaterThan(0.4);
    expect(home / n).toBeLessThan(0.5);
    expect(draw / n).toBeGreaterThan(0.22);
    expect(nil / n).toBeGreaterThan(0.05);
    expect(goals / n).toBeGreaterThan(2.2);
    expect(goals / n).toBeLessThan(2.9);
  });

  it('+10 OVR não é determinismo: vitória ~70%, zebra/empate vivos', () => {
    const random = rng(7);
    let homeWins = 0; let notWin = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const result = simulateMatch(club('forte', 80), club('fraco', 70), false, undefined, { rng: random });
      if (result.homeGoals > result.awayGoals) homeWins++; else notWin++;
    }
    expect(homeWins / n).toBeGreaterThan(0.6);
    expect(homeWins / n).toBeLessThan(0.8);
    expect(notWin / n).toBeGreaterThan(0.2);
  });

  it('autor ponderado: goleiro nunca marca, atacante marca mais que zagueiro', () => {
    const lineup = club('x', 75).roster.slice(0, 11);
    const random = rng(99);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 5000; i++) {
      const scorer = pickWeightedPlayer(lineup, { ATA: 10, PE: 7, PD: 7, MEI: 5, MC: 3, VOL: 1.4, LD: 1.1, LE: 1.1, ZAG: 0.8, GOL: 0 }, random);
      if (scorer) counts[scorer.position] = (counts[scorer.position] || 0) + 1;
    }
    expect(counts.GOL || 0).toBe(0);
    expect(counts.ATA).toBeGreaterThan((counts.ZAG || 0) * 4);
  });

  it('salário pagável na Série D e crescente com OVR', () => {
    expect(calculateWeeklyWage(58, false)).toBeLessThan(6000);
    expect(calculateWeeklyWage(78, false)).toBeGreaterThan(calculateWeeklyWage(65, false) * 3);
  });
});

describe('treinador importa (item 7)', () => {
  it('escalação respeita lineup e tira lesionado', () => {
    const c = club('mgr', 72);
    c.roster[9] = { ...c.roster[9], isInjured: true, injuryWeeks: 3 };
    const lineup = selectLineup(c);
    expect(lineup).toHaveLength(11);
    expect(lineup.some((p) => p.id === c.roster[9].id)).toBe(false);
    expect(lineup.some((p) => p.position === 'GOL')).toBe(true);
  });

  it('filosofia ofensiva ataca mais e defende menos; moral/entrosamento contam', () => {
    const c = club('mgr', 72);
    const lineup = selectLineup(c);
    const attacking = teamStrength(c, lineup, { clubId: 'mgr', philosophy: 'attacking', squadMorale: 90, entrosamento: 90, tacticalFamiliarity: 90 });
    const defensive = teamStrength(c, lineup, { clubId: 'mgr', philosophy: 'defensive', squadMorale: 40, entrosamento: 40, tacticalFamiliarity: 40 });
    expect(attacking.attack).toBeGreaterThan(defensive.attack + 2);
    expect(defensive.defense).toBeGreaterThan(attacking.defense);
    expect(attacking.effective).toBeGreaterThan(defensive.effective);
  });

  it('treino individual aplica XP e sobe atributo com o tempo', () => {
    let c = club('mgr', 65);
    c.roster = c.roster.map((p) => ({ ...p, age: 19 }));
    const focus = Object.fromEntries(c.roster.map((p) => [p.id, 'shooting']));
    let gained = 0;
    for (let week = 0; week < 8; week++) {
      const result = applyManagerTraining(c, focus, { ctLevel: 3, archetype: 'talent_developer' });
      c = result.club;
      gained += result.pointsGained;
    }
    expect(gained).toBeGreaterThan(0);
    expect(c.roster[9].attributes.finishing).toBeGreaterThan(60);
  });

  it('finanças semanais reais: bilheteria no mando, salários debitados, ledger acumula', () => {
    const c = club('mgr', 72);
    const manager = {
      id: 'm1', name: 'Prof', age: 45, archetype: 'strategist', philosophy: 'balanced',
      formation: '4-3-3', clubId: 'mgr', careerLength: 12, matchSimSystem: 'instant',
      reputation: 60, boardConfidence: 80, fansConfidence: 75, fanApproval: 75,
      scoutingLevel: 1, medicalLevel: 1,
      stats: { matchesPlayed: 0, wins: 0, draws: 0, losses: 0, titlesWon: 0 },
      stadiumUpgrades: { comfortLevel: 2, vipLevel: 1, marketingLevel: 2, ticketPrice: 60 },
    } as never;
    const home = weeklyClubFinances({ club: c, manager, seasonYear: 2026, playedHome: true, won: true });
    const away = weeklyClubFinances({ club: c, manager, seasonYear: 2026, playedHome: false, won: false });
    expect(home.breakdown.ticketRevenue).toBeGreaterThan(0);
    expect(away.breakdown.ticketRevenue).toBe(0);
    expect(home.breakdown.wages).toBeGreaterThan(0);
    expect(home.ledger.weeks).toBe(1);
    expect(home.budgetDelta).toBe(home.breakdown.net);
  });

  it('diretoria avisa e demite; objetivo depende da divisão/reputação', () => {
    const c = club('mgr', 65, 'D');
    expect(boardObjectiveFor(c).label).toMatch(/Série D/);
    const manager = {
      id: 'm1', name: 'Prof', clubId: 'mgr', boardConfidence: 30,
    } as never;
    const warned = evaluateBoard({ manager, club: c, position: 40, tableSize: 96, won: false, drew: false, week: 20, budget: 1_000_000 });
    expect(warned.boardConfidence).toBeLessThan(30);
    const doomed = evaluateBoard({
      manager: { ...(manager as object), boardConfidence: 14 } as never,
      club: c, position: 90, tableSize: 96, won: false, drew: false, week: 30, budget: -1_000_000,
    });
    expect(doomed.dismissed).toBe(true);
    expect(doomed.dismissedReason).toMatch(/demitiu/);
  });
});

describe('conquistas e cartas de lenda (item 10)', () => {
  const baseStats = {
    mode: 'player' as const, goals: 1, assists: 0, wins: 0, matchesPlayed: 1,
    hatTricks: 0, derbyPlayed: 0, derbyWins: 0, titles: 0,
    promotedToSenior: false, bestStreak: 1, bestInvincibleStreak: 1, versatility: 0,
  };

  it('hat-trick NÃO desbloqueia no 1º gol; clássico/título/promoção são os seus', () => {
    expect(achievementValue('ach-first-goal', baseStats)).toBe(1);
    expect(achievementValue('ach-hat-trick-hero', baseStats)).toBe(0);
    expect(achievementValue('ach-hat-trick-hero', { ...baseStats, hatTricks: 1 })).toBe(1);
    expect(achievementValue('ach-debut-derby', { ...baseStats, derbyPlayed: 1 })).toBe(1);
    expect(achievementValue('ach-championship-glory', { ...baseStats, titles: 1 })).toBe(1);
    expect(achievementValue('ach-pro-promotion', { ...baseStats, promotedToSenior: true })).toBe(1);
    expect(achievementValue('ach-invincible-8', { ...baseStats, bestInvincibleStreak: 8 })).toBe(8);
  });

  it('desbloqueio falso antigo de hat-trick é corrigido se não resgatado', () => {
    const corrupted = INITIAL_TIERED_ACHIEVEMENTS.map((a) =>
      a.id === 'ach-hat-trick-hero' ? { ...a, currentValue: 5, unlocked: true } : a);
    const fixed = evaluateAchievements(corrupted, baseStats);
    const hat = fixed.find((a) => a.id === 'ach-hat-trick-hero');
    expect(hat?.currentValue).toBe(0);
    expect(hat?.unlocked).toBe(false);
  });

  it('cartas: 161 lendas, sem preço, desbloqueio por legado crescente', () => {
    expect(LEGEND_CARDS).toHaveLength(161);
    expect(LEGEND_CARDS.every((c) => !('price' in c))).toBe(true);
    expect(LEGEND_CARDS[0].legacyPointsRequired).toBeLessThan(LEGEND_CARDS[160].legacyPointsRequired);
    expect(unlockedLegendCards(0)).toHaveLength(0);
    expect(unlockedLegendCards(2000)).toHaveLength(161);
    const points = legacyPoints({ ...baseStats, goals: 20, assists: 10, titles: 1, matchesPlayed: 60 });
    expect(points).toBeGreaterThan(300);
    expect(unlockedLegendCards(points).length).toBeGreaterThan(10);
  });
});

describe('mobile delta-time e seleção (itens 9-10)', () => {
  it('120Hz anda metade do passo de 60Hz; salto de aba é limitado', () => {
    expect(frameDtScale(1000, 1000 + 1000 / 120)).toBeCloseTo(0.5, 2);
    expect(frameDtScale(1000, 1000 + 1000 / 60)).toBeCloseTo(1, 2);
    expect(frameDtScale(1000, 6000)).toBeLessThanOrEqual(3.01);
    const clock = new FrameClock();
    expect(clock.tick(0)).toBe(1);
    expect(clock.tick(1000 / 120)).toBeCloseTo(0.5, 2);
    expect(dampFactor(0.25, 0.5)).toBeLessThan(0.25);
    expect(dampFactor(0.25, 2)).toBeGreaterThan(0.25);
  });

  it('convocação por desempenho e fixture da seleção reconhecido', () => {
    const weak = profile({ isYouthTeam: false, age: 24, overall: 68 });
    expect(evaluateCallUp(weak).eligible).toBe(false);
    const star = profile({
      isYouthTeam: false, age: 24, overall: 82, reputation: 70,
      stats: { matchesPlayed: 30, goals: 12, assists: 5, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7.4 },
      nationalTeam: { status: 'senior', caps: 0, goals: 0, assists: 0, trophies: [], isCurrentlyCalledUp: true },
    });
    expect(evaluateCallUp(star).eligible).toBe(true);
    expect(isUserNationalFixture(
      { id: 'f1', week: 8, competition: 'selecoes', homeClubId: 'brasil', awayClubId: 'argentina', isPlayed: false },
      star,
    )).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Store: nova carreira sem herança + semana do treinador/jogador
// ---------------------------------------------------------------------------
const memoryStorage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => memoryStorage.get(k) ?? null,
  setItem: (k: string, v: string) => void memoryStorage.set(k, v),
  removeItem: (k: string) => void memoryStorage.delete(k),
};

let useGameStore: typeof import('@/store/gameStore').useGameStore;
beforeAll(async () => {
  ({ useGameStore } = await import('@/store/gameStore'));
  (useGameStore as unknown as { persist: { setOptions: (o: unknown) => void } }).persist.setOptions({
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });
}, 60_000);

describe('store Onda B', () => {
  it('nova carreira não herda troféus/notícias/cartas/jogador da anterior', () => {
    useGameStore.setState({
      trophies: [{ id: 't1', title: 'Campeão 2025', seasonYear: 2025, category: 'league', awardedTo: 'Antigo' }],
      unlockedLegendCardIds: ['legend-pele'],
      equippedLegendCardId: 'legend-pele',
      seasonYear: 2030,
      currentWeek: 30,
    });
    useGameStore.getState().startPlayerCareer({ name: 'Novo', age: 17, position: 'ATA', clubId: 'brasil_pel' });
    const s = useGameStore.getState();
    expect(s.trophies).toHaveLength(0);
    expect(s.unlockedLegendCardIds).toHaveLength(0);
    expect(s.equippedLegendCardId).toBeUndefined();
    expect(s.seasonYear).toBe(2026);
    expect(s.currentWeek).toBe(1);
    expect(s.newsFeed).toHaveLength(1);
    const userPlayers = Object.values(s.clubs).flatMap((c) => [...c.roster, ...c.youthRoster])
      .filter((p) => p.id.startsWith('player-user-'));
    expect(userPlayers).toHaveLength(1);
    expect(userPlayers[0].id).toBe(s.playerProfile?.id);
    // foco inicial pela posição (ATA = finalização)
    expect(s.playerProfile?.trainingFocus).toBe('finishing');
  }, 60_000);

  it('semana do treinador: finanças no caixa, treino XP e diretoria reagem', () => {
    useGameStore.getState().startManagerCareer({
      name: 'Prof Teste', age: 45, philosophy: 'attacking', formation: '4-3-3', clubId: 'brasil_pel',
    });
    let s = useGameStore.getState();
    expect(s.managerProfile?.financeLedger?.weeks).toBe(0);
    expect(s.managerProfile?.boardObjective).toBeTruthy();
    const clubId = s.managerProfile!.clubId;
    const budgetBefore = s.clubs[clubId].budget;
    // foco de treino em todo o elenco
    const focus = Object.fromEntries(s.clubs[clubId].roster.map((p) => [p.id, 'shooting']));
    useGameStore.setState({
      managerProfile: {
        ...s.managerProfile!,
        trainingUpgrades: { ctLevel: 3, medicalLevel: 1, playerFocus: focus },
      },
    });
    useGameStore.getState().advanceWeek(undefined, { silent: true });
    s = useGameStore.getState();
    expect(s.managerProfile?.financeLedger?.weeks).toBe(1);
    expect(s.managerProfile?.financeLedger?.wages).toBeGreaterThan(0);
    expect(s.clubs[clubId].budget).not.toBe(budgetBefore);
    expect(s.managerProfile?.stats.matchesPlayed).toBe(1);
    const trained = s.clubs[clubId].roster.some((p) => (p.trainingProgress?.finishing || 0) > 0 || p.attributes.finishing > 60);
    expect(trained).toBe(true);
  }, 60_000);

  it('equipar carta bloqueada recusa; desbloqueada equipa', () => {
    const card = LEGEND_CARDS[0];
    expect(useGameStore.getState().equipLegendCard(card.id).success).toBe(false);
    useGameStore.setState({ unlockedLegendCardIds: [card.id] });
    expect(useGameStore.getState().equipLegendCard(card.id).success).toBe(true);
    expect(useGameStore.getState().equippedLegendCardId).toBe(card.id);
  });
});
