import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { useGameStore as UseGameStore } from '../gameStore';
import { sanitizeImportedState, parseSaveFile, serializeSaveFile } from '../saveFile';
import { freestyleDailyObjective } from '@/engine/modosLoop';
import { DESAFIO_SCENARIOS } from '@/engine/desafios';
import { PRICING, PRO_MONTHLY_LABEL, PRO_LIFETIME_LABEL } from '@/lib/pricing';
import { looksIncognitoQuota } from '@/lib/incognito';
import type { Club, Player, PlayerCareerProfile } from '@/types/game';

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

function club(id: string, division: Club['division'], roster: Player[] = []): Club {
  return {
    id, name: id, shortName: id.slice(0, 3).toUpperCase(),
    primaryColor: '#000000', secondaryColor: '#ffffff', division, reputation: 60,
    budget: 50_000_000, wageBudget: 1_000_000, stadiumName: 'E',
    stadiumCapacity: 5000, stadiumLevel: 1, roster, youthRoster: [],
  } as Club;
}

function npc(id: string, overall = 75): Player {
  return {
    id, name: id, age: 25, position: 'ATA',
    attributes: { pace: 70, dribbling: 70, tackling: 50, defending: 50, attacking: 75, finishing: 75, passing: 70, positioning: 75, heading: 60, crossing: 65, shooting: 75, jumping: 60, playmaker: 65, elasticity: 50 },
    overall, potential: overall + 3, energy: 100, morale: 80,
    marketValue: 10_000_000, wage: 20_000, contractWeeks: 48, isYouth: false,
  } as Player;
}

function profile(): PlayerCareerProfile {
  return {
    id: 'player-user-1', name: 'Davi', nickname: 'Davi', age: 18, position: 'ATA',
    style: 'artilheiro', clubId: 'agu', isYouthTeam: false, height: 178, weight: 74,
    preferredFoot: 'right', jerseyNumber: 9, specialties: [], careerLength: 12,
    matchSimSystem: 'instant', energyDrinksCount: 0, staff: {}, sponsors: [],
    attributes: { pace: 60, dribbling: 60, tackling: 45, defending: 45, attacking: 60, finishing: 60, passing: 60, positioning: 60, heading: 55, crossing: 55, shooting: 60, jumping: 55, playmaker: 55, elasticity: 45 },
    overall: 58, potential: 85, energy: 100, morale: 80, weeklyWage: 1200,
    bankBalance: 5000, reputation: 15, relationshipManager: 70,
    relationshipFans: 60, relationshipFamily: 90,
    stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 6 },
    lifestyleAssets: [],
  } as PlayerCareerProfile;
}

beforeEach(() => {
  useGameStore.setState({
    mode: 'player',
    planTier: 'free',
    currentWeek: 2,
    seasonYear: 2026,
    isGuest: true,
    clubs: {
      agu: club('agu', 'D', [npc('agu-1', 55), npc('agu-2', 56)]),
      fla: club('fla', 'A', [npc('fla-star', 85)]),
    },
    playerProfile: profile(),
    managerProfile: undefined,
    pendingTransferOffer: undefined,
    pendingDilemma: null,
    signedFreeAgentIds: [],
    newsFeed: [],
    allFixtures: [],
  });
});

