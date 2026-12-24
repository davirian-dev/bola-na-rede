import { describe, expect, it } from 'vitest';
import { expectedGoals, pickWeightedPlayer, poissonSample, SCORER_WEIGHT, userAuthorshipBoost } from '@/engine/quickSim';
import { scorerWeight } from '@/engine/liveMatchRules';
import { clubSeasonFinance, reputationAfterSeason, youthIntakeIdentity } from '@/engine/seasonEnd';
import type { Club, Player } from '@/types/game';

describe('equilíbrio estrutural (auditoria 24/12/2026)', () => {
  it('overall alto faz diferença real e mensurável nos gols esperados', () => {
    const iguais = expectedGoals(79, 79, 79, 79);
    const forte = expectedGoals(90, 90, 70, 70);
    const fraco = expectedGoals(70, 70, 90, 90);
    expect(iguais.homeLambda).toBeGreaterThan(iguais.awayLambda); // casa
    expect(forte.homeLambda).toBeGreaterThan(iguais.homeLambda * 1.6);
    expect(fraco.homeLambda).toBeLessThan(iguais.homeLambda * 0.6);
    // 0x0 existe no Poisson (antes: 0 em 68.400 jogos)
    let s = 42; const rng = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    let zz = 0; const n = 20000;
    for (let i = 0; i < n; i++) if (poissonSample(iguais.homeLambda, rng) === 0 && poissonSample(iguais.awayLambda, rng) === 0) zz++;
    expect(zz / n).toBeGreaterThan(0.04); expect(zz / n).toBeLessThan(0.14);
  });
  it('fatia do usuário cresce com overall, sem nascer artilheiro', () => {
    expect(userAuthorshipBoost(62, false)).toBeLessThan(1);
    expect(userAuthorshipBoost(75, false)).toBeGreaterThan(userAuthorshipBoost(62, false));
    expect(userAuthorshipBoost(92, true)).toBeGreaterThan(1.4);
    expect(userAuthorshipBoost(92, true)).toBeLessThan(1.8); // antes 2,4 fixo
  });
  it('reputação não satura: reversão à média + resultado', () => {
    expect(reputationAfterSeason(95, 'A', 'stayed')).toBeLessThan(95);
    expect(reputationAfterSeason(60, 'A', 'champion')).toBeGreaterThan(60);
    expect(reputationAfterSeason(80, 'B', 'relegated')).toBeLessThan(80);
    let rep = 70; for (let i = 0; i < 20; i++) rep = reputationAfterSeason(rep, 'A', 'stayed');
    expect(rep).toBeGreaterThan(75); expect(rep).toBeLessThan(90);
  });
  it('orçamento flui: campeão rico cresce, folha pesada corrói, piso segura', () => {
    const club = (budget: number, wage: number) => ({ budget, reputation: 85, roster: Array.from({ length: 23 }, () => ({ wage })) }) as unknown as Club;
    const campeao = clubSeasonFinance(club(100_000_000, 60_000), 'A', true);
    const pesado = clubSeasonFinance(club(100_000_000, 400_000), 'A', false);
    const quebrado = clubSeasonFinance(club(1_000_000, 400_000), 'D', false);
    expect(campeao.budget).not.toBe(100_000_000);
    expect(pesado.budget).toBeLessThan(campeao.budget);
    expect(quebrado.budget).toBeGreaterThanOrEqual(800_000);
    expect(campeao.wageBudget).toBeGreaterThan(23 * 60_000);
  });
  it('base tem nome e posição de verdade, variando', () => {
    const nomes = new Set<string>(); const posicoes = new Set<string>();
    for (let i = 1; i <= 30; i++) { const id = youthIntakeIdentity(`fla-2030`, i); nomes.add(id.name); posicoes.add(id.position); expect(id.name).not.toContain('Garoto da Base'); }
    expect(nomes.size).toBeGreaterThan(15); expect(posicoes.size).toBeGreaterThan(4);
  });

  it('goleiro pode fazer gol raríssimo especial (nunca rotina)', () => {
    expect(SCORER_WEIGHT.GOL).toBeGreaterThan(0);
    expect(SCORER_WEIGHT.GOL).toBeLessThan(SCORER_WEIGHT.ZAG / 50);
    expect(scorerWeight({ id: 'g', name: 'Goleiro', position: 'GOL', overall: 85 })).toBeGreaterThan(0);
    const posicoes = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'ATA', 'PE'] as const;
    const lineup = posicoes.map((position, i) => ({ id: `p${i}`, name: `P${i}`, position, overall: 80 })) as unknown as Player[];
    let seed = 20261224;
    const rng = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    let golsGoleiro = 0; const n = 200000;
    for (let i = 0; i < n; i++) if (pickWeightedPlayer(lineup, SCORER_WEIGHT, rng)?.position === 'GOL') golsGoleiro++;
    expect(golsGoleiro).toBeGreaterThan(0); // existe
    expect(golsGoleiro / n).toBeLessThan(0.002); // raríssimo (<0,2% dos gols)
  });
});
