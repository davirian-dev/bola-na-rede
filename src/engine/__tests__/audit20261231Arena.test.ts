import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { arenaCareerReward } from '../modosLoop';
import { getCanvasPointerCoords } from '@/lib/minigameCanvas';
import type { useGameStore as UseGameStore } from '@/store/gameStore';

const memoryStorage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => memoryStorage.get(k) ?? null,
  setItem: (k: string, v: string) => void memoryStorage.set(k, v),
  removeItem: (k: string) => void memoryStorage.delete(k),
};

let useGameStore: typeof UseGameStore;
beforeAll(async () => {
  ({ useGameStore } = await import('@/store/gameStore'));
  (useGameStore as unknown as { persist: { setOptions: (o: unknown) => void } }).persist.setOptions({
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });
}, 60_000);

describe('Auditoria 2026-12-31 — Arena X1 & Minigames', () => {
  it('teto semanal da Arena X1 zera moral/torcida após 3 vitórias, guarda visitante sem perfil e evita NaN no canvas', () => {
    const cappedPlayer = arenaCareerReward({ result: 'win', mode: 'player', rewardsThisWeek: 3, winStreak: 5 });
    expect(cappedPlayer.morale).toBe(0);
    const cappedManager = arenaCareerReward({ result: 'win', mode: 'manager', rewardsThisWeek: 3, winStreak: 5 });
    expect(cappedManager.fanApproval).toBe(0);

    useGameStore.setState({
      mode: 'player',
      playerProfile: undefined,
      managerProfile: undefined,
      currentWeek: 5,
      seasonYear: 2026,
      onlineStats: {
        elo: 1200, division: 'Prata', wins: 0, losses: 0, draws: 0, matchHistory: [],
        rewardsThisWeek: 0, rewardWeek: 5, rewardSeasonYear: 2026,
      },
    });
    const res = useGameStore.getState().recordOnlineMatchResult('win', 'Rival', 'Clube', '3 x 1', 1200);
    expect(res.reward).toBe(0);
    expect(useGameStore.getState().onlineStats?.rewardsThisWeek).toBe(0);

    const coords = getCanvasPointerCoords(
      { width: 400, height: 340, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) } as HTMLCanvasElement,
      50,
      50,
    );
    expect(Number.isNaN(coords.x)).toBe(false);
    expect(Number.isNaN(coords.y)).toBe(false);
  });

  it('PhaserPitchMinigame usa worldX/worldY, setBounds, cancela timers de chute e faz dirty-check no update', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/match/PhaserPitchMinigame.tsx'), 'utf8');
    expect(src).toContain('pointer.worldX');
    expect(src).toContain('pointer.worldY');
    expect(src).toContain('this.physics.world.setBounds(0, 0, WIDTH, HEIGHT)');
    expect(src).toContain('shotTimeoutEvent');
    expect(src).toContain('lastOffsideState');
  });

  it('NSSPenaltyMinigame e OnlinePvPArena corrigem watchdog, re-cobrança em clutch, cleanup de timers e copy de empate/ELO', () => {
    const penSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/game/NSSPenaltyMinigame.tsx'), 'utf8');
    expect(penSrc).toMatch(/useShotWatchdog\([\s\S]*?inPlay\s*=\s*false[\s\S]*?onMiss\?\.\(\)/);
    expect(penSrc).toContain("mode !== 'match_clutch'");

    const arenaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/online/OnlinePvPArena.tsx'), 'utf8');
    expect(arenaSrc).toContain('clearTimeout');
    expect(arenaSrc).not.toContain('+35 ELO');
    expect(arenaSrc).toContain("result === 'draw'");
    expect(arenaSrc).toContain('opponentOverall={currentOpponent.overall}');
    expect(arenaSrc).toContain('scheduleTimeout');
    expect((arenaSrc.match(/\bsetTimeout\(/g) || []).length).toBe(1);
    expect(arenaSrc).toContain('Acertou o canto');
  });
});
