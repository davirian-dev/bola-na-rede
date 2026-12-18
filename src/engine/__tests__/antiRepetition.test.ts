import { describe, expect, it } from 'vitest';
import { generateFlashMissions, evaluateFlashMissions } from '@/engine/missionEngine';
import { getCommentary } from '@/engine/commentary';
import { pickLiveEventCategory } from '@/engine/liveMatchRules';
import { generateSpecialMatchEvent } from '@/engine/specialEventsEngine';
import { selectInterview } from '@/engine/careerStory';
import type { Club, Fixture, GameState } from '@/types/game';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('anti-repetição (playtest enjoo)', () => {
  it('missões não repetem o tipo da rodada anterior', () => {
    const rng = seeded(42);
    let recent: string[] = [];
    for (let week = 0; week < 30; week++) {
      const missions = generateFlashMissions('player', 'ATA', false, recent, rng);
      expect(missions).toHaveLength(2);
      for (const m of missions) expect(recent).not.toContain(m.type);
      recent = missions.map((m) => m.type);
    }
  });

  it('missões de treinador giram e avaliam de verdade', () => {
    const rng = seeded(7);
    let recent: string[] = [];
    const seen = new Set<string>();
    for (let week = 0; week < 30; week++) {
      const missions = generateFlashMissions('manager', 'ATA', week % 2 === 0, recent, rng);
      missions.forEach((m) => seen.add(m.type));
      recent = missions.map((m) => m.type);
    }
    expect(seen.size).toBeGreaterThanOrEqual(5);
    const fixture = {
      id: 'f1', homeClubId: 'meu', awayClubId: 'outro', homeGoals: 3, awayGoals: 1, isPlayed: true,
    } as Fixture;
    const result = evaluateFlashMissions(
      [
        { id: 'a', type: 'manager_win_by_two', title: '', description: '', icon: '', rewardMoney: 1, rewardXP: 1, rewardMorale: 1, completed: false, forMode: 'manager' },
        { id: 'b', type: 'manager_speech_hit', title: '', description: '', icon: '', rewardMoney: 1, rewardXP: 1, rewardMorale: 1, completed: false, forMode: 'manager' },
      ],
      { mode: 'manager', clubId: 'meu', userFixture: fixture },
    );
    expect(result.updatedMissions[0].completed).toBe(true);
    // Discurso sem jogar a preleção nunca completa no sorteio.
    expect(result.updatedMissions[1].completed).toBe(false);
  });

  it('narração não repete a mesma frase em sequência', () => {
    const rng = seeded(99);
    let last = '';
    for (let i = 0; i < 40; i++) {
      const phrase = getCommentary('dribble_chapeu', 'Davi', 'Rival', undefined, rng);
      expect(phrase).not.toBe(last);
      last = phrase;
    }
  });

  it('lance ao vivo gira categorias sem repetir as duas últimas', () => {
    const rng = seeded(123);
    const recent: ReturnType<typeof pickLiveEventCategory>[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const cat = pickLiveEventCategory(recent, rng);
      expect(recent.slice(-2)).not.toContain(cat);
      seen.add(cat);
      recent.push(cat);
    }
    expect(seen.size).toBe(6);
  });

  it('evento especial nunca repete o plot twist anterior', () => {
    const club = { id: 'a', name: 'A' } as Club;
    const opp = { id: 'b', name: 'B' } as Club;
    const rng = seeded(5);
    let recent: ReturnType<typeof generateSpecialMatchEvent>['type'] | undefined;
    for (let week = 5; week < 80; week += 5) {
      const event = generateSpecialMatchEvent(week, 'player', club, opp, false, recent, rng);
      expect(event.type).not.toBe(recent);
      recent = event.type;
    }
  });

  it('entrevista gira pelas variantes do contexto', () => {
    const base = {
      mode: 'player', currentWeek: 10, seasonYear: 2026,
      careerStory: {
        relationships: { elenco: 60, tecnico: 60, torcida: 60, diretoria: 60 },
        chaptersUnlocked: [], objectiveHistory: [], objectiveStars: 0,
        interviewHistory: [],
      },
    } as unknown as GameState;
    const first = selectInterview(base, 'boa_fase');
    expect(first).not.toBeNull();
    const after = {
      ...base,
      careerStory: {
        ...base.careerStory!,
        interviewHistory: [{ interviewId: first!.id, optionId: 'x', week: 9, seasonYear: 2026 }],
      },
    } as unknown as GameState;
    const second = selectInterview(after, 'boa_fase');
    expect(second?.id).not.toBe(first?.id);
  });
});

import { cpuLevelForShells, shellsForScore } from '@/engine/freestyle';

describe('freestyle sem farm', () => {
  it('concha exige desempenho: parado/perdendo sem pontuar = 0', () => {
    expect(shellsForScore(0, true)).toBe(0);
    expect(shellsForScore(1000, true)).toBe(0);
    expect(shellsForScore(3000, true)).toBe(1);
    expect(shellsForScore(15000, true)).toBe(3);
  });
  it('CPU da batalha escala com as conchas', () => {
    expect(cpuLevelForShells(0)).toBe(1);
    expect(cpuLevelForShells(16)).toBe(3);
    expect(cpuLevelForShells(100)).toBe(5);
  });
});
