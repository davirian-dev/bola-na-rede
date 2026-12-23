import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import {
  applyRealWorldData,
  REAL_COUNTS,
  REAL_LEGENDS,
  REAL_COACHES,
  REAL_COACH_LEGENDS,
  REAL_COMPETITIONS,
  LEGACY_CLUB_ID_MAP,
  resolveLegacyClubId,
  hasLegacyClubs,
} from '@/data/realWorldIntegration';
import { generateAnnualCalendar } from '@/engine/calendar';
import type { Club, Player } from '@/types/game';

function buildWorld() {
  return applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });
}

const norm = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

describe('dados reais integrados', () => {
  const clubs = buildWorld();
  const byDivision = (div: string) => Object.values(clubs).filter((c) => c.division === div);

  it('contagens da base: 425 times/seleções, 1672 jogadores, 176 lendas, 102 técnicos', () => {
    expect(REAL_COUNTS).toEqual({ teams: 425, players: 1672, legends: 176, coaches: 102, youthBases: 20 });
    expect(REAL_COUNTS.legends).toBe(REAL_LEGENDS.length);
    expect(REAL_COUNTS.coaches).toBe(REAL_COACHES.length + REAL_COACH_LEGENDS.length);
  });

  it('título do ranking conta lendas/técnicos dos arrays, sem número fixo', () => {
    const page = readFileSync(new URL('../../app/ranking/page.tsx', import.meta.url), 'utf8');
    expect(page).toContain('{REAL_LEGENDS.length + FEMALE_LEGENDS.length} Lendas do Futebol');
    expect(page).toContain('{REAL_COACHES.length + REAL_COACH_LEGENDS.length} Técnicos');
    expect(page).toContain('{REAL_COACHES.length} atuais');
    expect(page).toContain('{REAL_COACH_LEGENDS.length} lendas');
    expect(page).not.toMatch(/\d+ Lendas do Futebol/);
    expect(page).not.toMatch(/\d+ atuais ligados/);
  });

  it('lendas auditadas: 160 sem duplicado, posições cobertas, essenciais presentes', () => {
    expect(REAL_LEGENDS).toHaveLength(REAL_COUNTS.legends);
    const names = REAL_LEGENDS.map(([n]) => norm(n));
    expect(new Set(names).size).toBe(names.length);
    const byPos = (pos: string) => REAL_LEGENDS.filter(([, , p]) => p === pos).length;
    for (const pos of ['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA']) {
      expect(byPos(pos), pos).toBeGreaterThanOrEqual(5);
    }
    expect(byPos('ATA')).toBeLessThan(REAL_LEGENDS.length / 2);
    for (const essential of ['Marta', 'Zizinho', 'Gilmar', 'Daniel Alves', 'Alisson', 'Bobby Moore', 'Manuel Neuer', 'Luka Modrić', 'Kylian Mbappé', 'Erling Haaland', 'Mohamed Salah', 'Zlatan Ibrahimović', 'Rogério Ceni', 'Juninho Pernambucano', 'Robinho', 'Kaká', 'Alexandre Pato', 'Ronaldinho', 'Sergio Ramos', 'Paolo Maldini', 'Carles Puyol', 'Lev Yashin', 'Josef Bican', 'Miroslav Klose', 'Edwin van der Sar', 'Petr Čech', 'Christine Sinclair', 'Clarence Seedorf', 'Paul Scholes', 'David Villa', 'Giacinto Facchetti', 'Sepp Maier', 'Ali Daei', 'René Higuita']) {
      expect(REAL_LEGENDS.some(([n]) => n === essential), essential).toBe(true);
    }
    const ceni = REAL_LEGENDS.find(([n]) => n === 'Rogério Ceni');
    expect(ceni?.[1]).toContain('131 gols');
    expect(ceni?.[2]).toBe('GOL');
    expect(ceni?.[3]).toBe(91);
    for (const [, era, , rating] of REAL_LEGENDS) {
      expect(era).toMatch(/\d{4}/);
      expect(rating).toBeGreaterThanOrEqual(87);
      expect(rating).toBeLessThanOrEqual(98);
    }
  });


  it('lista de lendas/técnicos do Davi completa, sem duplicado e OVR coerente', () => {
    const players = [
      'Pelé', 'Lionel Messi', 'Diego Maradona', 'Cristiano Ronaldo', 'Johan Cruyff', 'Alfredo Di Stéfano',
      'Ronaldo', 'Zinédine Zidane', 'Garrincha', 'Ronaldinho', 'Marta', 'Ferenc Puskás', 'Eusébio', 'Zico',
      'Michel Platini', 'Romário', 'Marco van Basten', 'Xavi Hernández', 'Andrés Iniesta', 'Franz Beckenbauer',
      'Paolo Maldini', 'Cafu', 'Roberto Carlos', 'Lev Yashin', 'Gianluigi Buffon', 'Manuel Neuer',
    ];
    for (const name of players) {
      const found = REAL_LEGENDS.find(([n]) => n === name);
      expect(found, name).toBeDefined();
      expect(found![3], name).toBeGreaterThanOrEqual(90);
    }
    const coaches = [
      'Alex Ferguson', 'Pep Guardiola', 'Carlo Ancelotti', 'Rinus Michels', 'Johan Cruyff', 'Arrigo Sacchi',
      'José Mourinho', 'Telê Santana', 'Zagallo', 'Zinedine Zidane', 'Helenio Herrera', 'Vicente del Bosque',
      'Jürgen Klopp', 'Carlos Bianchi', 'Luiz Felipe Scolari',
    ];
    const allCoaches = [...REAL_COACHES, ...REAL_COACH_LEGENDS];
    expect(allCoaches).toHaveLength(REAL_COUNTS.coaches);
    expect(new Set(allCoaches.map(([n]) => norm(n))).size).toBe(allCoaches.length);
    for (const name of coaches) {
      const found = allCoaches.find(([n]) => n === name);
      expect(found, name).toBeDefined();
      expect(found![4], name).toBeGreaterThanOrEqual(87);
    }
  });

  it('mundo limpo: 466 = 425 reais + 41 das 2ª divisões europeias (extras fora dos 425)', () => {
    expect(Object.keys(clubs)).toHaveLength(466);
    // Divisões da base real, exatas (antes: A23 B32 C32 D101 por duplicados)
    expect(byDivision('A')).toHaveLength(20);
    expect(byDivision('B')).toHaveLength(20);
    expect(byDivision('C')).toHaveLength(20);
    expect(byDivision('D')).toHaveLength(96);
    expect(byDivision('SELECOES')).toHaveLength(48);
    expect(byDivision('PL')).toHaveLength(20);
    expect(byDivision('LALIGA')).toHaveLength(20);
    expect(byDivision('BUNDESLIGA')).toHaveLength(18);
    expect(byDivision('SERIE_A_ITA')).toHaveLength(20);
    expect(byDivision('LIGUE_1')).toHaveLength(18);
    expect(byDivision('PORTUGAL')).toHaveLength(18);
    expect(byDivision('HOLANDA')).toHaveLength(18);
    expect(byDivision('ARGENTINA')).toHaveLength(16);
    expect(byDivision('MEXICO')).toHaveLength(18);
    expect(byDivision('MLS')).toHaveLength(15);
    expect(byDivision('SAUDI_PRO')).toHaveLength(16);
    expect(byDivision('MUNDO')).toHaveLength(24);
    expect(byDivision('EUROPA')).toHaveLength(0); // Champions é por referência
    // Extras legítimos: 2ª divisões EU não existem na base de 425
    expect(byDivision('CHAMPIONSHIP')).toHaveLength(12); // 9 + Leicester/Southampton/Ipswich rebaixados
    expect(byDivision('SEGUNDA_ESP')).toHaveLength(8); // 7 + Las Palmas
    expect(byDivision('SERIE_B_ITA')).toHaveLength(8); // 7 + Monza
    expect(byDivision('BUNDESLIGA_2')).toHaveLength(6);
    expect(byDivision('LIGUE_2')).toHaveLength(7); // 5 + Reims/Montpellier
  });

  it('sem duplicado nome+divisão e sem ID legado duplicado/removido', () => {
    const seen = new Map<string, string>();
    for (const club of Object.values(clubs)) {
      const key = `${norm(club.name)}|${club.division}`;
      expect(seen.has(key), `${club.name} duplicado em ${club.division} (${seen.get(key)} e ${club.id})`).toBe(false);
      seen.set(key, club.id);
      expect(club.id in LEGACY_CLUB_ID_MAP, `legado ${club.id} sobreviveu`).toBe(false);
    }
    // Pares que duplicavam antes da limpeza
    expect(clubs['for']).toBeUndefined();
    expect(clubs['fortaleza']?.division).toBe('B');
    expect(clubs['mia']).toBeUndefined();
    expect(clubs['inter_miami']).toBeDefined();
    expect(clubs['juv_ita']).toBeUndefined();
    expect(hasLegacyClubs(clubs)).toBe(false);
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
    expect(cal.leagues.A.standings).toHaveLength(20);
    expect(cal.leagues.B.standings).toHaveLength(20);
    expect(cal.leagues.C.standings).toHaveLength(20);
    expect(cal.leagues.D.standings).toHaveLength(96);
    expect(cal.leagues.PORTUGAL.standings).toHaveLength(18);
    expect(cal.leagues.EUROPA.standings).toHaveLength(32);
    expect(cal.allFixtures.some((f) => f.competition === 'libertadores')).toBe(true);
    expect(cal.sub20Tournament.standings).toHaveLength(156); // todas as bases A/B/C/D
    expect(cal.allFixtures.length).toBeLessThan(12000);
  });
});

