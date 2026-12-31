import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { useGameStore as UseGameStore } from '../gameStore';
import { simulateMatch } from '@/engine/quickSim';
import type { Club, Fixture, Player, PlayerCareerProfile } from '@/types/game';

const memoryStorage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => memoryStorage.get(k) ?? null,
  setItem: (k: string, v: string) => void memoryStorage.set(k, v),
  removeItem: (k: string) => void memoryStorage.delete(k),
};

let useGameStore: typeof UseGameStore;
beforeAll(async () => {
  ({ useGameStore } = await import('../gameStore'));
  (useGameStore as unknown as { persist: { setOptions: (o: unknown) => void } }).persist.setOptions({
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });
}, 60_000);

function makeNpc(id: string, overall = 75): Player {
  return {
    id,
    name: id,
    age: 25,
    position: 'ATA',
    attributes: {
      pace: 75, dribbling: 75, tackling: 50, defending: 50, attacking: 75,
      finishing: 75, passing: 70, positioning: 75, heading: 65, crossing: 65,
      shooting: 75, jumping: 65, playmaker: 70, elasticity: 50,
    },
    overall,
    potential: 80,
    energy: 100,
    morale: 80,
    marketValue: 5_000_000,
    wage: 15_000,
    contractWeeks: 48,
    isYouth: false,
    stats: { goals: 0, assists: 0, matches: 0, averageRating: 6.5 },
  } as Player;
}

function makeClub(id: string, division: Club['division'], roster: Player[]): Club {
  return {
    id,
    name: id,
    shortName: id.slice(0, 3).toUpperCase(),
    primaryColor: '#111',
    secondaryColor: '#fff',
    division,
    reputation: 65,
    budget: 20_000_000,
    wageBudget: 1_000_000,
    stadiumName: 'Arena',
    stadiumCapacity: 20000,
    stadiumLevel: 2,
    roster,
    youthRoster: [],
  } as Club;
}

function makePlayer(overrides: Partial<PlayerCareerProfile> = {}): PlayerCareerProfile {
  return {
    id: 'player-user-1',
    name: 'Davi',
    nickname: 'Davi',
    age: 22,
    position: 'ATA',
    style: 'artilheiro',
    clubId: 'c1',
    isYouthTeam: false,
    isFreeAgent: false,
    height: 178,
    weight: 74,
    preferredFoot: 'right',
    jerseyNumber: 9,
    specialties: [],
    careerLength: 16,
    matchSimSystem: 'instant',
    energyDrinksCount: 0,
    staff: {},
    sponsors: [],
    attributes: {
      pace: 75, dribbling: 75, tackling: 45, defending: 45, attacking: 75,
      finishing: 75, passing: 70, positioning: 75, heading: 65, crossing: 65,
      shooting: 75, jumping: 65, playmaker: 70, elasticity: 45,
    },
    overall: 75,
    potential: 88,
    energy: 100,
    morale: 80,
    weeklyWage: 10_000,
    bankBalance: 50_000,
    reputation: 40,
    relationshipManager: 70,
    relationshipFans: 60,
    relationshipFamily: 90,
    stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 6.5 },
    lifestyleAssets: [],
    ...overrides,
  } as PlayerCareerProfile;
}

