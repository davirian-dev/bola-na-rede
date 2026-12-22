import { describe, expect, it } from 'vitest';
import {
  CELEBRATIONS, FREESTYLE_TRICKS, celebrationById, celebrationPose, celebrationShareText,
  chainMultiplier, cpuBattleScore, dribbleBook, finishFreestyle,
  generateTrack, judgeTrick, shellsForScore, styleRanking, trickForDirection,
  SCENARIOS, duelBonusForTrick, duelShotChance, finishDuel, narrationLine,
  playerLook, scenarioById, unlockedCelebrations, unlockedTricks,
  STYLE_METER_MAX, activateStyleSpecial, addStyleMeter, decayStyleMeter, ruaShotChance, ruaStyleScore, styleMeterGain, stylePassForChain,
  ALTINHA_TOUCHES, HOUSE_TIERS, TRICK_CATEGORIES, ballTouchPhysics, flowGain, judgeFreestyleRun, pannaResult, trickCategory, managerRetirement, physicalDecline, regenerationProspect, retirementChance, retirementFarewell, TRICK_CARDS, contractStageForShells, fameFollowers, houseTierForShells, nearestHouseSpot, trickCardsForShells, ORIGIN_PHASES, TEMPTATION_EVENTS, altinhaJudge, altinhaWind, ageScaleForPhase, originPhaseForShells, temptationAllowedForPhase, careerRiskOutcome, judgeTournamentRun, lifeEventForWeek, sanitizeCustomization, customizationFromAvatar, temptationForWeek, tournamentAdvance, tournamentOpponent, unlockedLifestyle,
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
    expect(unlockedTricks(0).map((t) => t.id)).toEqual(['pedalada', 'corte-seco', 'embaixadinha', 'soleira']);
    expect(FREESTYLE_TRICKS.length).toBeGreaterThanOrEqual(40);
    expect(unlockedTricks(99)).toHaveLength(FREESTYLE_TRICKS.length);
    expect(trickForDirection('up', 0, true).id).toBe('embaixadinha');
    expect(trickForDirection('up', 24, true).id).toBe('volta-mundo-dupla');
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
    expect(shellsForScore(15000, true)).toBe(3);
    expect(shellsForScore(5000, true)).toBe(1);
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
    expect(trickForDirection('left', 99, true).points).toBeGreaterThanOrEqual(300);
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

  it('Rua/Style: barra enche com variedade, especial turbinado e placar de estilo', () => {
    const varied = styleMeterGain({ points: 280, repeated: false, nearDefender: true, kind: 'trick' });
    const repeated = styleMeterGain({ points: 280, repeated: true, nearDefender: false, kind: 'trick' });
    expect(varied).toBeGreaterThan(repeated * 2);
    expect(styleMeterGain({ points: 0, repeated: false, nearDefender: false, kind: 'pass' })).toBeGreaterThan(0);
    expect(addStyleMeter(95, 20)).toEqual({ meter: STYLE_METER_MAX, ready: true });
    expect(activateStyleSpecial(99)).toBeNull();
    const special = activateStyleSpecial(100);
    expect(special?.pointsMultiplier).toBe(2);
    expect(decayStyleMeter(100, 8, true)).toBe(0);
    expect(decayStyleMeter(50, 10, false)).toBeLessThan(50);
    expect(stylePassForChain(0).id).toBe('tabela');
    expect(stylePassForChain(9).id).toBe('chapeu-passe');
    expect(ruaShotChance({ dribbling: 75, chain: 4, specialActive: true, styleScore: 3000 }))
      .toBeGreaterThan(ruaShotChance({ dribbling: 75, chain: 4, specialActive: false, styleScore: 3000 }));
    expect(ruaStyleScore({ trickPoints: 2000, goals: 2, bestChain: 6, specialsUsed: 1, won: true })).toBeGreaterThan(4000);
    const rua = finishFreestyle({ sessionId: 'rua1', mode: 'rua', score: 1500, bestChain: 4, tricks: 10, finished: true });
    expect(rua.rewardEligible).toBe(true);
  });

  it('campeonato, personalização, vida e tentações com consequência', () => {
    const opp = tournamentOpponent('seed', 3);
    expect(opp.roundLabel).toBe('FINAL');
    expect(opp.name).toContain('CPU');
    expect(tournamentAdvance(3, opp.targetScore + 1, opp).champion).toBe(true);
    expect(tournamentAdvance(0, 0, tournamentOpponent('seed', 0)).won).toBe(false);
    const judge = judgeTournamentRun({ score: 4000, tricks: 14, bestChain: 8, distinctTricks: 7, finished: true });
    expect(judge.total).toBeGreaterThan(65);
    const custom = sanitizeCustomization({ number: 999, heightCm: 999, nickname: 'x'.repeat(30) });
    expect(custom.number).toBe(99); expect(custom.heightCm).toBe(210); expect(custom.nickname).toHaveLength(16);
    expect(unlockedLifestyle(0).length).toBeGreaterThan(0);
    expect(lifeEventForWeek('s', 1).choices.length).toBe(2);
    for (const ev of TEMPTATION_EVENTS) {
      const bad = ev.choices.find((c) => c.careerRisk > 20);
      const good = [...ev.choices].sort((a, b) => a.careerRisk - b.careerRisk)[0];
      if (bad) { expect(bad.reputation).toBeLessThan(0); expect(bad.suspensionWeeks).toBeGreaterThan(0); }
      expect(good).toBeTruthy();
    }
    expect(temptationForWeek('s', 2)).toBe(temptationForWeek('s', 2));
    expect(careerRiskOutcome(90).seasonImpact).toContain('temporada');
    expect(careerRiskOutcome(0).label).toBe('Ficha limpa');
    expect(ORIGIN_PHASES.map((f) => f.id)).toEqual(['infancia', 'adolescencia', 'peneira', 'base', 'profissional']);
    expect(originPhaseForShells(0).id).toBe('infancia');
    expect(originPhaseForShells(99).id).toBe('profissional');
    expect(ageScaleForPhase('infancia')).toBeLessThan(ageScaleForPhase('profissional'));
    expect(temptationAllowedForPhase('infancia')).toBe(false);
    expect(temptationAllowedForPhase('adolescencia')).toBe(true);
    expect(ALTINHA_TOUCHES.map((t) => t.id)).toEqual(['pe', 'cabeca', 'peito', 'coxa', 'calcanhar']);
    expect(altinhaJudge({ touchId: 'cabeca', lastTouchId: 'pe', chain: 3, timingError: 0.05 }).points)
      .toBeGreaterThan(altinhaJudge({ touchId: 'pe', lastTouchId: 'pe', chain: 3, timingError: 0.05 }).points);
    expect(altinhaJudge({ touchId: 'pe', lastTouchId: null, chain: 0, timingError: 0.9 }).dropped).toBe(true);
    expect(Math.abs(altinhaWind('praia', 5))).toBeLessThanOrEqual(1);
    expect(HOUSE_TIERS.map((h) => h.id)).toEqual(['quarto-favela', 'kitnet', 'casa-familia', 'casa-sonhos', 'mansao']);
    expect(houseTierForShells(0).rooms).not.toContain('piscina');
    expect(houseTierForShells(99).rooms).toContain('academia');
    expect(nearestHouseSpot(0.16, 0.3, houseTierForShells(99).rooms)?.id).toBe('quarto');
    expect(nearestHouseSpot(0.86, 0.78, houseTierForShells(0).rooms)).toBeNull();
    expect(fameFollowers({ shells: 30, tournamentTitles: 2, lifeReputation: 5, bestScore: 5000 })).toBeGreaterThan(50000);
    expect(contractStageForShells(0).id).toBe('peneira');
    expect(contractStageForShells(99).id).toBe('estreia');
    expect(TRICK_CARDS).toHaveLength(6);
    expect(trickCardsForShells(0)).toHaveLength(1);
    expect(trickCardsForShells(99)).toHaveLength(6);
    expect(physicalDecline(25).pace).toBe(0);
    expect(physicalDecline(37).pace).toBeLessThan(-5);
    expect(retirementChance({ age: 38, overall: 70, injuries: 3, titles: 0 })).toBeGreaterThan(0.8);
    expect(retirementChance({ age: 25, overall: 90, injuries: 0, titles: 3 })).toBeLessThan(0.05);
    expect(retirementFarewell('Craque', 3, 120).nextChapter).toContain('lenda');
    expect(managerRetirement(71, 25, 6).shouldRetire).toBe(true);
    expect(regenerationProspect('s', 2027).potential).toBeGreaterThan(70);
    expect(TRICK_CATEGORIES.map((c) => c.id)).toEqual(['lower', 'upper', 'sit-down', 'ground', 'transicao']);
    expect(trickCategory('sentada-bola')).toBe('sit-down');
    expect(trickCategory('lambreta')).toBe('transicao');
    expect(ballTouchPhysics({ timingError: 0.02, spin: 0.5, power: 0.7 }).stallQuality).toBeGreaterThan(90);
    expect(flowGain({ repeated: false, newCategory: true, onBeat: true })).toBeGreaterThan(flowGain({ repeated: true, newCategory: false, onBeat: false }));
    expect(judgeFreestyleRun({ tricks: 14, distinct: 8, categories: 5, bestChain: 8, drops: 0 }).total).toBeGreaterThan(70);
    expect(pannaResult(true, 0, 2).won).toBe(true);
  });

  it('ranking de estilo é local contra CPU nomeada', () => {
    const ranking = styleRanking(99999, 'seed');
    expect(ranking[0].you).toBe(true);
    expect(ranking.slice(1).every((r) => r.name.includes('CPU'))).toBe(true);
  });
});

