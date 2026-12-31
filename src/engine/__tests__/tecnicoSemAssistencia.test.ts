import { describe, expect, it } from 'vitest';
import { evaluateFlashMissions } from '@/engine/missionEngine';
import { isUserPlayerEvent, countUserPlayerEvents } from '@/lib/userIdentity';
import type { FlashMission, Fixture } from '@/types/game';

// Bug 28/12/2026 (print do Davi): no modo técnico, gol sem assistência
// ganhava selo "Sua Assist!" porque assistPlayerId (undefined) ===
// playerProfile?.id (undefined, perfil de jogador não existe no técnico).

describe('técnico não recebe assistência/gol de jogador', () => {
  it('gol sem assistência no modo técnico não é do usuário', () => {
    expect(isUserPlayerEvent('manager', undefined, undefined)).toBe(false);
    expect(isUserPlayerEvent('manager', 'player-1', 'player-1')).toBe(false);
  });

  it('jogador só é dono do evento com id real igual', () => {
    expect(isUserPlayerEvent('player', 'player-1', 'player-1')).toBe(true);
    expect(isUserPlayerEvent('player', 'player-1', undefined)).toBe(false);
    expect(isUserPlayerEvent('player', undefined, undefined)).toBe(false);
    expect(isUserPlayerEvent('player', 'player-1', 'companheiro-9')).toBe(false);
  });

  it('contagem de assistências do técnico é zero mesmo com gols sem assist', () => {
    const scorers = [
      { playerId: 'a', assistPlayerId: undefined },
      { playerId: 'b', assistPlayerId: 'companheiro-9' },
    ];
    expect(countUserPlayerEvents('manager', undefined, scorers, 'assist')).toBe(0);
    expect(countUserPlayerEvents('player', 'companheiro-9', scorers, 'assist')).toBe(1);
    expect(countUserPlayerEvents('player', 'a', scorers, 'goal')).toBe(1);
  });
});

const fixture = {
  id: 'f1', homeClubId: 'meu', awayClubId: 'deles',
  homeGoals: 1, awayGoals: 0, isPlayed: true,
} as unknown as Fixture;

const mission = (over: Partial<FlashMission>): FlashMission => ({
  id: 'm1', type: 'manager_win_match', title: 'Vitória Inegociável',
  description: '', icon: '🏆', rewardMoney: 20000, rewardXP: 60,
  rewardMorale: 6, completed: false, forMode: 'manager', ...over,
});

describe('missões relâmpago respeitam o modo', () => {
  it('missão de jogador não completa nem paga no modo técnico', () => {
    const playerMission = mission({
      id: 'mp', type: 'player_provide_assist', forMode: 'player',
      title: 'Garçom da Rodada', rewardMoney: 3200,
    });
    const res = evaluateFlashMissions([playerMission], {
      mode: 'manager', clubId: 'meu', userFixture: fixture,
      userAssists: 1, userGoals: 1, userRating: 9,
    });
    expect(res.completedCount).toBe(0);
    expect(res.totalRewardMoney).toBe(0);
    expect(res.updatedMissions[0].completed).toBe(false);
  });

  it('missão de técnico completa no modo técnico', () => {
    const res = evaluateFlashMissions([mission({})], {
      mode: 'manager', clubId: 'meu', userFixture: fixture,
    });
    expect(res.completedCount).toBe(1);
    expect(res.totalRewardMoney).toBe(20000);
  });

  it('missão de técnico não completa no modo jogador', () => {
    const res = evaluateFlashMissions([mission({})], {
      mode: 'player', clubId: 'meu', userFixture: fixture,
      userGoals: 1, userRating: 9,
    });
    expect(res.completedCount).toBe(0);
    expect(res.totalRewardMoney).toBe(0);
  });
});

import { generateSpecialMatchEvent, resolveSpecialMatchEvent } from '@/engine/specialEventsEngine';
import { migratePersistedState } from '@/store/saveFile';

describe('legado e evento especial por modo', () => {
  it('missão legada de técnico sem forMode não paga no jogador', () => {
    const legacy = { ...mission({}), forMode: undefined } as unknown as FlashMission;
    const res = evaluateFlashMissions([legacy], { mode: 'player', clubId: 'meu', userFixture: fixture, userGoals: 1 });
    expect(res.completedCount).toBe(0);
    expect(res.totalRewardMoney).toBe(0);
  });

  it('técnico nunca sorteia olheiro/titularidade', () => {
    const club = { id: 'meu', name: 'Meu' } as never;
    for (let i = 0; i < 50; i++) {
      const ev = generateSpecialMatchEvent(5, 'manager', club, club, i % 2 === 0, undefined, () => i / 50);
      expect(['board_double_bonus', 'high_stakes_derby']).toContain(ev.type);
    }
    const herdado = resolveSpecialMatchEvent(
      { id: 'e', type: 'scout_attendance', title: '', badge: '', tagline: '', description: '', activeWeek: 5, minRatingTarget: 8 },
      true, 9.5, 'manager',
    );
    expect(herdado.success).toBe(false);
    expect(herdado.bonusMoney).toBe(0);
  });

  it('migração apaga perfil do modo errado', () => {
    const out = migratePersistedState(
      { mode: 'manager', playerProfile: { id: 'p' }, managerProfile: { id: 'm' } }, 1,
    );
    expect(out.playerProfile).toBeUndefined();
    expect(out.managerProfile).toBeDefined();
  });
});
