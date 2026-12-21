import { describe, expect, it } from 'vitest';
import {
  careerDistribution,
  careerDistributionMarkdown,
  type CareerPath,
} from '@/engine/careerBalance';
import { applyTrainingGain } from '@/engine/progression';
import { simulatedBaseRating, simulatedMatchRating } from '@/engine/quickSim';
import { offeredWageFor, pickTransferCandidate } from '@/engine/economyRules';
import type { PlayerCareerProfile } from '@/types/game';

// Regressão da carreira estacionando (21/12/2026): só os atributos do foco
// subiam e o resto congelava na criação — teto determinístico por posição
// (MC 62, ATA 68, MEI 65, GOL 84), pico mediano 68, nota silenciosa
// uniforme 5,8–6,4 e farm de minigame +144 pontos/temporada (pico 88).
// As faixas abaixo são de distribuição (p10/mediana/p90 por idade), não de
// uma carreira só: platô, parede de proposta ou farm quebram o teste.
describe('distribuição de carreiras longas (17→36)', () => {
  const paths: CareerPath[] = ['silent', 'moments', 'trainingFarm'];
  const dist = Object.fromEntries(
    paths.map((path) => [path, careerDistribution(path, 64)]),
  ) as Record<CareerPath, ReturnType<typeof careerDistribution>>;
  for (const path of paths) console.log(careerDistributionMarkdown(path, dist[path]));

  const at = (path: CareerPath, age: number) =>
    dist[path].rows.find((r) => r.age === age)!;

  it('silencioso sobe a escada sem platô ~68–73', () => {
    expect(at('silent', 20).overall.median).toBeGreaterThanOrEqual(61);
    expect(at('silent', 20).overall.median).toBeLessThanOrEqual(70);
    expect(at('silent', 23).overall.median).toBeGreaterThanOrEqual(70);
    expect(at('silent', 26).overall.median).toBeGreaterThanOrEqual(74);
    expect(at('silent', 29).overall.median).toBeGreaterThanOrEqual(77);
    // Sem parede: continua subindo depois dos 23 e o pico é no auge.
    expect(at('silent', 29).overall.median - at('silent', 23).overall.median)
      .toBeGreaterThanOrEqual(4);
    expect(dist.silent.peak.median).toBeGreaterThanOrEqual(79);
    expect(dist.silent.peak.median).toBeLessThanOrEqual(87);
    expect(dist.silent.peak.p10).toBeGreaterThanOrEqual(73);
    expect(dist.silent.peak.p90).toBeLessThanOrEqual(90);
    expect(dist.silent.peakAgeMedian).toBeGreaterThanOrEqual(26);
    expect(dist.silent.peakAgeMedian).toBeLessThanOrEqual(32);
    // Veterano cai, mas não desaba (antes mediano 56 aos 35).
    expect(at('silent', 35).overall.median).toBeGreaterThanOrEqual(70);
  }, 120000);

  it('nenhuma posição tem teto próprio baixo nem alto demais', () => {
    const byPosition = new Map<string, number[]>();
    for (const run of dist.silent.runs) {
      byPosition.set(run.position, [...(byPosition.get(run.position) || []), run.peakOverall]);
    }
    for (const [position, peaks] of byPosition) {
      const sorted = [...peaks].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      expect(median, position).toBeGreaterThanOrEqual(74);
      expect(median, position).toBeLessThanOrEqual(90);
    }
  });

  it('momentos recompensa sem virar outro jogo', () => {
    expect(dist.moments.peak.median).toBeGreaterThanOrEqual(dist.silent.peak.median + 1);
    expect(dist.moments.peak.median).toBeLessThanOrEqual(dist.silent.peak.median + 6);
    expect(at('moments', 23).overall.median)
      .toBeGreaterThanOrEqual(at('silent', 23).overall.median);
  });

  it('farm de treino não quebra a escada (e ainda recompensa)', () => {
    // Pior caso: 3 ganhos/semana a carreira inteira, sempre no atributo
    // treinável mais fraco. Antes: OVR mediano 82 já aos 20.
    expect(at('trainingFarm', 20).overall.median)
      .toBeLessThanOrEqual(at('silent', 20).overall.median + 6);
    expect(dist.trainingFarm.peak.median)
      .toBeLessThanOrEqual(dist.silent.peak.median + 7);
    expect(dist.trainingFarm.peak.median)
      .toBeGreaterThanOrEqual(dist.silent.peak.median);
  });

  it('proposta e salário acompanham a subida', () => {
    expect(dist.silent.reachedRank4Share).toBeGreaterThanOrEqual(0.8);
    expect(dist.silent.reachedRank5Share).toBeGreaterThanOrEqual(0.5);
    expect(dist.silent.proposalsMedian).toBeGreaterThanOrEqual(15);
    expect(at('silent', 29).weeklyWage.median).toBeGreaterThanOrEqual(40000);
    expect(at('silent', 29).weeklyWage.median)
      .toBeGreaterThanOrEqual(at('silent', 20).weeklyWage.median * 5);
  });
});