describe('customizationFromAvatar (playtest 19/12)', () => {
  it('moicano/roxo/nº7 da criação refletem no freestyle', () => {
    const c = customizationFromAvatar(
      { chibiHair: 'moicano', kitColor: '#9333ea', jerseyNumber: 7, skinTone: '#8d5524', hairColor: '#2563eb' },
      10, 'PT10',
    );
    expect(c.hairStyle).toBe('moicano');
    expect(c.shirtColor).toBe('#9333ea');
    expect(c.number).toBe(7);
    expect(c.nickname).toBe('PT10');
  });
});

describe('altinha da roda: lateral + postura (altinhaJudge)', () => {
  it('clássico sem lateral = pontos de antes', () => {
    const classic = altinhaJudge({ touchId: 'pe', lastTouchId: null, chain: 0, timingError: 0.05 });
    const centered = altinhaJudge({ touchId: 'pe', lastTouchId: null, chain: 0, timingError: 0.05, ballOffset: 0, playerOffset: 0, posture: 100 });
    expect(centered.points).toBe(classic.points);
    expect(centered.chain).toBe(1);
    expect(centered.lateral).toBe('centrado');
  });

  it('buscar fora do eixo paga bônus e sobe combo; forçado metade e combo parado', () => {
    const base = { touchId: 'pe', lastTouchId: null, chain: 4, timingError: 0.2, posture: 100 };
    const sought = altinhaJudge({ ...base, ballOffset: 0.5, playerOffset: 0.5 });
    const forced = altinhaJudge({ ...base, ballOffset: 0.5, playerOffset: 0.05 });
    expect(sought.lateral).toBe('buscou');
    expect(sought.chain).toBe(5);
    expect(sought.posture).toBe(96);
    expect(forced.lateral).toBe('forcado');
    expect(forced.chain).toBe(4);
    expect(forced.posture).toBe(82);
    expect(sought.points).toBeGreaterThan(forced.points * 2);
  });

  it('longe demais cai mesmo no ritmo; postura zerada quebra combo sem cair', () => {
    const unreached = altinhaJudge({ touchId: 'pe', lastTouchId: null, chain: 6, timingError: 0.02, ballOffset: 0.65, playerOffset: 0, posture: 100 });
    expect(unreached.dropped).toBe(true);
    expect(unreached.lateral).toBe('fora');
    expect(unreached.posture).toBe(75);
    const broken = altinhaJudge({ touchId: 'pe', lastTouchId: null, chain: 6, timingError: 0.2, ballOffset: 0.4, playerOffset: 0, posture: 10 });
    expect(broken.dropped).toBe(false);
    expect(broken.postureBroken).toBe(true);
    expect(broken.chain).toBe(0);
    expect(broken.posture).toBe(50);
    expect(broken.points).toBeGreaterThan(0);
  });
});
