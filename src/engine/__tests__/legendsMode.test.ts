import { describe, expect, it } from 'vitest';
import { LEGEND_CARDS, unlockedLegendCards } from '@/engine/achievements';
import {
  LEGEND_TEAMS,
  createLegendTournament,
  dreamTeamSquad,
  legendTeamSquad,
  playNextLegendMatch,
  simulateLegendMatch,
  type LegendSquad,
} from '@/engine/legendsMode';

function seededRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('modo lendas — times históricos e time dos sonhos', () => {
  it('14 times lendários completos: 11 cartas reais, técnico e força de lenda', () => {
    expect(LEGEND_TEAMS).toHaveLength(14);
    const names = LEGEND_TEAMS.map((t) => t.name);
    expect(names).toContain('Brasil 1970');
    expect(names).toContain('Santos de Pelé');
    expect(names).toContain('Barcelona de Guardiola');
    expect(names).toContain('Real Madrid Galácticos');
    for (const def of LEGEND_TEAMS) {
      const squad = legendTeamSquad(def);
      expect(squad.players, def.name).toHaveLength(11);
      expect(squad.players.filter((p) => p.role === 'GOL'), def.name).toHaveLength(1);
      expect(squad.strength, def.name).toBeGreaterThanOrEqual(87);
      expect(squad.coach.rating).toBeGreaterThanOrEqual(88);
      expect(new Set(squad.players.map((p) => p.card.id)).size).toBe(11);
    }
    const brasil = legendTeamSquad(LEGEND_TEAMS.find((t) => t.id === 'brasil-1970')!);
    expect(brasil.players.some((p) => p.card.name === 'Pelé')).toBe(true);
    const barca = legendTeamSquad(LEGEND_TEAMS.find((t) => t.id === 'barcelona-guardiola')!);
    expect(barca.players.some((p) => p.card.name === 'Lionel Messi')).toBe(true);
    expect(barca.coach.name).toContain('Guardiola');
  });

  it('sem carta desbloqueada joga com convidados; com legado, só lenda de verdade', () => {
    const rookie = dreamTeamSquad({ unlockedIds: [], formation: '4-3-3' });
    expect(rookie.players).toHaveLength(11);
    expect(rookie.players.every((p) => p.guest)).toBe(true);
    expect(rookie.players.filter((p) => p.role === 'GOL')).toHaveLength(1);

    const veteran = dreamTeamSquad({ unlockedIds: unlockedLegendCards(2700), formation: '4-3-3' });
    expect(veteran.players).toHaveLength(11);
    expect(veteran.players.some((p) => p.guest)).toBe(false);
    expect(veteran.strength).toBeGreaterThan(rookie.strength + 5);
    // Melhor XI possível inclui o topo do catálogo.
    expect(veteran.players.some((p) => p.card.rating >= 97)).toBe(true);
  });

  it('prancheta: picks do jogador mandam e formação muda as vagas', () => {
    const pele = LEGEND_CARDS.find((c) => c.name === 'Pelé')!;
    const squad = dreamTeamSquad({
      unlockedIds: [pele.id],
      formation: '3-5-2',
      picks: [pele.id],
    });
    expect(squad.players.some((p) => p.card.id === pele.id && !p.guest)).toBe(true);
    expect(squad.players.filter((p) => p.role === 'ZAG')).toHaveLength(3);
  });

  it('partida: craque decide, zebra existe, empate vai pros pênaltis', () => {
    const brasil = legendTeamSquad(LEGEND_TEAMS[0]);
    const rookie = dreamTeamSquad({ unlockedIds: [], formation: '4-3-3' });
    let brasilWins = 0;
    let rookieWins = 0;
    let totalGoals = 0;
    for (let i = 0; i < 400; i++) {
      const result = simulateLegendMatch(brasil, rookie, seededRng(i + 7));
      if (result.winnerId === brasil.id) brasilWins++;
      else rookieWins++;
      totalGoals += result.homeGoals + result.awayGoals;
      expect(result.goals).toHaveLength(result.homeGoals + result.awayGoals);
      if (result.homeGoals === result.awayGoals) {
        expect(result.penalties).toBeDefined();
        expect(result.penalties!.home).not.toBe(result.penalties!.away);
      }
    }
    // Brasil 1970 domina o time de convidados, mas não é determinístico.
    expect(brasilWins).toBeGreaterThan(300);
    expect(rookieWins).toBeGreaterThan(0);
    expect(totalGoals / 400).toBeGreaterThan(1.8);
    expect(totalGoals / 400).toBeLessThan(4.5);
  });

  it('torneio fecha: quartas, semi, final e campeão', () => {
    const dream = dreamTeamSquad({ unlockedIds: unlockedLegendCards(1500), formation: '4-3-3' });
    const squads = new Map<string, LegendSquad>([[dream.id, dream]]);
    for (const def of LEGEND_TEAMS) squads.set(def.id, legendTeamSquad(def));
    let tournament = createLegendTournament(dream.id, seededRng(42));
    expect(tournament.matches).toHaveLength(4);
    expect(tournament.matches.some((m) => m.homeId === dream.id || m.awayId === dream.id)).toBe(true);
    for (let i = 0; i < 10 && !tournament.championId; i++) {
      tournament = playNextLegendMatch(tournament, squads, seededRng(100 + i));
    }
    expect(tournament.championId).toBeDefined();
    expect(tournament.matches.filter((m) => m.round === 'quartas')).toHaveLength(4);
    expect(tournament.matches.filter((m) => m.round === 'semi')).toHaveLength(2);
    expect(tournament.matches.filter((m) => m.round === 'final')).toHaveLength(1);
    expect(tournament.matches.every((m) => m.result)).toBe(true);
  });
});
