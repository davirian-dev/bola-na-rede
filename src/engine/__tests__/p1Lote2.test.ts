import { describe, expect, it } from 'vitest';
import { careerDistribution } from '@/engine/careerBalance';
import { finishFreestyle, shellsForScore } from '@/engine/freestyle';
import { progressPlayerAttributes } from '@/engine/progression';
import type { PlayerCareerProfile } from '@/types/game';

describe('P1 lote2 balanceamento', () => {
  it('MC/VOL sem teto próprio: pico mediano alinhado às outras posições', () => {
    const dist = careerDistribution('silent', 128);
    const by = new Map<string, number[]>();
    for (const r of dist.runs) by.set(r.position, [...(by.get(r.position) || []), r.peakOverall]);
    const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
    for (const pos of ['MC', 'VOL']) {
      expect(median(by.get(pos)!), pos).toBeGreaterThanOrEqual(80);
    }
    const all = [...by.values()].map(median);
    expect(Math.max(...all) - Math.min(...all)).toBeLessThanOrEqual(7);
  }, 120000);

  it('energia: semana normal recupera parte, descanso recupera mais', () => {
    const base = {
      age: 20, position: 'MC', potential: 88, reputation: 30, overall: 70,
      energy: 50, morale: 65, trainingFocus: 'passing', isYouthTeam: false,
      isInjured: false, weeklyWage: 5000,
      attributes: {
        pace: 65, dribbling: 68, tackling: 60, defending: 60, attacking: 65,
        finishing: 62, passing: 72, positioning: 66, heading: 58, crossing: 66,
        shooting: 64, jumping: 60, playmaker: 70, elasticity: 40, physical: 62,
      },
      trainingProgress: {},
      stats: { matchesPlayed: 10, averageRating: 7 },
    } as unknown as PlayerCareerProfile;
    const played = progressPlayerAttributes(base, 7, { playedMatch: true }).updatedProfile;
    expect(played.energy).toBe(64); // +14 natural; esforço cobra no fim do jogo
    const rest = progressPlayerAttributes({ ...base, trainingFocus: 'rest' }, undefined, { playedMatch: false }).updatedProfile;
    expect(rest.energy).toBe(85);
  });

  it('conchas: evento vencido paga +1, teto de sessão 4', () => {
    expect(shellsForScore(9000, true)).toBe(2);
    const won = finishFreestyle({ sessionId: 's1', mode: 'batalha', score: 9000, bestChain: 8, tricks: 20, finished: true, cpuScore: 8000 });
    expect(won.shells).toBe(3);
    const lost = finishFreestyle({ sessionId: 's2', mode: 'batalha', score: 9000, bestChain: 8, tricks: 20, finished: true, cpuScore: 10000 });
    expect(lost.shells).toBe(2);
    const great = finishFreestyle({ sessionId: 's3', mode: 'torneio', score: 15000, bestChain: 12, tricks: 30, finished: true, won: true });
    expect(great.shells).toBe(4);
  });
});
