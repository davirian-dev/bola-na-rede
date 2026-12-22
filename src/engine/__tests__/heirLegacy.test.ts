import { describe, expect, it } from 'vitest';
import { buildHeirInheritance, dynastyShadowHeadline, legacyManagerOffers } from '@/engine/heirLegacy';
import { fairWeeklyWage, renegotiateWage, weeklyLivingCost } from '@/engine/economyRules';
import { progressPlayerAttributes } from '@/engine/progression';
import { resolveMoment } from '@/engine/momentPhysics';
import type { PlayerCareerProfile } from '@/types/game';

const parent = {
  name: 'Davi Rian', overall: 82, potential: 88, bankBalance: 1000000, reputation: 80,
  attributes: { pace: 90, dribbling: 88, finishing: 92, shooting: 85, passing: 70, playmaker: 68, defending: 40, tackling: 38, heading: 60, crossing: 65, attacking: 86, positioning: 80, elasticity: 30 },
  family: [],
} as unknown as PlayerCareerProfile;

describe('herança e legado', () => {
  it('filho herda dinheiro, fama, genes e potencial', () => {
    const h = buildHeirInheritance(parent, 3);
    expect(h.inheritedMoney).toBe(300000);
    expect(h.startingReputation).toBeGreaterThan(40);
    // regressão à média + variação genética: filho de craque pode não vingar
    expect(h.potential).toBeGreaterThanOrEqual(79);
    expect(h.potential).toBeLessThanOrEqual(91);
    expect(h.attributeBoosts.finishing).toBeGreaterThan(0);
    expect(h.surname).toBe('Rian');
  });
  it('legado abre ofertas de técnico além da casa', () => {
    const clubs = {
      casa: { id: 'casa', name: 'Casa FC', division: 'D', reputation: 50 },
      grande: { id: 'grande', name: 'Grande FC', division: 'A', reputation: 90 },
      medio: { id: 'medio', name: 'Médio FC', division: 'B', reputation: 70 },
    };
    const offers = legacyManagerOffers({ clubId: 'casa', overall: 82, reputation: 80 }, 3, clubs);
    expect(offers[0].clubId).toBe('casa');
    expect(offers.length).toBeGreaterThan(1);
  });
});

describe('economia da simulação', () => {
  it('salário justo sobe com OVR e divisão; renegocia', () => {
    expect(fairWeeklyWage({ overall: 82, division: 'B', reputation: 70 }))
      .toBeGreaterThan(fairWeeklyWage({ overall: 62, division: 'D', reputation: 30 }) * 4);
    const r = renegotiateWage(3600, { overall: 82, division: 'B', reputation: 70 });
    expect(r.changed).toBe(true);
    expect(r.wage).toBeGreaterThan(10000);
  });
  it('custo de vida come parte do salário', () => {
    expect(weeklyLivingCost(3600)).toBe(1860);
  });
});

describe('declínio e performance', () => {
  const mk = (age: number) => ({
    ...parent, age, position: 'ATA', trainingFocus: 'finishing', isYouthTeam: false,
    energy: 90, morale: 70, weeklyWage: 1000, reputation: 50,
    stats: { matchesPlayed: 10, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7 },
    attributes: { ...parent.attributes, pace: 80, physical: 80 },
    overall: 80, potential: 88,
  }) as unknown as PlayerCareerProfile;
  it('veterano 34 perde OVR em uma temporada', () => {
    let p = mk(34);
    p = progressPlayerAttributes(p, 7, { playedMatch: true }).updatedProfile;
    const start = p.overall;
    for (let w = 0; w < 47; w++) p = progressPlayerAttributes(p, 7, { playedMatch: true }).updatedProfile;
    expect(p.overall).toBeLessThan(start);
  });
  it('nota alta evolui mais que nota baixa', () => {
    const run = (rating: number) => {
      let p = { ...mk(19), overall: 60, potential: 90, attributes: { ...parent.attributes, finishing: 60, shooting: 60, attacking: 60 } } as PlayerCareerProfile;
      for (let w = 0; w < 48; w++) p = progressPlayerAttributes(p, rating, { playedMatch: true }).updatedProfile;
      return p.attributes.finishing;
    };
    expect(run(9)).toBeGreaterThan(run(5));
  });
});

describe('arena: atributo importa', () => {
  const rate = (attribute: number) => {
    let goals = 0;
    for (let i = 0; i < 300; i++) {
      const r = resolveMoment({ typeId: 'colocado', seed: `arena-${i}`, aimX: 0.75, aimY: 0.35, power: 0.85, attribute, opponentOverall: 90 });
      if (r.outcome === 'goal') goals++;
    }
    return goals / 300;
  };
  it('85 converte bem mais que 55 contra goleiro 90', () => {
    expect(rate(85)).toBeGreaterThan(rate(55) + 0.12);
  });
});

describe('dinastia equilibrada', () => {
  const weak = { ...parent, overall: 62, potential: 66, reputation: 30 } as unknown as PlayerCareerProfile;
  it('potencial varia com genética e filho de comum não nasce craque garantido', () => {
    const low = buildHeirInheritance(parent, 3, () => 0).potential;
    const high = buildHeirInheritance(parent, 3, () => 0.999).potential;
    expect(high - low).toBeGreaterThanOrEqual(10);
    expect(buildHeirInheritance(weak, 0, () => 0.5).potential).toBeLessThan(72);
  });
  it('10 gerações não inflam: média do potencial fica estável', () => {
    let seed = 42; const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    let pot = 88; const means: number[] = [];
    for (let gen = 0; gen < 10; gen++) {
      let sum = 0;
      for (let i = 0; i < 200; i++) {
        const h = buildHeirInheritance({ ...parent, potential: pot, overall: pot - 6 } as unknown as PlayerCareerProfile, 2, rng);
        sum += h.potential;
      }
      pot = sum / 200; means.push(pot);
    }
    expect(means[9]).toBeLessThan(90);
    expect(means[9]).toBeGreaterThan(68);
  });
  it('sombra do pai vira manchete por faixa e superação', () => {
    expect(dynastyShadowHeadline('Filho Rian', 'Davi Rian', 5, 100)).toBeNull();
    expect(dynastyShadowHeadline('Filho Rian', 'Davi Rian', 50, 100)?.headline).toContain('Sombra do pai');
    expect(dynastyShadowHeadline('Filho Rian', 'Davi Rian', 101, 100)?.headline).toContain('supera o pai');
  });
});
