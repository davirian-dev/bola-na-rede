// ==============================================================================
// BOLA NA REDE: CARREIRA - HARNESS DE BALANCEAMENTO
// Simulação determinística (seeds fixas) de lances, progressão de temporada e
// economia, comparada com alvos explícitos. Rodar via teste de regressão
// (balanceHarness.test.ts) — se um parâmetro central sair do alvo, o teste
// quebra e o relatório antes/depois mostra onde.
// ==============================================================================

import { MOMENT_TYPES, MomentTypeId, resolveMoment } from '@/engine/momentPhysics';
import { progressPlayerAttributes } from '@/engine/progression';
import { clubWageCap, offeredWageFor, sponsorWeeklyIncome } from '@/engine/economyRules';
import { PlayerCareerProfile, Position, SponsorContract } from '@/types/game';
import { packFor } from '@/engine/positionPacks';

export interface BalanceTarget {
  id: string;
  label: string;
  min: number;
  max: number;
  unit: string;
}

export const BALANCE_TARGETS: BalanceTarget[] = [
  { id: 'moment_success_mid', label: 'Acerto de lance (atributo 70)', min: 0.35, max: 0.75, unit: 'taxa' },
  { id: 'moment_success_elite', label: 'Acerto de lance (atributo 90)', min: 0.5, max: 0.9, unit: 'taxa' },
  { id: 'penalty_conversion', label: 'Conversão de pênalti (atributo 75)', min: 0.55, max: 0.9, unit: 'taxa' },
  { id: 'ovr_gain_young', label: 'Ganho de OVR/temporada (jovem titular)', min: 3, max: 12, unit: 'OVR' },
  { id: 'ovr_gain_prime', label: 'Ganho de OVR/temporada (auge 26a)', min: 0, max: 6, unit: 'OVR' },
  { id: 'wage_ratio_a_d', label: 'Salário teto Série A ÷ Série D', min: 3, max: 40, unit: 'x' },
  { id: 'sponsor_share', label: 'Patrocínio semanal ÷ salário base', min: 0, max: 1.5, unit: 'x' },
];

export interface BalanceReport {
  metrics: Record<string, number>;
  byMomentType: { typeId: string; successRate: number; goalRate: number }[];
  verdicts: { target: BalanceTarget; value: number; ok: boolean }[];
  allOk: boolean;
}

function momentRates(attribute: number, seeds = 120) {
  const byType: BalanceReport['byMomentType'] = [];
  let success = 0;
  let total = 0;
  for (const def of Object.values(MOMENT_TYPES)) {
    let ok = 0;
    let goals = 0;
    for (let i = 0; i < seeds; i++) {
      const result = resolveMoment({
        typeId: def.id as MomentTypeId,
        seed: `balance-${def.id}-${i}`,
        aimX: def.kind === 'pass' ? 0 : 0.55, // mira no companheiro (aim 0 = receiver)
        aimY: def.kind === 'pass' ? 0.45 : 0.35,
        power: 0.85,
        attribute,
        opponentOverall: 72,
      });
      if (result.success) ok += 1;
      if (result.outcome === 'goal') goals += 1;
    }
    byType.push({ typeId: def.id, successRate: ok / seeds, goalRate: goals / seeds });
    success += ok;
    total += seeds;
  }
  return { overall: success / total, byType };
}

function penaltyRate(attribute: number, seeds = 200): number {
  let goals = 0;
  for (let i = 0; i < seeds; i++) {
    const result = resolveMoment({
      typeId: 'penalti', seed: `balance-pen-${i}`,
      aimX: 0.7, aimY: 0.3, power: 0.85, attribute, opponentOverall: 72,
    });
    if (result.outcome === 'goal') goals += 1;
  }
  return goals / seeds;
}

function seasonOvrGain(age: number, position: Position, startOverall: number): number {
  let profile = {
    id: 'balance', name: 'Balance', nickname: 'B', age, position,
    style: 'equilibrado', clubId: 'c', isYouthTeam: false, height: 180, weight: 75,
    preferredFoot: 'right', jerseyNumber: 10, specialties: [], careerLength: 'normal',
    matchSimSystem: 'interactive', energyDrinksCount: 0, staff: {}, sponsors: [],
    trainingFocus: packFor(position).recommendedFocus,
    attributes: {
      pace: startOverall, dribbling: startOverall, tackling: startOverall,
      defending: startOverall, attacking: startOverall, finishing: startOverall,
      passing: startOverall, positioning: startOverall, heading: startOverall,
      crossing: startOverall, shooting: startOverall, jumping: startOverall,
      playmaker: startOverall, elasticity: startOverall,
    },
    overall: startOverall, potential: Math.min(95, startOverall + 25),
    energy: 90, morale: 75, weeklyWage: 1000, bankBalance: 0, reputation: 50,
    relationshipManager: 70, relationshipFans: 60, relationshipFamily: 80,
    stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7 },
    lifestyleAssets: [],
  } as unknown as PlayerCareerProfile;
  for (let week = 0; week < 48; week++) {
    profile = progressPlayerAttributes(profile, 7.2, { playedMatch: week % 2 === 0 }).updatedProfile;
  }
  return profile.overall - startOverall;
}

export function runBalanceHarness(): BalanceReport {
  const mid = momentRates(70);
  const elite = momentRates(90);
  const sponsor: SponsorContract[] = [{
    id: 's1', brandName: 'Marca Local', category: 'lifestyle', weeklyPay: 800,
    goalBonus: 200, weeksRemaining: 20, logo: '🏷️',
  }];
  const metrics: Record<string, number> = {
    moment_success_mid: Number(mid.overall.toFixed(3)),
    moment_success_elite: Number(elite.overall.toFixed(3)),
    penalty_conversion: Number(penaltyRate(75).toFixed(3)),
    ovr_gain_young: seasonOvrGain(18, 'ATA', 57),
    ovr_gain_prime: seasonOvrGain(26, 'MEI', 78),
    wage_ratio_a_d: Number((clubWageCap({ division: 'A' }) / Math.max(1, clubWageCap({ division: 'D' }))).toFixed(2)),
    sponsor_share: Number((sponsorWeeklyIncome(sponsor, 1) / 1200).toFixed(3)),
    offered_wage_a: offeredWageFor({ division: 'A' }, 1200, () => 0.5),
  };
  const verdicts = BALANCE_TARGETS.map((target) => {
    const value = metrics[target.id];
    return { target, value, ok: value >= target.min && value <= target.max };
  });
  return { metrics, byMomentType: mid.byType, verdicts, allOk: verdicts.every((v) => v.ok) };
}

export function balanceReportMarkdown(report: BalanceReport): string {
  const lines = [
    '# Balanceamento — harness de simulação',
    '',
    '| Métrica | Valor | Alvo | Status |',
    '|---|---|---|---|',
    ...report.verdicts.map((v) =>
      `| ${v.target.label} | ${v.value} ${v.target.unit} | ${v.target.min}–${v.target.max} | ${v.ok ? '✅' : '⚠️ fora do alvo'} |`),
    '',
    '## Acerto por tipo de lance (atributo 70, 120 seeds cada)',
    '',
    '| Lance | Acerto | Gol |',
    '|---|---|---|',
    ...report.byMomentType.map((t) =>
      `| ${t.typeId} | ${Math.round(t.successRate * 100)}% | ${Math.round(t.goalRate * 100)}% |`),
  ];
  return lines.join('\n');
}