describe('auditoria 21/12/2026 — regressões', () => {
  it('(1) Modo Jogador não compra nem vende pelo clube', () => {
    const store = useGameStore.getState();
    const star = store.clubs.fla.roster[0];
    expect(store.buyPlayerForClub('agu', star, 10_000_000).success).toBe(false);
    expect(store.sellPlayerFromClub('agu', 'agu-1', 1_000_000).success).toBe(false);
    const s = useGameStore.getState();
    expect(s.clubs.fla.roster.some((p) => p.id === star.id)).toBe(true);
    expect(s.clubs.agu.roster).toHaveLength(2);
    expect(s.clubs.agu.budget).toBe(50_000_000);
  });

  it('(1) Treinador só negocia pelo clube que comanda', () => {
    useGameStore.setState({
      mode: 'manager',
      managerProfile: { clubId: 'agu', name: 'Prof' } as never,
    });
    const star = useGameStore.getState().clubs.fla.roster[0];
    expect(useGameStore.getState().buyPlayerForClub('fla', star, 10_000_000).success).toBe(false);
    expect(useGameStore.getState().sellPlayerFromClub('fla', star.id, 1_000_000).success).toBe(false);
    expect(useGameStore.getState().buyPlayerForClub('agu', star, 10_000_000).success).toBe(true);
  });

  it('(2) semanas vazias agrupam até a semana do jogo, sem pular o jogo', () => {
    const fixture = {
      id: 'f1', week: 6, homeClubId: 'agu', awayClubId: 'fla',
      division: 'D', competition: 'brasileirao', isPlayed: false,
    };
    useGameStore.setState({ currentWeek: 2, allFixtures: [fixture] as never });
    // Sem dilema/proposta aleatória no caminho: o agrupamento para neles
    // de propósito, então o teste fixa o RNG fora das faixas de evento.
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const res = useGameStore.getState().advanceToNextMatchWeek();
    expect(res.weeksAdvanced).toBe(4);
    expect(useGameStore.getState().currentWeek).toBe(6);
    // Já é semana de jogo: não avança.
    expect(useGameStore.getState().advanceToNextMatchWeek().weeksAdvanced).toBe(0);
    expect(useGameStore.getState().currentWeek).toBe(6);
    vi.restoreAllMocks();
  });

  it('(3) objetivo freestyle promete no máximo o teto da sessão (3)', () => {
    for (let d = 1; d <= 31; d += 1) {
      expect(freestyleDailyObjective(`2026-12-${d}`).rewardShells).toBeLessThanOrEqual(3);
    }
  });

  it('(5) heurística de aba anônima por cota', () => {
    expect(looksIncognitoQuota(120 * 1024 * 1024)).toBe(true);
    expect(looksIncognitoQuota(10 * 1024 * 1024 * 1024)).toBe(false);
    expect(looksIncognitoQuota(undefined)).toBe(false);
  });

  it('(7) preços numa fonte só', () => {
    expect(PRICING.proMonthlyBRL).toBe(4.9);
    expect(PRICING.proLifetimeBRL).toBe(9.9);
    expect(PRO_MONTHLY_LABEL).toBe('R$ 4,90');
    expect(PRO_LIFETIME_LABEL).toBe('R$ 9,90');
  });

  it('(9) import saneado: tetos, cores, __proto__, planTier inválido', () => {
    const dirty = JSON.parse(`{
      "planTier": "superpro", "generation": 999,
      "playerProfile": {"name": "${'x'.repeat(200)}", "clubId": "agu", "overall": 999, "bankBalance": 999999999999},
      "clubs": {"agu": {"id": "agu", "name": "A", "budget": 999999999999, "primaryColor": "red;evil", "roster": [{"id":"p1","name":"P","overall":500,"marketValue":999999999999}]}},
      "__proto__": {"polluted": true}
    }`);
    const clean = sanitizeImportedState(dirty);
    expect(clean.planTier).toBe('free');
    expect(clean.generation).toBe(20);
    const p = clean.playerProfile as Record<string, unknown>;
    expect(p.overall).toBe(99);
    expect((p.name as string).length).toBe(60);
    const agu = (clean.clubs as Record<string, Record<string, unknown>>).agu;
    expect(agu.primaryColor).toBe('#10b981');
    expect(agu.budget).toBe(2_000_000_000);
    expect((agu.roster as Record<string, unknown>[])[0].overall).toBe(99);
    expect(Object.prototype).not.toHaveProperty('polluted');
    expect(Object.prototype.hasOwnProperty.call(clean, '__proto__')).toBe(false);
  });

  it('(9) pacote comunitário não injeta budget/cor inválida nem id perigoso', () => {
    useGameStore.setState({ planTier: 'pro' }); // Editor é PRO (P0 21/12)
    const res = useGameStore.getState().importCommunityPack({
      id: 'x', title: 't', author: 'a', description: 'd', version: '1', updatedAt: '',
      clubs: [{
        ...club('__proto__', 'A'), name: 'Evil',
      }, {
        ...club('novo', 'D'), name: 'Novo FC', budget: 999_999_999_999,
        primaryColor: 'javascript:evil', roster: [{ ...npc('n1'), overall: 500 }],
      }],
    } as never);
    expect(res.success).toBe(true);
    const s = useGameStore.getState();
    expect(s.clubs.novo.budget).toBe(2_000_000_000);
    expect(s.clubs.novo.primaryColor).toBe('#10b981');
    expect(s.clubs.novo.roster[0].overall).toBe(99);
    expect(Object.prototype).not.toHaveProperty('polluted');
  });

  it('(P0-6) Editor free não edita, importa nem exporta; PRO sim', () => {
    const store = useGameStore.getState(); // beforeEach: planTier free
    store.updateClub('agu', { name: 'Hackeado' });
    store.updatePlayer('agu', 'agu-1', false, { name: 'Hackeado' });
    expect(useGameStore.getState().clubs.agu.name).toBe('agu');
    expect(useGameStore.getState().clubs.agu.roster[0].name).toBe('agu-1');
    expect(store.exportCommunityPack('t', 'a', 'd')).toBeNull();
    const imp = store.importCommunityPack({
      id: 'x', title: 't', author: 'a', description: 'd', version: '1', updatedAt: '',
      clubs: [club('novo2', 'D')],
    } as never);
    expect(imp.success).toBe(false);
    expect(useGameStore.getState().clubs.novo2).toBeUndefined();

    useGameStore.setState({ planTier: 'pro' });
    const pro = useGameStore.getState();
    pro.updateClub('agu', { name: 'Águia Editada' });
    expect(useGameStore.getState().clubs.agu.name).toBe('Águia Editada');
    expect(pro.exportCommunityPack('t', 'a', 'd')?.clubs.length).toBeGreaterThan(0);
  });

  it('(11) rótulo de dificuldade bate com a chance estimada', () => {
    for (const sc of DESAFIO_SCENARIOS) {
      const band = sc.winRateEstimate >= 45 ? 'Fácil'
        : sc.winRateEstimate >= 25 ? 'Médio'
          : sc.winRateEstimate >= 12 ? 'Difícil' : 'Lendário';
      expect(sc.difficulty, sc.id).toBe(band);
    }
  });

  it('save exportado continua importável (não quebra save legítimo)', () => {
    const state = {
      mode: 'player', seasonYear: 2026, currentWeek: 3, generation: 1,
      clubs: { agu: club('agu', 'D', [npc('agu-1')]) },
      leagues: {}, allFixtures: [], playerProfile: profile(), trophies: [], newsFeed: [],
    };
    const parsed = parseSaveFile(serializeSaveFile(state as never));
    expect(parsed.ok).toBe(true);
  });
});