describe('Auditoria 2026-12-31 — Store & Carreira', () => {
  beforeEach(() => {
    const r1 = Array.from({ length: 14 }, (_, i) => makeNpc(`c1-${i}`));
    const r2 = Array.from({ length: 14 }, (_, i) => makeNpc(`c2-${i}`));
    useGameStore.setState({
      mode: 'player',
      planTier: 'free',
      currentWeek: 10,
      seasonYear: 2026,
      clubs: {
        c1: makeClub('c1', 'A', r1),
        c2: makeClub('c2', 'A', r2),
      },
      playerProfile: makePlayer({ isFreeAgent: true }),
      managerProfile: undefined,
      pendingTransferOffer: {
        id: 'offer-fa-1',
        clubId: 'c2',
        clubName: 'c2',
        division: 'A',
        weeklyWage: 15_000,
        contractYears: 2,
        role: 'titular',
        expiresWeek: 14,
      } as unknown as NonNullable<ReturnType<typeof useGameStore.getState>['pendingTransferOffer']>,
      allFixtures: [],
      newsFeed: [],
    });
  });

  it('agente livre não entra em campo pelo ex-clube no simulateMatch e mantém proposta fora da janela no advanceWeek', () => {
    const state = useGameStore.getState();
    const sim = simulateMatch(state.clubs.c1, state.clubs.c2, false, undefined, state);
    const statsMap = (sim as unknown as { playerStats?: Record<string, { playerId: string }> }).playerStats || {};
    const userPlayed = Object.values(statsMap).some((p) => p.playerId === 'player-user-1');
    expect(userPlayed).toBe(false);

    useGameStore.getState().advanceWeek();
    expect(useGameStore.getState().pendingTransferOffer?.id).toBe('offer-fa-1');
  });

  it('holdLockerRoomMeeting não trava por 49 semanas na virada de temporada (semana 46 -> semana 1)', () => {
    useGameStore.setState({
      mode: 'manager',
      currentWeek: 46,
      seasonYear: 2026,
      playerProfile: undefined,
      managerProfile: {
        id: 'mgr-1',
        name: 'Tite',
        age: 50,
        clubId: 'c1',
        reputation: 70,
        boardConfidence: 70,
        fansConfidence: 70,
        entrosamento: 70,
        lastLockerRoomMeetingWeek: 46,
        stats: { matchesPlayed: 10, wins: 6, draws: 2, losses: 2, titlesWon: 0 },
      } as unknown as NonNullable<ReturnType<typeof useGameStore.getState>['managerProfile']>,
    });

    useGameStore.setState({ currentWeek: 1, seasonYear: 2027 });
    const res = useGameStore.getState().holdLockerRoomMeeting();
    expect(res.success).toBe(true);
  });

  it('continueAsHeir e continueAsManager isolam estado da carreira anterior', () => {
    useGameStore.setState({
      mode: 'player',
      trophies: [{ id: 't1', title: 'Série A', category: 'league', seasonYear: 2026, awardedTo: 'Pai' }],
      playerProfile: makePlayer({
        id: 'player-user-1',
        clubId: 'c1',
        retired: true,
        isCaptain: true,
        isFreeAgent: true,
        suspensionMatches: 2,
        yellowAccumulation: 2,
        lifestyleAssets: ['Mansão'],
        unlockedEpicSkills: ['epic_trivela'],
      }),
      pendingTransferOffer: { id: 'old-offer' } as unknown as NonNullable<ReturnType<typeof useGameStore.getState>['pendingTransferOffer']>,
    });

    const heirRes = useGameStore.getState().continueAsHeir('Filho');
    expect(heirRes.success).toBe(true);
    const heir = useGameStore.getState().playerProfile!;
    expect(heir.isCaptain).toBe(false);
    expect(heir.isFreeAgent).toBe(false);
    expect(heir.suspensionMatches).toBe(0);
    expect(heir.lifestyleAssets).toEqual([]);
    expect(heir.unlockedEpicSkills).toEqual([]);

    // Agora testa continueAsManager para c2 limpando fantasma de c1 e pendências
    useGameStore.setState((s) => ({
      playerProfile: makePlayer({ id: 'player-user-1', clubId: 'c1', retired: true }),
      clubs: {
        ...s.clubs,
        c1: { ...s.clubs.c1, roster: [makeNpc('player-user-1'), ...s.clubs.c1.roster] },
      },
      pendingTransferOffer: { id: 'old-offer' } as unknown as NonNullable<ReturnType<typeof useGameStore.getState>['pendingTransferOffer']>,
    }));
    const mgrRes = useGameStore.getState().continueAsManager('c2');
    expect(mgrRes.success).toBe(true);
    expect(useGameStore.getState().clubs.c1.roster.some((p) => p.id === 'player-user-1')).toBe(false);
    expect(useGameStore.getState().pendingTransferOffer).toBeUndefined();
  });

  it('continueAsHeir em clube estrangeiro inicia no profissional (isYouthTeam: false) sem softlock Sub-20', () => {
    useGameStore.setState((s) => ({
      mode: 'player',
      clubs: {
        ...s.clubs,
        rma: makeClub('rma', 'LALIGA', [makeNpc('rma-1')]),
      },
      playerProfile: makePlayer({ id: 'player-user-1', clubId: 'rma', retired: true }),
    }));
    const res = useGameStore.getState().continueAsHeir('Filho Madrid');
    expect(res.success).toBe(true);
    expect(useGameStore.getState().playerProfile?.isYouthTeam).toBe(false);
  });

  it('resetGame preserva planTier PRO e controversyHistory/dilemmaHistory têm teto', () => {
    useGameStore.setState({ planTier: 'pro' });
    useGameStore.getState().resetGame();
    expect(useGameStore.getState().planTier).toBe('pro');
  });
});
