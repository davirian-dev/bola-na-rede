import { describe, expect, it } from 'vitest';
import { useGameStore } from '@/store/gameStore';

// Auditoria criação/edição (19/12/2026): camisa digitada 1099 virava dado,
// pele numérica divergia da cor do avatar e avatar guardava camisa velha.
describe('criação do jogador — travas e sincronia', () => {
  it('clampa faixa absurda e sincroniza camisa/pele do avatar', () => {
    const store = useGameStore.getState();
    store.setPlanTier('pro');
    store.startPlayerCareer({
      name: 'Teste Auditoria Silva', nickname: 'Testinho', age: 20,
      position: 'ATA', style: 'paredao', clubId: 'agu_mar',
      height: 999, weight: 5, preferredFoot: 'left', jerseyNumber: 1099,
      specialties: ['defending', 'defending', 'heading', 'jumping', 'tackling'],
      careerLength: 20, matchSimSystem: 'detailed', nationality: 'Argentina',
      skinTone: 1, preferredKit: 'away',
      avatar: {
        skinTone: '#3a1e12', hairStyle: 'afro', hairColor: '#f4f4f5',
        facialHair: 'beard', clothingStyle: 'tracksuit', jerseyNumber: 10,
      },
    });
    const p = useGameStore.getState().playerProfile!;
    expect(p.jerseyNumber).toBe(99);
    expect(p.avatar?.jerseyNumber).toBe(99);
    expect(p.height).toBe(205);
    expect(p.weight).toBe(55);
    expect(p.skinTone).toBe(6); // cor do avatar manda no tom numérico
    expect(p.avatar?.hairStyle).toBe('afro');
    expect(p.specialties).toEqual(['defending', 'heading', 'jumping']);
    expect(p.style).toBe('paredao');
    expect(p.careerLength).toBe(20);
    expect(p.matchSimSystem).toBe('detailed');
    expect(p.nationality).toBe('Argentina');
    expect(p.preferredKit).toBe('away');
  });
});
