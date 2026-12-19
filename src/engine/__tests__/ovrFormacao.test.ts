import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { calculateOverall } from '@/lib/calculations';
import {
  FORM_ARROW_BONUS,
  chemistryEffectiveBonus,
  formArrow,
  macroAttributes,
  nationalChemistry,
  reputationBonus,
  selectNationalSquad,
  syncNationalSquad,
  teamSectors,
  teamStars,
  weightedOverall,
} from '@/lib/ovrModel';
import {
  coachAttributes,
  coachComebackChance,
  coachDevelopmentBonusChance,
  coachStyleFitBonus,
} from '@/engine/coachImpact';
import {
  ALL_FORMATIONS,
  assignLineupToFormation,
  formationMatchup,
  formationsBeatenBy,
  formationsThatBeat,
  lineupPositionPenalty,
} from '@/engine/formationEngine';
import { selectLineup, teamStrength } from '@/engine/managerEngine';
import { simulateMatch } from '@/engine/quickSim';
import { clubPowerRows, nationalTeamRanking } from '@/engine/clubPowerRanking';
import type { GameState, Player, PlayerAttributes } from '@/types/game';

function buildWorld() {
  return applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });
}
const clubs = buildWorld();

const baseAttrs = (v: number): PlayerAttributes => ({
  pace: v, dribbling: v, tackling: v, defending: v, attacking: v,
  finishing: v, passing: v, positioning: v, heading: v, crossing: v,
  shooting: v, jumping: v, playmaker: v, elasticity: v,
});

describe('OVR ponderado por posição', () => {
  it('atributos uniformes = OVR igual em toda posição (sem inflação)', () => {
    for (const pos of ['ATA', 'PE', 'MEI', 'MC', 'VOL', 'ZAG', 'LE', 'GOL'] as const) {
      expect(weightedOverall(pos, baseAttrs(80))).toBe(80);
    }
  });

  it('peso manda: finalizador rende mais de ATA que de ZAG', () => {
    const attrs = { ...baseAttrs(70), finishing: 95, shooting: 95, attacking: 95 };
    expect(weightedOverall('ATA', attrs)).toBeGreaterThan(weightedOverall('ZAG', attrs) + 5);
  });

  it('goleiro separado e sem NaN com atributo ausente/inválido', () => {
    const broken = { ...baseAttrs(80), elasticity: undefined, gkReflexes: NaN, gkHandling: undefined } as unknown as PlayerAttributes;
    const ovr = weightedOverall('GOL', broken);
    expect(Number.isFinite(ovr)).toBe(true);
    expect(ovr).toBeGreaterThan(50);
    expect(calculateOverall('GOL', baseAttrs(88))).toBe(88);
  });

  it('reputação +1..+3 com teto', () => {
    expect(reputationBonus(50)).toBe(0);
    expect(reputationBonus(75)).toBe(1);
    expect(reputationBonus(84)).toBe(2);
    expect(reputationBonus(99)).toBe(3);
    expect(weightedOverall('ATA', baseAttrs(90), 99)).toBe(93);
  });

  it('OVR exibido bate com atributos no mundo real (±2) e curva sem inflação', () => {
    let total = 0;
    let count = 0;
    let maxOverall = 0;
    for (const club of Object.values(clubs)) {
      for (const p of club.roster.slice(0, 11)) {
        expect(Math.abs(calculateOverall(p.position, p.attributes) - p.overall)).toBeLessThanOrEqual(2);
      }
      for (const p of club.roster) {
        total += p.overall;
        count++;
        maxOverall = Math.max(maxOverall, p.overall);
      }
    }
    expect(maxOverall).toBeLessThanOrEqual(93);
    expect(total / count).toBeGreaterThan(55);
    expect(total / count).toBeLessThan(78);
  });

  it('macroatributos derivam dos 14', () => {
    const macro = macroAttributes({ ...baseAttrs(60), pace: 95, finishing: 90 });
    expect(macro.rit).toBe(95);
    expect(macro.chu).toBeGreaterThan(70);
  });
});

