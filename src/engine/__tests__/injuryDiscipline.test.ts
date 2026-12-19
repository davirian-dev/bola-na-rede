import { describe, expect, it } from 'vitest';
import {
  INJURY_CATALOG,
  rollInjuryKind,
  suspensionForCards,
  weeklyRecoveryStep,
} from '@/engine/injuryDiscipline';
import { rollMatchInjury } from '@/engine/progression';
import { useGameStore } from '@/store/gameStore';

// Auditoria 18/12/2026: lesão sem tipo (uniforme 1–6 sem) e suspensão
// nunca aplicada (vermelho não tirava ninguém do próximo jogo).
describe('lesão com variedade', () => {
  it('catálogo ponderado soma 1 e cobre leve a grave', () => {
    expect(INJURY_CATALOG.reduce((a, k) => a + k.weight, 0)).toBeCloseTo(1);
    expect(INJURY_CATALOG.length).toBeGreaterThanOrEqual(6);
  });

  it('roll baixo = contusão leve, roll alto = ligamento grave e longo', () => {
    const leve = rollInjuryKind(22, 0.01, 0.5);
    expect(leve.label).toBe('Contusão');
    expect(leve.severity).toBe('leve');
    expect(leve.weeks).toBeLessThanOrEqual(2);

    const grave = rollInjuryKind(22, 0.995, 0.5);
    expect(grave.label).toContain('ligamento');
    expect(grave.severity).toBe('grave');
    expect(grave.weeks).toBeGreaterThanOrEqual(16);
  });

  it('maioria das lesões é leve/moderada, grave é rara', () => {
    let graves = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      if (rollInjuryKind(25, i / n, 0.5).severity === 'grave') graves++;
    }
    expect(graves / n).toBeLessThan(0.2);
    expect(graves / n).toBeGreaterThan(0.02);
  });

  it('fisio acelera lesão longa, não muda lesão curta', () => {
    expect(weeklyRecoveryStep(10, true)).toBe(8);
    expect(weeklyRecoveryStep(10, false)).toBe(9);
    expect(weeklyRecoveryStep(2, true)).toBe(1);
    expect(weeklyRecoveryStep(0, true)).toBe(0);
  });

  it('rollMatchInjury compat segue null sem lesão e semanas com lesão', () => {
    expect(rollMatchInjury(20, 0.5, 0.5)).toBeNull();
    const weeks = rollMatchInjury(20, 0.001, 0.01);
    expect(weeks).toBeGreaterThanOrEqual(1);
    expect(weeks).toBeLessThanOrEqual(2);
  });
});

describe('suspensão por cartão', () => {
  const base = { yellowsThisMatch: 0, secondYellowReds: 0, directReds: 0, accumulatedYellowsBefore: 0 };

  it('vermelho direto = 1 jogo fora; agressão = 2', () => {
    expect(suspensionForCards({ ...base, directReds: 1, directRedReasons: ['Vermelho direto por falta perigosa como último homem'] }).suspensionMatches).toBe(1);
    expect(suspensionForCards({ ...base, directReds: 1, directRedReasons: ['Vermelho direto por agressão fora do lance'] }).suspensionMatches).toBe(2);
  });

  it('2º amarelo = 1 jogo e não entra no acúmulo', () => {
    const r = suspensionForCards({ ...base, yellowsThisMatch: 2, secondYellowReds: 1, accumulatedYellowsBefore: 2 });
    expect(r.suspensionMatches).toBe(1);
    expect(r.accumulatedYellows).toBe(2);
  });

  it('3º amarelo acumulado suspende e zera a série', () => {
    const r = suspensionForCards({ ...base, yellowsThisMatch: 1, accumulatedYellowsBefore: 2 });
    expect(r.suspensionMatches).toBe(1);
    expect(r.accumulatedYellows).toBe(0);
    const sem = suspensionForCards({ ...base, yellowsThisMatch: 1, accumulatedYellowsBefore: 1 });
    expect(sem.suspensionMatches).toBe(0);
    expect(sem.accumulatedYellows).toBe(2);
  });

  it('suspenso não conta jogo e cumpre a suspensão', () => {
    const store = useGameStore.getState();
    store.setPlanTier('pro');
    store.startPlayerCareer({
      name: 'Teste Suspenso', nickname: 'Teste', age: 21,
      position: 'ATA', clubId: 'agu_mar',
    });
    const profile = useGameStore.getState().playerProfile!;
    useGameStore.setState({
      playerProfile: { ...profile, isYouthTeam: false, suspensionMatches: 2 },
    });
    for (let i = 0; i < 6; i++) useGameStore.getState().advanceWeek();
    const after = useGameStore.getState().playerProfile!;
    // Cumpriu os 2 jogos (fixture do clube) e voltou a poder jogar.
    expect(after.suspensionMatches ?? 0).toBe(0);
  }, 30000);
});