describe('peças do balanceamento', () => {
  it('nota simulada lê o nível: dominar > no nível > fora de nível', () => {
    const dominating = simulatedBaseRating(78, 62, 0.5);
    const atLevel = simulatedBaseRating(70, 70, 0.5);
    const outclassed = simulatedBaseRating(62, 78, 0.5);
    expect(dominating).toBeGreaterThan(atLevel + 0.5);
    expect(atLevel).toBeGreaterThan(outclassed + 0.5);
    expect(atLevel).toBeGreaterThanOrEqual(6.2);
    expect(atLevel).toBeLessThanOrEqual(6.6);
    const withGoal = simulatedMatchRating({
      overall: 70, opponentOverall: 70, position: 'ATA',
      goals: 1, assists: 0, cleanSheet: false, won: true, lost: false, noise: 0.5,
    });
    expect(withGoal).toBeGreaterThan(7.5);
  });

  it('oferta ancora no salário justo da divisão alvo', () => {
    // Série D ganhando R$ 3 mil, OVR 78: clube da Série A paga o salto,
    // não só +15–45% sobre o salário baixo.
    const anchored = offeredWageFor({ division: 'A' }, 3000, () => 0.5, { overall: 78, reputation: 60 });
    const legacy = offeredWageFor({ division: 'A' }, 3000, () => 0.5);
    expect(legacy).toBeLessThan(5000);
    expect(anchored).toBeGreaterThan(30000);
  });

  it('sondagem prefere salto de divisão a troca lateral', () => {
    const lateral = { division: 'B' as const, reputation: 70 };
    const jump = { division: 'A' as const, reputation: 70 };
    let jumps = 0;
    let s = 42;
    const rng = () => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    };
    for (let i = 0; i < 200; i++) {
      if (pickTransferCandidate([lateral, jump], 3, rng) === jump) jumps++;
    }
    expect(jumps).toBeGreaterThan(140); // ~86% esperado, uniforme seria ~50%
  });

  it('treino é fracionário: 3 ganhos não viram +3 inteiros', () => {
    let profile = {
      age: 18, position: 'ATA', potential: 90, reputation: 20,
      attributes: {
        pace: 60, dribbling: 60, tackling: 45, defending: 45, attacking: 60,
        finishing: 60, passing: 60, positioning: 60, heading: 55, crossing: 55,
        shooting: 60, jumping: 55, playmaker: 55, elasticity: 45,
      },
      trainingProgress: {},
    } as unknown as PlayerCareerProfile;
    for (let i = 0; i < 3; i++) {
      profile = applyTrainingGain(profile, 'finishing').updatedProfile;
    }
    expect(profile.attributes.finishing).toBe(60);
    expect(profile.trainingProgress?.finishing).toBeCloseTo(0.21, 2);
  });
});
