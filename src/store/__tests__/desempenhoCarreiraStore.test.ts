import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { useGameStore as UseGameStore } from '../gameStore';
import type { Club, PlayerCareerProfile } from '@/types/game';

// A store persiste em localStorage; no ambiente node, stub em memória.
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

function profile(): PlayerCareerProfile {
  return {
    id: 'player-user-1', name: 'Davi', nickname: 'Davi', age: 18, position: 'ATA',
    style: 'artilheiro', clubId: 'agu', isYouthTeam: true, height: 178, weight: 74,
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
    currentWeek: 2,
    seasonYear: 2026,
    isGuest: true,
    clubs: {
      agu: {
        id: 'agu', name: 'agu', shortName: 'AGU', primaryColor: '#000', secondaryColor: '#fff',
        division: 'D', reputation: 40, budget: 1_000_000, wageBudget: 100_000,
        stadiumName: 'E', stadiumCapacity: 5000, stadiumLevel: 1, roster: [], youthRoster: [],
      } as Club,
    },
    playerProfile: profile(),
    managerProfile: undefined,
    onlineStats: undefined,
    newsFeed: [],
  });
});

describe('desempenho→carreira na store', () => {
  it('altinha excelente treina controle/drible + reputação + moral, 1x/semana', () => {
    const store = useGameStore.getState();
    const res = store.applyFreestyleResult({
      sessionId: 'alt-1', score: 9000, bestChain: 8, tricks: 20, shells: 2, mode: 'altinha',
    });
    expect(res.success).toBe(true);
    expect(res.message).toContain('excelente');
    const p = useGameStore.getState().playerProfile!;
    // Progresso fracionário no atributo do modo (drible), não só concha.
    expect(p.trainingProgress?.dribbling ?? 0).toBeGreaterThan(0);
    expect(p.reputation).toBe(16);
    // Moral: +2 do treino +3 do excelente.
    expect(p.morale).toBe(85);
    expect(p.trainingGainsThisWeek).toBe(1);

    // Repetir na mesma semana: recorde/concha valem, carreira não farma.
    const again = store.applyFreestyleResult({
      sessionId: 'alt-2', score: 12000, bestChain: 14, tricks: 30, shells: 2, mode: 'altinha',
    });
    expect(again.message).toContain('já resgatada');
    const p2 = useGameStore.getState().playerProfile!;
    expect(p2.reputation).toBe(16);
    expect(p2.morale).toBe(85);
    expect(p2.trainingGainsThisWeek).toBe(1);
  });

  it('equilíbrio treina posicionamento; sessão fraca não treina nada', () => {
    const store = useGameStore.getState();
    const weak = store.applyFreestyleResult({
      sessionId: 'eq-0', score: 500, bestChain: 1, tricks: 3, shells: 0, mode: 'equilibrio',
    });
    expect(weak.success).toBe(true);
    expect(useGameStore.getState().playerProfile!.trainingProgress?.positioning ?? 0).toBe(0);
    expect(useGameStore.getState().playerProfile!.reputation).toBe(15);

    const strong = store.applyFreestyleResult({
      sessionId: 'eq-1', score: 8000, bestChain: 7, tricks: 15, shells: 1, mode: 'equilibrio',
    });
    expect(strong.message).toContain('equilíbrio e postura');
    const p = useGameStore.getState().playerProfile!;
    expect(p.trainingProgress?.positioning ?? 0).toBeGreaterThan(0);
    expect(p.trainingProgress?.dribbling ?? 0).toBe(0);
  });

  it('arena: vitória paga treina drible pelo pool; teto semanal para o farm', () => {
    const store = useGameStore.getState();
    const first = store.recordOnlineMatchResult('win', 'Rival', 'Rival FC', '3 x 1', 1200);
    expect(first.reward).toBeGreaterThan(0);
    expect(first.trainingMessage).toContain('dribbling');
    let p = useGameStore.getState().playerProfile!;
    expect(p.trainingProgress?.dribbling ?? 0).toBeGreaterThan(0);
    expect(p.trainingGainsThisWeek).toBe(1);

    store.recordOnlineMatchResult('win', 'Rival', 'Rival FC', '3 x 1', 1200);
    store.recordOnlineMatchResult('win', 'Rival', 'Rival FC', '3 x 1', 1200);
    p = useGameStore.getState().playerProfile!;
    expect(p.trainingGainsThisWeek).toBe(3); // pool semanal cheio

    // 4ª vitória: teto da Arena + pool cheio = sem moeda, sem treino novo.
    const fourth = store.recordOnlineMatchResult('win', 'Rival', 'Rival FC', '3 x 1', 1200);
    expect(fourth.reward).toBe(0);
    expect(fourth.trainingMessage).toBe('');
    expect(useGameStore.getState().playerProfile!.trainingGainsThisWeek).toBe(3);
  });
});
