import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { REAL_TEAM_ROLES } from '@/data/teamRolesSeed';
import { applyTeamRoles, resolveTeamRoles, roleScore } from '@/engine/teamRoles';
import { simulateMatch } from '@/engine/quickSim';
import type { Club } from '@/types/game';

function buildWorld() {
  return applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });
}

const nameOf = (club: Club, id?: string) => club.roster.find((p) => p.id === id)?.name;

describe('capitães e batedores reais', () => {
  const clubs = buildWorld();

  it('famosos com capitão/batedores da vida real', () => {
    expect(nameOf(clubs.fla, clubs.fla.captainPlayerId)).toBe('Bruno Henrique');
    expect(nameOf(clubs.fla, clubs.fla.penaltyTakerPlayerId)).toBe('Arrascaeta');
    expect(nameOf(clubs.pal, clubs.pal.captainPlayerId)).toBe('Gustavo Gómez');
    expect(nameOf(clubs.san, clubs.san.captainPlayerId)).toBe('Neymar');
    expect(nameOf(clubs.san, clubs.san.freeKickTakerPlayerId)).toBe('Neymar');
    expect(nameOf(clubs.cam, clubs.cam.penaltyTakerPlayerId)).toBe('Hulk');
    expect(nameOf(clubs.mci, clubs.mci.penaltyTakerPlayerId)).toBe('Erling Haaland');
    expect(nameOf(clubs.rma, clubs.rma.penaltyTakerPlayerId)).toBe('Kylian Mbappé');
    expect(nameOf(clubs.rma, clubs.rma.cornerTakerPlayerId)).toBe('Trent Alexander-Arnold');
    expect(nameOf(clubs.bar, clubs.bar.penaltyTakerPlayerId)).toBe('Robert Lewandowski');
    expect(nameOf(clubs.liv, clubs.liv.captainPlayerId)).toBe('Virgil van Dijk');
    expect(nameOf(clubs.liv, clubs.liv.penaltyTakerPlayerId)).toBe('Mohamed Salah');
    expect(nameOf(clubs.inter_miami, clubs.inter_miami.captainPlayerId)).toBe('Lionel Messi');
    expect(nameOf(clubs.al_nassr, clubs.al_nassr.penaltyTakerPlayerId)).toBe('Cristiano Ronaldo');
    expect(nameOf(clubs.brasil, clubs.brasil.captainPlayerId)).toBe('Marquinhos');
    expect(nameOf(clubs.argentina, clubs.argentina.freeKickTakerPlayerId)).toBe('Lionel Messi');
    expect(nameOf(clubs.portugal, clubs.portugal.captainPlayerId)).toBe('Cristiano Ronaldo');
  });

  it('todo clube tem os 4 papéis preenchidos com jogador do elenco', () => {
    for (const club of Object.values(clubs)) {
      if (!club.roster?.length) continue;
      for (const id of [club.captainPlayerId, club.penaltyTakerPlayerId, club.freeKickTakerPlayerId, club.cornerTakerPlayerId]) {
        expect(id, club.id).toBeTruthy();
        expect(club.roster.some((p) => p.id === id), `${club.id} papel fora do elenco`).toBe(true);
      }
      // Goleiro não bate pênalti/falta/escanteio no fallback nem no real.
      for (const id of [club.penaltyTakerPlayerId, club.freeKickTakerPlayerId, club.cornerTakerPlayerId]) {
        expect(club.roster.find((p) => p.id === id)?.position, club.id).not.toBe('GOL');
      }
    }
  });

  it('nome real da tabela existe no elenco (sem nome morto)', () => {
    let checked = 0;
    for (const [clubId, roles] of Object.entries(REAL_TEAM_ROLES)) {
      const club = clubs[clubId];
      expect(club, `clube ${clubId} da tabela não existe`).toBeTruthy();
      const resolved = resolveTeamRoles(club);
      // Pelo menos 3 dos 4 papéis vêm do nome real.
      expect(resolved.fromReal.length, `${clubId} ${JSON.stringify(roles)}`).toBeGreaterThanOrEqual(3);
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(80);
  });

  it('fallback escolhe o melhor atributo entre titulares', () => {
    const club = Object.values(clubs).find((c) => !REAL_TEAM_ROLES[c.id] && c.roster.length >= 11)!;
    const roles = resolveTeamRoles(club);
    const starters = (club.lineup || []).map((id) => club.roster.find((p) => p.id === id)!).filter(Boolean);
    const pool = starters.length >= 7 ? starters : club.roster;
    const bestPenalty = [...pool].filter((p) => p.position !== 'GOL')
      .sort((a, b) => roleScore(b, 'penalty') - roleScore(a, 'penalty'))[0];
    expect(roles.penaltyTakerPlayerId).toBe(bestPenalty.id);
    expect(roles.fromReal).toEqual([]);
  });

  it('papel do jogador do usuário não é sobrescrito', () => {
    const fla = { ...clubs.fla, captainPlayerId: 'player-user-1', penaltyTakerPlayerId: 'player-user-1' };
    const out = applyTeamRoles({ fla });
    expect(out.fla.captainPlayerId).toBe('player-user-1');
    expect(out.fla.penaltyTakerPlayerId).toBe('player-user-1');
    expect(nameOf(out.fla, out.fla.freeKickTakerPlayerId)).toBe('Arrascaeta');
  });

  it('gol de pênalti na simulação é do batedor oficial', () => {
    let penalties = 0;
    let byTaker = 0;
    for (let i = 0; i < 120; i++) {
      const r = simulateMatch(clubs.fla, clubs.pal, false, undefined, { rng: (() => { let s = i * 7919 + 13; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })() });
      for (const g of r.scorers) {
        if (g.isPenalty) {
          penalties++;
          const club = g.clubId === 'fla' ? clubs.fla : clubs.pal;
          if (g.playerId === club.penaltyTakerPlayerId) byTaker++;
        }
      }
    }
    expect(penalties).toBeGreaterThan(5);
    expect(byTaker).toBe(penalties);
  });
});
