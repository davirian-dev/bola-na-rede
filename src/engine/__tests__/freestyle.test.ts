import { describe, expect, it } from 'vitest';
import {
  CELEBRATIONS, FREESTYLE_TRICKS, celebrationById, celebrationPose, celebrationShareText,
  chainMultiplier, cpuBattleScore, dribbleBook, finishFreestyle,
  generateTrack, judgeTrick, shellsForScore, styleRanking, trickForDirection,
  SCENARIOS, duelBonusForTrick, duelShotChance, finishDuel, narrationLine,
  playerLook, scenarioById, unlockedCelebrations, unlockedTricks,
} from '../freestyle';

describe('freestyle Circuito da Praia', () => {
  it('pista determinística com cones, bonecos e portões', () => {
    const a = generateTrack('semana-1');
    const b = generateTrack('semana-1');
    expect(a).toEqual(b);
    expect(new Set(a.map((o) => o.kind))).toEqual(new Set(['cone', 'portao', 'boneco']));
    expect(a.every((o) => o.x >= -1 && o.x <= 1 && o.z > 0 && o.z < 1)).toBe(true);
  });

  it('truques desbloqueiam por conchas, sem moeda paga', () => {
    expect(unlockedTricks(0).map((t) => t.id)).toEqual(['pedalada', 'corte-seco', 'embaixadinha']);
    expect(unlockedTricks(99)).toHaveLength(FREESTYLE_TRICKS.length);
    expect(trickForDirection('up', 0, true).id).toBe('embaixadinha');
    expect(trickForDirection('up', 24, true).id).toBe('volta-ao-mundo');
  });

  it('sequência sobe variando e esfria repetindo', () => {
    const pedalada = FREESTYLE_TRICKS[0];
    const corte = FREESTYLE_TRICKS[1];
    const first = judgeTrick({ trick: pedalada, lastTrickId: null, chain: 0, nearDefender: false, dribbling: 70 });
    const varied = judgeTrick({ trick: corte, lastTrickId: pedalada.id, chain: first.chain, nearDefender: true, dribbling: 70 });
    const repeated = judgeTrick({ trick: corte, lastTrickId: corte.id, chain: varied.chain, nearDefender: false, dribbling: 70 });
    expect(varied.chain).toBe(2);
    expect(varied.points).toBeGreaterThan(first.points);
    expect(repeated.repeated).toBe(true);
    expect(repeated.chain).toBeLessThan(varied.chain);
    expect(chainMultiplier(99)).toBe(3);
  });

  it('conchas, batalha CPU e recompensa têm limiar honesto', () => {
    expect(shellsForScore(5000, true)).toBe(3);
    expect(shellsForScore(100, false)).toBe(0);
    const cpu = cpuBattleScore('x');
    expect(cpu).toBe(cpuBattleScore('x'));
    const win = finishFreestyle({ sessionId: 's1', mode: 'batalha', score: cpu + 1, bestChain: 7, tricks: 12, finished: true, cpuScore: cpu });
    expect(win.wonBattle).toBe(true);
    expect(win.rewardEligible).toBe(true);
    const weak = finishFreestyle({ sessionId: 's2', mode: 'circuito', score: 300, bestChain: 2, tricks: 3, finished: false });
    expect(weak.rewardEligible).toBe(false);
  });

  it('livro de dribles: básicos a lendários com estrelas, gesto e pontos', () => {
    const book = dribbleBook();
    expect(book.map((g) => g.level)).toEqual(['basico', 'intermediario', 'avancado', 'lendario']);
    const all = book.flatMap((g) => g.tricks);
    expect(all).toHaveLength(FREESTYLE_TRICKS.length);
    expect(all.every((t) => t.stars >= 1 && t.stars <= 5 && t.gestureIcons.length > 0 && t.points > 0)).toBe(true);
    for (const id of ['pedalada', 'pedalada-dupla', 'pedalada-fake', 'corte-v', 'arrasto-corte', 'chute-fake-arrasto', 'arco-iris', 'elastico', 'roleta', 'chapeu', 'lambreta', 'caneta']) {
      expect(FREESTYLE_TRICKS.some((t) => t.id === id), id).toBe(true);
    }
    expect(trickForDirection('left', 99, true).id).toBe('elastico');
  });

  it('comemorações desbloqueiam por conchas, pose procedural e share sem jogador real', () => {
    expect(CELEBRATIONS).toHaveLength(13);
    expect(unlockedCelebrations(0)).toHaveLength(1);
    expect(unlockedCelebrations(99)).toHaveLength(13);
    expect(celebrationById('mortal', 0).id).toBe('braco-pro-alto');
    expect(celebrationById('mortal', 99).id).toBe('mortal');
    expect(celebrationPose('mortal', 0.5).jump).toBeGreaterThan(50);
    expect(celebrationPose('deslize-joelhos', 0.5).kneel).toBeGreaterThan(0.9);
    expect(celebrationPose('meditar', 0.5).sit).toBeGreaterThan(0.9);
    const text = celebrationShareText('Davi', celebrationById('robo', 99), 3200);
    expect(text).toContain('Robô');
    expect(text).toContain('bolanarede.davirian.live/jogar');
  });

  it('cara de Brasil: cenários com física de piso, narração e diversidade', () => {
    expect(SCENARIOS.map((c) => c.id)).toEqual(['praia-itapua', 'campo-terra', 'quadra-favela', 'campo-grama', 'rua']);
    expect(scenarioById('quadra-favela').speed).toBeGreaterThan(scenarioById('praia-itapua').speed);
    expect(scenarioById('rua').bounce).toBeGreaterThan(scenarioById('campo-grama').bounce);
    expect(narrationLine('goal', 'x', 1)).toBe(narrationLine('goal', 'x', 1));
    expect(playerLook('x', 0).skin).toBeTruthy();
    expect(CELEBRATIONS.some((c) => c.id === 'passinho')).toBe(true);
  });

  it('X1/X2: caneta/lambreta bônus, chance de gol e primeiro a 3', () => {
    expect(duelBonusForTrick('caneta', true)).toBe(400);
    expect(duelBonusForTrick('lambreta', true)).toBe(300);
    expect(duelBonusForTrick('caneta', false)).toBe(0);
    const normal = duelShotChance({ dribbling: 70, chain: 2, lastTrickId: 'pedalada', mode: 'x1' });
    const special = duelShotChance({ dribbling: 70, chain: 2, lastTrickId: 'caneta', mode: 'x1' });
    expect(special).toBeGreaterThan(normal);
    expect(duelShotChance({ dribbling: 70, chain: 2, lastTrickId: 'pedalada', mode: 'x2' })).toBeGreaterThan(normal);
    expect(finishDuel(3, 1).won).toBe(true);
    const x1 = finishFreestyle({ sessionId: 'x1s', mode: 'x1', score: 900, bestChain: 2, tricks: 5, finished: true });
    expect(x1.rewardEligible).toBe(true);
  });

  it('ranking de estilo é local contra CPU nomeada', () => {
    const ranking = styleRanking(9999, 'seed');
    expect(ranking[0].you).toBe(true);
    expect(ranking.slice(1).every((r) => r.name.includes('CPU'))).toBe(true);
  });
});
