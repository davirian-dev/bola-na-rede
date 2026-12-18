import { describe, expect, it, vi } from 'vitest';
import { evaluateDilemmaTrigger } from '@/engine/dilemmaEngine';
import { progressPlayerAttributes } from '@/engine/progression';
import { simulateWeekMatches } from '@/engine/quickSim';
import type { GameState, PlayerCareerProfile } from '@/types/game';

const attrs = {
  pace: 65, dribbling: 65, tackling: 60, defending: 60, attacking: 65,
  finishing: 65, passing: 65, positioning: 65, heading: 60, crossing: 60,
};

function youthProfile(matchesPlayed: number): PlayerCareerProfile {
  return {
    id: 'user', name: 'Teste', nickname: 'Teste', age: 17, position: 'ATA',
    clubId: 'aguia', overall: 65, potential: 80, attributes: attrs,
    energy: 90, morale: 70, reputation: 20, weeklyWage: 1000,
    isYouthTeam: true, trainingFocus: 'finishing',
    stats: { matchesPlayed, averageRating: 7.4 },
  } as unknown as PlayerCareerProfile;
}

describe('regressões do teste real no S23+', () => {
  it('não promove da base após só 1 jogo mesmo com OVR alto', () => {
    expect(progressPlayerAttributes(youthProfile(1), 7.4, { playedMatch: true }).promotedToSenior).toBe(false);
    expect(progressPlayerAttributes(youthProfile(4), 7.4, { playedMatch: true }).promotedToSenior).toBe(true);
  });

  it('não dispara rumor Europa para Sub-20 Série D na semana 1', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const state = {
      mode: 'player', currentWeek: 1, recentDilemmaIds: [],
      playerProfile: youthProfile(1),
    } as unknown as GameState;
    for (let i = 0; i < 20; i++) {
      expect(evaluateDilemmaTrigger(state)?.id).not.toBe('p_press_transfer_rumors');
    }
    vi.restoreAllMocks();
  });

  it('não dispara seca de gols na estreia com gol', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const profile = youthProfile(1);
    (profile.stats as { goals: number }).goals = 1;
    const state = {
      mode: 'player', currentWeek: 2, recentDilemmaIds: [], playerProfile: profile,
    } as unknown as GameState;
    for (let i = 0; i < 30; i++) {
      expect(evaluateDilemmaTrigger(state, { matchResult: 'win', playerGoalsInMatch: 1 })?.id)
        .not.toBe('p_press_goal_drought');
    }
    vi.restoreAllMocks();
  });

  it('aplica resultado manual só na fixture jogada', () => {
    const club = (id: string) => ({
      id, name: id, shortName: id, division: 'D', overall: 60,
      attack: 60, defense: 60, roster: [], youthRoster: [],
    });
    const fixture = (id: string, awayClubId: string, isYouth: boolean) => ({
      id, week: 1, competition: isYouth ? 'sub_20' : 'serie_d',
      homeClubId: 'aguia', awayClubId, isYouth, isPlayed: false,
    });
    const state = {
      mode: 'player', currentWeek: 1, seasonYear: 2026,
      playerProfile: youthProfile(1),
      clubs: { aguia: club('aguia'), tombense: club('tombense'), xv: club('xv') },
      leagues: { D: { standings: [], fixtures: [] } },
      copaDoBrasil: { fixtures: [], standings: [] },
      sub20Tournament: { fixtures: [], standings: [] },
      allFixtures: [fixture('youth-match', 'tombense', true), fixture('senior-match', 'xv', false)],
      topScorers: {},
    } as unknown as GameState;
    const sim = simulateWeekMatches(state, {
      fixtureId: 'youth-match', homeScore: 0, awayScore: 0, scorers: [], ratings: { user: 6.5 },
    });
    const youth = sim.updatedFixtures.find((f) => f.id === 'youth-match');
    expect(youth?.homeGoals).toBe(0);
    expect(youth?.awayGoals).toBe(0);
    expect(youth?.scorers?.some((s) => s.playerId === 'user')).toBe(false);
  });
});
