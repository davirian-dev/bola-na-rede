import { describe, expect, it } from 'vitest';
import { calculateSeasonAwards } from '@/engine/awardsEngine';
import { evaluateBoard } from '@/engine/managerEngine';
import { decideSimulatedTransfer } from '@/engine/transferDecision';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import type { Club, GameState } from '@/types/game';

const club = (id: string, name: string, youthName: string, youthOvr: number): Club => ({
  id, name, shortName: id.slice(0, 3).toUpperCase(), primaryColor: '#111', secondaryColor: '#fff',
  division: 'C', reputation: 60, coachName: `Técnico ${name}`, coachRating: 80, budget: 0, roster: [],
  youthRoster: [{
    id: `${id}-y`, name: youthName, age: 18, position: 'ATA', overall: youthOvr, potential: 90,
    attributes: {} as never, stats: { goals: 15, assists: 5, matches: 20, averageRating: 7.8 },
  } as never],
} as unknown as Club);

describe('resíduos da simulação completa', () => {
  it('Revelação é estreia: vencedor anterior não repete (filho 5x)', () => {
    const a = club('aaa', 'Alpha', 'Filho da Lenda', 76);
    const b = club('bbb', 'Beta', 'Jovem Beta', 70);
    const state = {
      seasonYear: 2046, mode: 'manager', clubs: { aaa: a, bbb: b },
      leagues: { C: { division: 'C', standings: [
        { clubId: 'aaa', wins: 20, draws: 5, losses: 5, points: 65 },
        { clubId: 'bbb', wins: 15, draws: 8, losses: 7, points: 53 }] } },
      topScorers: {}, playerProfile: undefined, managerProfile: undefined,
      seasonAwardsHistory: [{ year: 2045, bestYouth: [{ name: 'Filho da Lenda' }] }],
    } as unknown as GameState;
    const awards = calculateSeasonAwards(state, { champA: a, champCopa: b, champSub20: a });
    expect(awards.bestYouth.map((x) => x.name)).not.toContain('Filho da Lenda');
    expect(awards.bestYouth[0].name).toBe('Jovem Beta');
  });

  it('diretoria de gigante pressiona sem demitir campanha mediana na 1ª temporada', () => {
    const palmeiras = {
      id: 'pal', name: 'Palmeiras', division: 'A', reputation: 90,
    } as unknown as Club;
    let manager = { id: 'm1', name: 'Prof', clubId: 'pal', boardConfidence: 80 } as never;
    // 11V/14E/10D em 14º (campanha da simulação que demitia com 11%)
    const results = [
      ...Array(11).fill({ won: true, drew: false }),
      ...Array(14).fill({ won: false, drew: true }),
      ...Array(10).fill({ won: false, drew: false }),
    ];
    let dismissed = false;
    results.forEach((r, i) => {
      const ev = evaluateBoard({
        manager, club: palmeiras, position: 14, tableSize: 20,
        won: r.won, drew: r.drew, week: i + 8, budget: 1_000_000,
      });
      manager = { ...(manager as object), boardConfidence: ev.boardConfidence } as never;
      dismissed = dismissed || ev.dismissed;
    });
    expect(dismissed).toBe(false);
    expect((manager as { boardConfidence: number }).boardConfidence).toBeGreaterThan(25);
    expect((manager as { boardConfidence: number }).boardConfidence).toBeLessThan(65);
  });

  it('transferência automática: salto aceita, lateral e queda recusam', () => {
    expect(decideSimulatedTransfer({
      mode: 'player', currentDivision: 'D', currentReputation: 55,
      targetDivision: 'B', targetReputation: 70, currentWage: 3600, wageOffer: 9000,
    }).accept).toBe(true);
    expect(decideSimulatedTransfer({
      mode: 'player', currentDivision: 'C', currentReputation: 60,
      targetDivision: 'C', targetReputation: 61, currentWage: 5000, wageOffer: 5500,
    }).accept).toBe(false);
    expect(decideSimulatedTransfer({
      mode: 'player', currentDivision: 'B', currentReputation: 70,
      targetDivision: 'D', targetReputation: 50, currentWage: 9000, wageOffer: 20000,
    }).accept).toBe(false);
    expect(decideSimulatedTransfer({
      mode: 'player', currentDivision: 'D', currentReputation: 55,
      targetDivision: 'D', targetReputation: 56, currentWage: 1200, wageOffer: 1300,
      isYouthTeam: true,
    }).accept).toBe(true);
    expect(decideSimulatedTransfer({
      mode: 'manager', currentDivision: 'C', currentReputation: 55,
      targetDivision: 'C', targetReputation: 58,
    }).accept).toBe(false);
  });

  it('Santos tem técnico real no mundo (Vojvoda)', () => {
    const clubs = applyRealWorldData({});
    expect(clubs.san.coachName).toBe('Juan Pablo Vojvoda');
    expect(clubs.san.coachRating).toBeGreaterThanOrEqual(80);
  });
});

