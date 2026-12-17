import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData, REAL_COUNTS, REAL_COMPETITIONS } from '@/data/realWorldIntegration';
import { generateAnnualCalendar } from '@/engine/calendar';

function buildWorld() {
  return applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });
}

describe('dados reais integrados', () => {
  const clubs = buildWorld();
  const byDivision = (div: string) => Object.values(clubs).filter((c) => c.division === div);

  it('contagens da base: 425 times/seleções, 1672 jogadores, 100 lendas, 100 técnicos', () => {
    expect(REAL_COUNTS).toEqual({ teams: 425, players: 1672, legends: 100, coaches: 100, youthBases: 20 });
  });

  it('Brasileirão A-D + seleções + ligas famosas presentes', () => {
    expect(byDivision('A').length).toBeGreaterThanOrEqual(20);
    expect(byDivision('C').length).toBeGreaterThanOrEqual(20);
    expect(byDivision('D').length).toBeGreaterThanOrEqual(96);
    expect(byDivision('SELECOES')).toHaveLength(48);
    expect(byDivision('PORTUGAL')).toHaveLength(18);
    expect(byDivision('HOLANDA')).toHaveLength(18);
    expect(byDivision('ARGENTINA')).toHaveLength(16);
    expect(byDivision('MEXICO')).toHaveLength(18);
  });

  it('IDs antigos de save preservados e jogadores reais no elenco', () => {
    expect(clubs['fla']?.name).toBe('Flamengo');
    expect(clubs['fla']?.roster.some((p) => p.name === 'Arrascaeta')).toBe(true);
    expect(clubs['brasil']?.isNationalTeam).toBe(true);
    expect(clubs['brasil']?.roster.some((p) => p.name === 'Vinícius Júnior')).toBe(true);
    expect(clubs['mci']?.coachName).toBe('Pep Guardiola');
  });

  it('sem patrocinador real nos kits e elenco jogável completo', () => {
    for (const club of Object.values(clubs)) {
      expect(club.customKits?.home?.sponsorText).toBeUndefined();
      expect(club.roster.length).toBeGreaterThanOrEqual(11);
      expect(club.youthRoster.length).toBeGreaterThanOrEqual(11);
    }
  });

  it('Champions/Libertadores por referência resolvem clubes existentes', () => {
    for (const ids of Object.values(REAL_COMPETITIONS)) {
      expect(ids).toHaveLength(32);
      for (const id of ids) expect(clubs[id], id).toBeDefined();
    }
  });

  it('calendário gera novas ligas sem explodir fixtures', () => {
    const cal = generateAnnualCalendar(clubs, 2026);
    expect(cal.leagues.SELECOES.standings).toHaveLength(48);
    expect(cal.leagues.D.standings.length).toBeGreaterThanOrEqual(96);
    expect(cal.leagues.PORTUGAL.standings).toHaveLength(18);
    expect(cal.leagues.EUROPA.standings).toHaveLength(32);
    expect(cal.allFixtures.some((f) => f.competition === 'libertadores')).toBe(true);
    expect(cal.sub20Tournament.standings).toHaveLength(20);
    expect(cal.allFixtures.length).toBeLessThan(12000);
  });
});