describe('seta de forma', () => {
  it('determinística por jogador+partida e média ~0 (sem inflar força)', () => {
    expect(formArrow('p1', 'jogo1')).toBe(formArrow('p1', 'jogo1'));
    let sum = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) sum += FORM_ARROW_BONUS[formArrow(`jogador-${i}`, 'rodada-1')];
    expect(Math.abs(sum / n)).toBeLessThan(0.35);
  });

  it('gestão de elenco do técnico desloca a sorte p/ cima', () => {
    const countGood = (gestao: number) => {
      let good = 0;
      for (let i = 0; i < 2000; i++) {
        const arrow = formArrow(`j-${i}`, 'm1', gestao);
        if (arrow === 'excelente' || arrow === 'boa') good++;
      }
      return good;
    };
    expect(countGood(95)).toBeGreaterThan(countGood(55));
  });
});

describe('setores, estrelas e entrosamento', () => {
  it('ATA/MEI/DEF só titulares + bônus de banco + estrelas', () => {
    const lineup = selectLineup(clubs.fla);
    const sectors = teamSectors(lineup, clubs.fla.roster);
    expect(sectors.ata).toBeGreaterThan(70);
    expect(sectors.def).toBeGreaterThan(70);
    expect(sectors.geral).toBeGreaterThanOrEqual(75);
    expect(teamStars(83)).toBe(5);
    expect(teamStars(79)).toBe(4.5);
    expect(teamStars(60)).toBeLessThan(3);
  });

  it('seleção entrosa menos que clube; bloco do mesmo clube ajuda', () => {
    expect(nationalChemistry([undefined, undefined])).toBe(70);
    const block = nationalChemistry(['fla', 'fla', 'fla', 'pal', 'pal']);
    expect(block).toBeGreaterThan(70);
    expect(chemistryEffectiveBonus(70)).toBeLessThan(0);
    expect(chemistryEffectiveBonus(85)).toBe(0);
  });
});

describe('seleção dinâmica', () => {
  it('convocado acompanha evolução do clube (casamento por nome)', () => {
    const brasil = clubs.brasil;
    expect(brasil).toBeTruthy();
    const synced = syncNationalSquad(brasil, clubs);
    expect(synced.club.roster.length).toBe(brasil.roster.length);
    expect(synced.originClubIdByPlayerId.size).toBeGreaterThan(0);
  });

  it('convocação de 26 respeita cota por setor', () => {
    const pool = [...clubs.brasil.roster, ...(clubs.brasil.youthRoster || [])];
    const squad = selectNationalSquad(pool, 26);
    expect(squad.length).toBeLessThanOrEqual(26);
    expect(squad.filter((p) => p.position === 'GOL').length).toBeLessThanOrEqual(3);
  });

  it('ranking de seleções traz setores/entrosamento e Brasil no topo', () => {
    const state = { clubs, allFixtures: [], leagues: {} } as unknown as GameState;
    const rows = nationalTeamRanking(state);
    expect(rows.length).toBeGreaterThan(20);
    expect(rows[0].sectorGeral).toBeGreaterThan(75);
    expect(rows[0].chemistry).toBeGreaterThanOrEqual(70);
    const brazilIdx = rows.findIndex((r) => r.clubId === 'brasil');
    expect(brazilIdx).toBeGreaterThanOrEqual(0);
    expect(brazilIdx).toBeLessThan(8);
    const clubRows = clubPowerRows(state);
    expect(clubRows[0].stars).toBeGreaterThanOrEqual(4);
  });
});

describe('técnico com 4 atributos', () => {
  it('proficiência/gestão/desenvolvimento/leitura derivados do OVR+estilo', () => {
    const pep = coachAttributes(94, 'posse e pressão', 'Pep Guardiola');
    expect(pep.styleKey).toBe('posse');
    expect(pep.proficiencia).toBeGreaterThanOrEqual(95);
    expect(pep.desenvolvimento).toBeGreaterThan(pep.gestaoElenco - 5);
    const mou = coachAttributes(90, 'defesa e contra-ataque', 'José Mourinho');
    expect(mou.leituraJogo).toBeGreaterThan(90);
  });

  it('encaixe estilo × elenco rende ou cobra com teto', () => {
    const passingTeam = { rit: 75, pas: 88, def: 76, fis: 74 };
    const slowTeam = { rit: 70, pas: 68, def: 80, fis: 72 };
    expect(coachStyleFitBonus(94, 'posse', 'Pep Guardiola', passingTeam)).toBe(0.6);
    expect(coachStyleFitBonus(94, 'posse', 'Pep Guardiola', slowTeam)).toBeLessThan(0);
  });

  it('desenvolvimento só sub-23; leitura reage perdendo', () => {
    expect(coachDevelopmentBonusChance(94, 'posse', 'Pep Guardiola', 19)).toBeGreaterThan(0);
    expect(coachDevelopmentBonusChance(94, 'posse', 'Pep Guardiola', 28)).toBe(0);
    expect(coachComebackChance(94, 'gestão', 'Alex Ferguson')).toBeGreaterThan(0.05);
    expect(coachComebackChance(65, '', 'Genérico')).toBe(0);
  });
});

