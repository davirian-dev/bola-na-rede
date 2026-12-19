import { describe, expect, it } from 'vitest';
import { shouldRetireAfterSeason } from '@/engine/freestyle';
import { matchInjuryChance, rollMatchInjury } from '@/engine/progression';
import { useGameStore } from '@/store/gameStore';

// Regressão da simulação de carreira inteira (18/12/2026): aposentadoria era
// enfeite (careerLength/retirementChance nunca lidos) e lesão nunca acontecia
// no caminho simulado (0 lesões em 21 temporadas).
describe('ciclo de vida da carreira', () => {
  it('criança/jovem nunca aposenta na virada, mesmo com roll mínimo', () => {
    expect(shouldRetireAfterSeason({ age: 16, overall: 54, injuries: 0, titles: 0 }, 0)).toBe(false);
    expect(shouldRetireAfterSeason({ age: 31, overall: 60, injuries: 5, titles: 0 }, 0)).toBe(false);
  });

  it('veterano aposenta conforme a chance do motor', () => {
    // 38 anos, OVR 70, 3 lesões: chance > 80%
    expect(shouldRetireAfterSeason({ age: 38, overall: 70, injuries: 3, titles: 0 }, 0.5)).toBe(true);
    expect(shouldRetireAfterSeason({ age: 38, overall: 70, injuries: 3, titles: 0 }, 0.99)).toBe(false);
    // 32 anos craque com títulos: chance baixa, roll alto segue jogando
    expect(shouldRetireAfterSeason({ age: 32, overall: 90, injuries: 0, titles: 5 }, 0.5)).toBe(false);
  });

  it('lesão por partida existe e sobe com a idade', () => {
    expect(matchInjuryChance(20)).toBeCloseTo(0.02);
    expect(matchInjuryChance(35)).toBeCloseTo(0.04);
    expect(matchInjuryChance(60)).toBe(0.06);
    expect(rollMatchInjury(20, 0.5, 0.5)).toBeNull();
    const weeks = rollMatchInjury(20, 0.001, 0.99);
    expect(weeks).toBeGreaterThanOrEqual(1);
    // Catálogo ponderado: cauda grave (ligamento) passa de 6 semanas.
    expect(weeks).toBeLessThanOrEqual(28);
  });

  it('aposentado não avança semana nem simula temporada', async () => {
    const store = useGameStore.getState();
    store.setPlanTier('pro');
    store.startPlayerCareer({
      name: 'Teste Aposentado', nickname: 'Teste', age: 36,
      position: 'ATA', clubId: 'agu_mar',
    });
    const profile = useGameStore.getState().playerProfile!;
    useGameStore.setState({
      playerProfile: { ...profile, retired: true, retiredAge: 36 },
    });
    const weekBefore = useGameStore.getState().currentWeek;
    useGameStore.getState().advanceWeek();
    expect(useGameStore.getState().currentWeek).toBe(weekBefore);
    await expect(useGameStore.getState().simulateSeason()).resolves.toBeNull();
  });

  it('lesionado não conta jogo nas semanas de DM', () => {
    const store = useGameStore.getState();
    store.setPlanTier('pro');
    store.startPlayerCareer({
      name: 'Teste Lesionado', nickname: 'Teste', age: 21,
      position: 'ATA', clubId: 'agu_mar',
    });
    const profile = useGameStore.getState().playerProfile!;
    useGameStore.setState({
      playerProfile: { ...profile, isInjured: true, injuryWeeks: 10, isYouthTeam: false },
    });
    for (let i = 0; i < 4; i++) useGameStore.getState().advanceWeek();
    expect(useGameStore.getState().playerProfile!.stats.matchesPlayed).toBe(0);
    expect(useGameStore.getState().playerProfile!.stats.goals).toBe(0);
  }, 30000);
});
