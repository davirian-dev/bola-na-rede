import { describe, expect, it } from 'vitest';
import { DILEMMAS_DATABASE } from '@/data/dilemmas';
import { checkManagerBuy } from '../economyRules';
import { resolveMoment } from '../momentPhysics';
import type { Club, Player } from '@/types/game';

describe('etapa 4: treinador economia + jogador dilemas/sensação', () => {
  it('dilemas: pool de 57 (40 + 17 resenha), ids únicos, os dois modos cobertos, sem jornalista real', () => {
    expect(DILEMMAS_DATABASE.length).toBe(57);
    expect(new Set(DILEMMAS_DATABASE.map((d) => d.id)).size).toBe(DILEMMAS_DATABASE.length);
    expect(DILEMMAS_DATABASE.filter((d) => d.forMode === 'player').length).toBeGreaterThanOrEqual(20);
    expect(DILEMMAS_DATABASE.filter((d) => d.forMode === 'manager').length).toBeGreaterThanOrEqual(15);
    const speakers = DILEMMAS_DATABASE.map((d) => d.speaker).join(' ');
    for (const real of ['Rizek', 'Sormani', 'Romano', 'Ana Thaís', 'Gian Oddi', 'PVC']) {
      expect(speakers).not.toContain(real);
    }
    for (const d of DILEMMAS_DATABASE) expect(d.options.length).toBeGreaterThanOrEqual(2);
  });

  it('folha salarial total trava compra que estoura o teto da diretoria', () => {
    const roster = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, wage: 50000 })) as Player[];
    const buyer = {
      id: 'buy', name: 'Comprador', division: 'A', reputation: 80,
      budget: 100_000_000, wageBudget: 1_000_000, roster, youthRoster: [],
    } as unknown as Club;
    const seller = { id: 'sell', name: 'Vendedor', roster: [], youthRoster: [] } as unknown as Club;
    const star = { id: 'star', name: 'Craque', wage: 200000, marketValue: 10_000_000, overall: 88 } as Player;
    // folha atual 1,0 mi + 200 mil = 1,2 mi > teto 1,15 mi
    const blocked = checkManagerBuy({ buyer, seller, player: star, fee: 10_000_000, week: 2 });
    expect(blocked.ok).toBe(false);
    expect(blocked.message).toContain('Folha salarial');
    const cheap = { ...star, id: 'cheap', wage: 100000 } as Player;
    expect(checkManagerBuy({ buyer, seller, player: cheap, fee: 10_000_000, week: 2 }).ok).toBe(true);
  });

  it('qualidade de execução separa chute bom de chute torto', () => {
    const qualities: number[] = [];
    let perfect = 0;
    for (let i = 0; i < 200; i += 1) {
      const r = resolveMoment({ typeId: 'colocado', seed: `q-${i}`, aimX: 0.7, aimY: 0.5, power: 0.8, attribute: 85, opponentOverall: 75 });
      qualities.push(r.executionQuality);
      if (r.executionLabel === 'Perfeita') perfect += 1;
      expect(r.executionQuality).toBeGreaterThanOrEqual(0);
      expect(r.executionQuality).toBeLessThanOrEqual(100);
    }
    expect(perfect).toBeGreaterThan(10);
    // força demais derruba a qualidade média
    const overpowered = Array.from({ length: 200 }, (_, i) =>
      resolveMoment({ typeId: 'colocado', seed: `q-${i}`, aimX: 0.7, aimY: 0.5, power: 1.18, attribute: 85, opponentOverall: 75 }).executionQuality);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(overpowered)).toBeLessThan(avg(qualities));
  });
});