import { generateAnnualCalendar, STATE_CHAMPIONSHIPS } from '@/engine/calendar';
import { competitionAwardWeight } from '@/engine/awardsEngine';
import { evaluateFans } from '@/engine/managerEngine';
import { checkClubInterest, freestyleRewardScoreForDivision } from '@/engine/economyRules';

describe('análise completa', () => {
  it('estaduais principais no calendário: BA SP RJ MG RS com final semana 6', () => {
    const clubs = applyRealWorldData({});
    const cal = generateAnnualCalendar(clubs, 2027);
    const estaduais = cal.allFixtures.filter((f) => f.competition === 'estadual');
    for (const uf of ['BA', 'SP', 'RJ', 'MG', 'RS']) {
      const finals = estaduais.filter((f) => f.group === uf && f.stage === 'final');
      expect(finals, uf).toHaveLength(1);
      expect(finals[0].week).toBe(6);
    }
    // clássicos na estreia: Bahia x Vitória e Gre-Nal no caminho
    const ba = estaduais.filter((f) => f.group === 'BA');
    expect(ba.some((f) => [f.homeClubId, f.awayClubId].includes('bah'))).toBe(true);
    expect(STATE_CHAMPIONSHIPS.length).toBeGreaterThanOrEqual(15);
    // ids únicos, sem colisão de bracket
    expect(new Set(estaduais.map((f) => f.id)).size).toBe(estaduais.length);
  });

  it('peso de liga nos prêmios e meta freestyle por divisão', () => {
    expect(competitionAwardWeight('champions_league')).toBeGreaterThan(competitionAwardWeight('serie_a'));
    expect(competitionAwardWeight('serie_a')).toBeGreaterThan(competitionAwardWeight('serie_d'));
    expect(competitionAwardWeight('serie_d')).toBeGreaterThan(competitionAwardWeight('estadual'));
    expect(freestyleRewardScoreForDivision('D')).toBeLessThan(freestyleRewardScoreForDivision('A'));
    expect(freestyleRewardScoreForDivision('PL')).toBeGreaterThan(freestyleRewardScoreForDivision('A'));
  });

  it('torcida de gigante em campanha mediana não fica em 96', () => {
    let fans = 96;
    const results = [...Array(11).fill('w'), ...Array(14).fill('d'), ...Array(10).fill('l')];
    for (const r of results) fans = evaluateFans({ current: fans, won: r === 'w', drew: r === 'd' });
    expect(fans).toBeLessThan(80);
    expect(fans).toBeGreaterThan(40);
  });

  it('late game: veterano famoso ainda recebe interesse', () => {
    const club = { id: 'x', name: 'Clube X', division: 'A', reputation: 84 } as never;
    const young = checkClubInterest(club, { overall: 70, weeklyWage: 20000, reputation: 50, age: 24 });
    const veteran = checkClubInterest(club, { overall: 70, weeklyWage: 20000, reputation: 50, age: 35 });
    expect(young.interested).toBe(false);
    expect(veteran.interested).toBe(true);
  });
});
