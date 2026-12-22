import { describe, expect, it } from 'vitest';
import { weeklyClubFinances, nextManagerReputation } from '@/engine/managerEngine';
import { contractExpiryOutcome } from '@/engine/contractExit';
import { careerDistribution } from '@/engine/careerBalance';
import type { Club, ManagerCareerProfile } from '@/types/game';

const club = {
  id: 'c1', name: 'Clube', division: 'B', reputation: 70, stadiumCapacity: 20000,
  roster: [{ wage: 20000 }, { wage: 15000 }], youthRoster: [],
} as unknown as Club;
const manager = (ticketPrice: number) => ({
  archetype: 'strategist', fanApproval: 70,
  stadiumUpgrades: { comfortLevel: 2, vipLevel: 1, marketingLevel: 2, ticketPrice },
} as unknown as ManagerCareerProfile);

describe('P1 lote3 técnico/fracasso', () => {
  it('ingresso: preço teto não é mais o ótimo de bilheteria', () => {
    const rev = (price: number) => weeklyClubFinances({
      club, manager: manager(price), seasonYear: 2026, playedHome: true, won: true,
    }).breakdown;
    expect(rev(50).ticketRevenue).toBeGreaterThan(rev(400).ticketRevenue);
    expect(rev(50).ticketRevenue).toBeGreaterThan(rev(200).ticketRevenue);
    expect(rev(50).attendance).toBeGreaterThan(rev(200).attendance);
    expect(rev(200).fanDelta).toBeLessThan(0);
    expect(rev(30).fanDelta).toBeGreaterThan(0);
  });

  it('reputação do técnico sobe vencendo e cai demitido', () => {
    const win = nextManagerReputation({ current: 50, boardConfidence: 80, fanApproval: 80, won: true, drew: false });
    const lose = nextManagerReputation({ current: 50, boardConfidence: 30, fanApproval: 30, won: false, drew: false });
    const fired = nextManagerReputation({ current: 50, boardConfidence: 10, fanApproval: 20, won: false, drew: false, dismissed: true });
    expect(win).toBeGreaterThan(50);
    expect(lose).toBeLessThan(50);
    expect(fired).toBeLessThan(42);
  });

  it('fim de contrato: rende renova, não rende vira agente livre', () => {
    const renew = contractExpiryOutcome({ overall: 76, clubReputation: 70, currentWage: 10000, averageRating: 7.2 });
    expect(renew.renewed).toBe(true);
    expect(renew.contractWeeks).toBeGreaterThanOrEqual(96);
    expect(renew.weeklyWage).toBeGreaterThanOrEqual(10000);
    const released = contractExpiryOutcome({ overall: 58, clubReputation: 85, currentWage: 30000, averageRating: 6.1 });
    expect(released.renewed).toBe(false);
    expect(released.weeklyWage).toBe(0);
    expect(released.message).toContain('agente livre');
  });

  it('progressão por temporada dentro da faixa (sem salto nem platô)', () => {
    const d = careerDistribution('silent', 64);
    const at = (age: number) => d.rows.find((r) => r.age === age)!.overall.median;
    expect(at(20) - at(17)).toBeGreaterThanOrEqual(9);
    expect(at(20) - at(17)).toBeLessThanOrEqual(18);
    expect(at(26) - at(23)).toBeGreaterThanOrEqual(2);
    expect(at(26) - at(23)).toBeLessThanOrEqual(8);
    expect(d.peak.median).toBeGreaterThanOrEqual(79);
    expect(d.peak.median).toBeLessThanOrEqual(87);
  }, 120000);
});