describe('formações pedra-papel-tesoura e fora de posição', () => {
  it('ciclo antissimétrico: cada formação vence 2, perde 2, empata 2', () => {
    for (const formation of ALL_FORMATIONS) {
      expect(formationsBeatenBy(formation)).toHaveLength(2);
      expect(formationsThatBeat(formation)).toHaveLength(2);
      expect(formationMatchup(formation, formation).bonus).toBe(0);
      for (const other of ALL_FORMATIONS) {
        expect(formationMatchup(formation, other).bonus + formationMatchup(other, formation).bonus).toBe(0);
      }
    }
  });

  it('escalação respeita formação do clube e encaixe nas vagas', () => {
    const lineup = selectLineup(clubs.fla);
    expect(lineup).toHaveLength(11);
    expect(lineup[0].position).toBe('GOL');
    const formation = clubs.fla.tactics?.formation || '4-3-3';
    expect(lineupPositionPenalty(lineup, formation)).toBeLessThan(4);
  });

  it('fora de posição perde força de verdade na partida', () => {
    const club = clubs.fla;
    const lineup = selectLineup(club);
    const normal = teamStrength(club, lineup);
    // Improvisa: atacante no lugar do zagueiro e vice-versa.
    const swapped = [...lineup];
    const ataIdx = swapped.findIndex((p) => p.position === 'ATA');
    const zagIdx = swapped.findIndex((p) => p.position === 'ZAG');
    const improvisedClub = { ...club, lineup: swapped.map((p) => p.id) };
    const improvised = teamStrength(improvisedClub, swapped);
    expect(ataIdx).toBeGreaterThanOrEqual(0);
    expect(zagIdx).toBeGreaterThanOrEqual(0);
    // Mesmo XI, encaixe ótimo nas vagas: força não pode cair por ordem da lista.
    expect(Math.abs(improvised.effective - normal.effective)).toBeLessThan(0.6);
    // XI só de atacantes improvisados atrás: força desaba.
    const attackers = club.roster.filter((p) => ['ATA', 'PE', 'PD'].includes(p.position));
    const gk = lineup[0];
    const crazy: Player[] = [gk, ...attackers.slice(0, 10)];
    while (crazy.length < 11) crazy.push(lineup[crazy.length]);
    const crazyStrength = teamStrength(club, crazy.slice(0, 11));
    expect(crazyStrength.effective).toBeLessThan(normal.effective - 2);
  });

  it('bônus de confronto entra na simulação sem quebrar placar', () => {
    const rng = (seed: number) => () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let homeWins = 0;
    let draws = 0;
    let goals = 0;
    const games = 300;
    for (let i = 0; i < games; i++) {
      const result = simulateMatch(clubs.fla, clubs.pal, false, undefined, {
        rng: rng(1000 + i),
        matchSeed: `sim-${i}`,
      });
      expect(result.formationMatchup).toBeTruthy();
      if (result.homeGoals > result.awayGoals) homeWins++;
      if (result.homeGoals === result.awayGoals) draws++;
      goals += result.homeGoals + result.awayGoals;
    }
    // Clássico equilibrado: mandante não vira hierarquia, empate vivo, gols sãos.
    expect(homeWins / games).toBeGreaterThan(0.25);
    expect(homeWins / games).toBeLessThan(0.65);
    expect(draws / games).toBeGreaterThan(0.12);
    expect(goals / games).toBeGreaterThan(1.6);
    expect(goals / games).toBeLessThan(4.2);
  });

  it('assignLineupToFormation ordena pelas vagas da prancheta', () => {
    const lineup = selectLineup(clubs.pal);
    const assignments = assignLineupToFormation([...lineup].reverse(), '4-3-3');
    expect(assignments).toHaveLength(11);
    expect(assignments[0].role).toBe('GOL');
    expect(assignments[0].player.position).toBe('GOL');
  });
});
