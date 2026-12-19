import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { REAL_COACHES, REAL_COACH_LEGENDS } from '@/data/realWorldSeed';
import { coachArchetype, coachImpact, coachOfferAppeal, coachSignatureLabel, coachSignatureLevel, coachTrainingBonusChance, genericCoachRating } from '@/engine/coachImpact';
import { selectLineup, teamStrength } from '@/engine/managerEngine';

function buildWorld() {
  return applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });
}

describe('OVR dos técnicos: coerência', () => {
  it('atuais e lendas em faixa sã, topo certo', () => {
    for (const [, , , , rating] of [...REAL_COACHES, ...REAL_COACH_LEGENDS]) {
      expect(rating).toBeGreaterThanOrEqual(80);
      expect(rating).toBeLessThanOrEqual(96);
    }
    const byName = new Map([...REAL_COACHES, ...REAL_COACH_LEGENDS].map(([n, , , , r]) => [n, r]));
    expect(byName.get('Pep Guardiola')).toBe(94);
    expect(byName.get('Carlo Ancelotti')).toBe(93);
    expect(byName.get('Alex Ferguson')).toBe(96);
    expect(byName.get('Johan Cruyff')).toBe(95);
    expect(byName.get('Abel Ferreira')).toBeGreaterThan(byName.get('Mano Menezes')!);
    // Nenhuma lenda abaixo de técnico atual mediano (Joel era o outlier 80).
    expect(Math.min(...REAL_COACH_LEGENDS.map((c) => c[4]))).toBeGreaterThanOrEqual(84);
  });

  it('OVR e estilo entram no clube (não são mais descartados)', () => {
    const clubs = buildWorld();
    expect(clubs.mci.coachName).toBe('Pep Guardiola');
    expect(clubs.mci.coachRating).toBe(94);
    expect(clubs.mci.coachStyle).toContain('pressão');
    expect(clubs.pal.coachRating).toBe(89);
    expect(clubs.brasil.coachName).toBe('Carlo Ancelotti');
    expect(clubs.brasil.coachRating).toBe(93);
    // Nenhum técnico da tabela órfão (seleção casava errado: "Seleção do Brasil" × "Brasil").
    const coachNames = new Set(Object.values(clubs).map((c) => c.coachName));
    for (const [name] of REAL_COACHES) expect(coachNames.has(name), name).toBe(true);
    // Todo clube tem OVR de técnico, inclusive fora da base real.
    for (const club of Object.values(clubs)) {
      expect(club.coachRating, club.id).toBeGreaterThanOrEqual(56);
      expect(club.coachRating, club.id).toBeLessThanOrEqual(96);
    }
  });

  it('genérico deriva da reputação, estável por clube', () => {
    expect(genericCoachRating('abc', 90)).toBeGreaterThan(genericCoachRating('abc', 40));
    expect(genericCoachRating('abc', 70)).toBe(genericCoachRating('abc', 70));
    expect(genericCoachRating('abc', 100)).toBeLessThanOrEqual(86);
  });
});

describe('OVR dos técnicos: efeito no jogo', () => {
  it('bônus com teto e inclinação pelo estilo', () => {
    expect(coachImpact(94, 'posse e pressão alta').effective).toBeCloseTo(1.4); // assinatura III, teto
    expect(coachImpact(94, 'posse e pressão alta').attack).toBeGreaterThan(coachImpact(94).attack);
    expect(coachImpact(89, 'defesa compacta e contra-ataque').defense)
      .toBeGreaterThan(coachImpact(89, 'defesa compacta e contra-ataque').attack);
    expect(coachImpact(65).effective).toBeCloseTo(-0.6);
    expect(coachImpact(99).effective).toBeLessThanOrEqual(1.4);
    expect(coachImpact(undefined).effective).toBe(0);
  });

  it('time com técnico de elite é mais forte que o mesmo elenco com técnico fraco', () => {
    const clubs = buildWorld();
    const base = clubs.pal;
    const elite = { ...base, coachRating: 94, coachStyle: 'posse e pressão alta' };
    const fraco = { ...base, coachRating: 62, coachStyle: undefined };
    const lineup = selectLineup(base);
    const diff = teamStrength(elite, lineup).effective - teamStrength(fraco, lineup).effective;
    expect(diff).toBeGreaterThan(1.5);
    expect(diff).toBeLessThan(2.6);
  });

  it('treinador-usuário substitui o NPC (sem somar os dois)', () => {
    const clubs = buildWorld();
    const base = clubs.mci;
    const lineup = selectLineup(base);
    const comNpc = teamStrength(base, lineup).effective;
    const comoUsuario = teamStrength(base, lineup, { clubId: base.id }).effective;
    expect(comNpc).toBeGreaterThan(comoUsuario);
  });

  it('assinatura 3 níveis com arquétipo pelo estilo/nome', () => {
    expect(coachSignatureLevel(94)).toBe(3);
    expect(coachSignatureLevel(90)).toBe(2);
    expect(coachSignatureLevel(87)).toBe(1);
    expect(coachSignatureLevel(80)).toBe(0);
    expect(coachArchetype('Pep Guardiola', 'posse e pressão alta')).toContain('Posse');
    expect(coachArchetype('José Mourinho', 'defesa organizada e contra-ataque')).toContain('Muralha');
    expect(coachArchetype('Alex Ferguson', '')).toContain('Gestão');
    expect(coachSignatureLabel('Pep Guardiola', 94, 'posse e pressão alta')).toContain('III · Lenda do banco');
    expect(coachSignatureLabel('Mano Menezes', 80, 'solidez defensiva')).toBe('');
    // Assinatura amplifica mas com teto: III > II > I > sem, ninguém passa de 1,4.
    expect(coachImpact(93).effective).toBeGreaterThan(coachImpact(90).effective);
    expect(coachImpact(90).effective).toBeGreaterThan(coachImpact(87).effective);
    expect(coachImpact(96).effective).toBeLessThanOrEqual(1.4);
  });

  it('treino e oferta escalam com o OVR', () => {
    expect(coachTrainingBonusChance(94)).toBeCloseTo(0.4);
    expect(coachTrainingBonusChance(89)).toBeCloseTo(0.2);
    expect(coachTrainingBonusChance(80)).toBe(0);
    expect(coachOfferAppeal(94)).toBe(24);
    expect(coachOfferAppeal(65)).toBeLessThan(0);
  });
});