describe('migração de save legado', () => {
  const userPlayer = (isYouth: boolean): Player => ({
    id: 'player-user-123',
    name: 'Craque do Save',
    age: 17,
    position: 'ATA',
    attributes: {
      pace: 70, dribbling: 70, tackling: 40, defending: 40, attacking: 70,
      finishing: 70, passing: 60, positioning: 65, heading: 55, crossing: 55,
      shooting: 68, jumping: 55, playmaker: 60, elasticity: 30,
    },
    overall: 65,
    potential: 85,
    energy: 100,
    morale: 90,
    marketValue: 1000000,
    wage: 1200,
    contractWeeks: 52,
    isYouth,
  });

  it('resolve ID legado p/ equivalente real (e removido p/ fallback próximo)', () => {
    expect(resolveLegacyClubId('for')).toBe('fortaleza');
    expect(resolveLegacyClubId('mia')).toBe('inter_miami');
    expect(resolveLegacyClubId('campinense')).toBe('treze_pb');
    expect(resolveLegacyClubId('hou')).toBe('austin_fc');
    expect(resolveLegacyClubId('fla')).toBe('fla');
    expect(resolveLegacyClubId(undefined)).toBeUndefined();
  });

  it('save pré-dados-reais (só seeds antigos): usuário da base do Fortaleza legado migra p/ fortaleza', () => {
    const oldSave: Record<string, Club> = {
      ...generateBrazilDatabase().clubs,
      ...generateEuropeanClubs(),
      ...generateGlobalClubs(),
    };
    // Carreira antiga: jovem no Sub-20 do 'for' (Fortaleza legado, Série A)
    oldSave['for'] = {
      ...oldSave['for'],
      youthRoster: [userPlayer(true), ...(oldSave['for'].youthRoster || [])],
    };
    expect(hasLegacyClubs(oldSave)).toBe(true);

    const migrated = applyRealWorldData(oldSave);
    expect(migrated['for']).toBeUndefined();
    expect(migrated['fortaleza']?.division).toBe('B');
    expect(migrated['fortaleza']?.youthRoster.some((p) => p.id === 'player-user-123')).toBe(true);
    expect(Object.keys(migrated)).toHaveLength(466);
    expect(hasLegacyClubs(migrated)).toBe(false);
    // Craque injetado no legado mia (Messi) não se perde na limpeza
    const interMiamiNames = migrated['inter_miami']?.roster.map((p) => p.name) || [];
    expect(interMiamiNames.some((n) => n.includes('Messi'))).toBe(true);
  });

  it('save pós-dados-reais com duplicado (535): duplicado sai, usuário migra, total volta a 466', () => {
    const clean = buildWorld();
    const duplicated: Record<string, Club> = {
      ...clean,
      for: {
        ...clean['fortaleza'],
        id: 'for',
        division: 'A',
        roster: [userPlayer(false), ...clean['fortaleza'].roster],
      },
      campinense: {
        ...clean['treze_pb'],
        id: 'campinense',
        name: 'Campinense',
      },
    };
    expect(hasLegacyClubs(duplicated)).toBe(true);

    const migrated = applyRealWorldData(duplicated);
    expect(migrated['for']).toBeUndefined();
    expect(migrated['campinense']).toBeUndefined();
    expect(migrated['fortaleza']?.roster.some((p) => p.id === 'player-user-123')).toBe(true);
    expect(migrated['treze_pb']).toBeDefined();
    expect(Object.keys(migrated)).toHaveLength(466);
    const byDivision = (div: string) => Object.values(migrated).filter((c) => c.division === div);
    expect(byDivision('A')).toHaveLength(20);
    expect(byDivision('D')).toHaveLength(96);
  });

  it('mundo já limpo: rebaixado que subiu jogando não é rebaixado de volta', () => {
    const clean = buildWorld();
    expect(clean['lei']?.division).toBe('CHAMPIONSHIP');
    const promoted: Record<string, Club> = {
      ...clean,
      lei: { ...clean['lei'], division: 'PL' },
    };
    expect(hasLegacyClubs(promoted)).toBe(false);
    const again = applyRealWorldData(promoted);
    expect(again['lei']?.division).toBe('PL');
    expect(Object.keys(again)).toHaveLength(466);
  });

  it('clube customizado (pack/editor) não é apagado pela limpeza', () => {
    const clean = buildWorld();
    const withCustom: Record<string, Club> = {
      ...clean,
      meu_clube_custom: { ...clean['brasil_pel'], id: 'meu_clube_custom', name: 'Meu Clube Custom' },
    };
    const migrated = applyRealWorldData(withCustom);
    expect(migrated['meu_clube_custom']?.name).toBe('Meu Clube Custom');
  });

  it('nenhum jogador procedural nasce com nome quebrado (undefined)', () => {
    const broken: string[] = [];
    Object.values(buildWorld()).forEach((c) => {
      [...(c.roster || []), ...(c.youthRoster || [])].forEach((pl) => {
        if (!pl.name || pl.name.includes('undefined')) broken.push(`${c.id}:${pl.name}`);
      });
    });
    expect(broken).toEqual([]);
  });
});
