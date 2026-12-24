import { describe, expect, it } from 'vitest';
import {
  advanceStride,
  ballDampForWeather,
  BALL_VISUAL,
  createGoalCutscene,
  crowdDots,
  goalCutsceneState,
  MATCH_VISUAL_CONFIG,
  nextControlledIndex,
  simulateAiVsAi,
  skipGoalCutscene,
  characterVariant,
  computeTacticalTargets,
  createKickoffLock,
  kickoffLockState,
  limbSwing,
  nearestToBall,
  pickControlledIndex,
  pushBallTrail,
  shortPlayerName,
  squadVariants,
  stepTowards,
  type Vec,
} from '../matchVisuals';

const PITCH = { w: 320, h: 150 };
const HOME_BASE: Vec[] = [
  { x: 24, y: 75 }, { x: 58, y: 24 }, { x: 50, y: 56 }, { x: 50, y: 94 }, { x: 58, y: 126 },
  { x: 88, y: 75 }, { x: 112, y: 46 }, { x: 112, y: 104 }, { x: 136, y: 32 }, { x: 144, y: 75 },
  { x: 136, y: 118 },
];
const homePlayers = HOME_BASE.map((base, i) => ({ base, isGoalkeeper: i === 0 }));

describe('variantes de personagem (mais personagens, zero download)', () => {
  it('é determinística: mesma semente, mesmo personagem', () => {
    expect(characterVariant('jogador-7')).toEqual(characterVariant('jogador-7'));
    expect(characterVariant(42)).toEqual(characterVariant(42));
  });

  it('22 NPCs têm diversidade real de pele, cabelo e gênero', () => {
    const squad = [
      ...squadVariants(Array.from({ length: 11 }, (_, i) => `home-${i}`)),
      ...squadVariants(Array.from({ length: 11 }, (_, i) => `away-${i}`)),
    ];
    expect(new Set(squad.map((v) => v.skinTone)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(squad.map((v) => v.hairStyle)).size).toBeGreaterThanOrEqual(5);
    expect(squad.some((v) => v.gender === 'F')).toBe(true);
    expect(squad.some((v) => v.gender === 'M')).toBe(true);
    // cabelos femininos do editor aparecem em campo
    const femaleHair = new Set(squad.filter((v) => v.gender === 'F').map((v) => v.hairStyle));
    expect([...femaleHair].some((h) => ['longo', 'coque', 'tranca', 'franja'].includes(h))).toBe(true);
  });

  it('garante mistura mesmo se o sorteio vier de um gênero só', () => {
    // sementes escolhidas pra nascerem quase todas masculinas
    const seeds = Array.from({ length: 200 }, (_, i) => `seed-${i}`)
      .filter((s) => characterVariant(s).gender === 'M')
      .slice(0, 11);
    const squad = squadVariants(seeds);
    expect(squad.filter((v) => v.gender === 'F').length).toBeGreaterThanOrEqual(3);
    expect(squad.filter((v) => v.gender === 'M').length).toBeGreaterThanOrEqual(3);
  });

  it('gênero explícito do usuário não é virado pela garantia de mistura', () => {
    const squad = squadVariants(
      Array.from({ length: 11 }, (_, i) => `u-${i}`),
      { genders: ['F', ...Array(10).fill(undefined)] },
    );
    expect(squad[0]?.gender).toBe('F');
  });

  it('kit vem das cores do clube', () => {
    const v = characterVariant('x', { kitPrimary: '#111111', kitSecondary: '#eeeeee' });
    expect(v.kitPrimary).toBe('#111111');
    expect(v.shorts).toBe('#eeeeee');
  });
});

describe('alvo tático: bloco + pressão + espaçamento', () => {
  it('bloco sobe quando a bola avança e recua quando ela volta (sem totem)', () => {
    const ballRight = computeTacticalTargets(homePlayers, { x: 280, y: 75 }, { pitch: PITCH });
    const ballLeft = computeTacticalTargets(homePlayers, { x: 40, y: 75 }, { pitch: PITCH });
    const avgX = (targets: Vec[]) => targets.slice(1).reduce((acc, t) => acc + t.x, 0) / 10;
    expect(avgX(ballRight)).toBeGreaterThan(avgX(ballLeft) + 25);
  });

  it('os mais próximos pressionam: chegam bem mais perto da bola que a base', () => {
    const ball = { x: 200, y: 60 };
    const targets = computeTacticalTargets(homePlayers, ball, { pitch: PITCH });
    const dists = targets.map((t) => Math.hypot(t.x - ball.x, t.y - ball.y)).sort((a, b) => a - b);
    // o pressionador principal para no anel ao redor da bola
    expect(dists[0]).toBeLessThan(30);
    expect(dists[1]).toBeLessThan(55);
    // mas ninguém cai exatamente em cima da bola
    expect(dists[0]).toBeGreaterThan(4);
  });

  it('ninguém amontoa: espaçamento mínimo entre companheiros', () => {
    const targets = computeTacticalTargets(homePlayers, { x: 160, y: 75 }, { pitch: PITCH });
    for (let i = 0; i < targets.length; i += 1) {
      for (let j = i + 1; j < targets.length; j += 1) {
        const a = targets[i] as Vec;
        const b = targets[j] as Vec;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(10.5);
      }
    }
  });

  it('goleiro fica perto do gol mesmo com a bola do outro lado', () => {
    const targets = computeTacticalTargets(homePlayers, { x: 300, y: 20 }, { pitch: PITCH });
    expect((targets[0] as Vec).x).toBeLessThan(45);
  });

  it('todos os alvos dentro do campo', () => {
    for (const ball of [{ x: 0, y: 0 }, { x: 320, y: 150 }, { x: 160, y: 75 }]) {
      for (const t of computeTacticalTargets(homePlayers, ball, { pitch: PITCH })) {
        expect(t.x).toBeGreaterThanOrEqual(12);
        expect(t.x).toBeLessThanOrEqual(PITCH.w - 12);
        expect(t.y).toBeGreaterThanOrEqual(12);
        expect(t.y).toBeLessThanOrEqual(PITCH.h - 12);
      }
    }
  });
});

describe('troca pro jogador mais perto da bola', () => {
  const positions: Vec[] = [{ x: 20, y: 75 }, { x: 100, y: 75 }, { x: 200, y: 75 }];

  it('acha o mais perto', () => {
    expect(nearestToBall(positions, { x: 190, y: 70 })).toBe(2);
    expect(nearestToBall([], { x: 0, y: 0 })).toBe(-1);
  });

  it('histerese evita piscar: só troca se o outro estiver bem mais perto', () => {
    // bola no meio entre 1 e 2: mantém o atual
    expect(pickControlledIndex(positions, { x: 152, y: 75 }, 1)).toBe(1);
    // bola colada no 2: troca
    expect(pickControlledIndex(positions, { x: 198, y: 75 }, 1)).toBe(2);
    // atual inválido: cai no mais perto
    expect(pickControlledIndex(positions, { x: 198, y: 75 }, -1)).toBe(2);
  });
});

describe('movimento suave e passada', () => {
  it('anda com teto de velocidade, sem teleporte, e chega', () => {
    const step = stepTowards({ x: 0, y: 0 }, { x: 100, y: 0 }, 60, 1 / 60);
    expect(step.pos.x).toBeLessThanOrEqual(1.01);
    expect(step.speed).toBeGreaterThan(0);
    const arrive = stepTowards({ x: 99.9, y: 0 }, { x: 100, y: 0 }, 60, 1 / 60);
    expect(arrive.arrived).toBe(true);
    expect(arrive.pos.x).toBeCloseTo(100, 5);
  });

  it('pernas mexem mais correndo que parado; reduced-motion zera', () => {
    const running = limbSwing(Math.PI / 2, 70);
    const idle = limbSwing(Math.PI / 2, 0);
    expect(Math.abs(running.legSwing)).toBeGreaterThan(Math.abs(idle.legSwing) + 2);
    expect(running.intensity).toBe(1);
    expect(limbSwing(Math.PI / 2, 70, true)).toEqual({ legSwing: 0, armSwing: 0, bob: 0, intensity: 0 });
    expect(advanceStride(0, 70, 1)).toBeGreaterThan(advanceStride(0, 0, 1));
  });
});

describe('trava de saída de bola', () => {
  it('trava ~1,2s e libera sozinha', () => {
    const lock = createKickoffLock(1000);
    expect(kickoffLockState(lock, 1000)).toMatchObject({ locked: true, remainingMs: 1200 });
    expect(kickoffLockState(lock, 1600).locked).toBe(true);
    expect(kickoffLockState(lock, 1600).progress).toBeCloseTo(0.5, 5);
    expect(kickoffLockState(lock, 2200)).toMatchObject({ locked: false, remainingMs: 0, progress: 1 });
    expect(kickoffLockState(null, 5000).locked).toBe(false);
  });
});

describe('bola visível', () => {
  it('maior que o pontinho antigo, com contorno forte e rastro curto', () => {
    expect(BALL_VISUAL.radius).toBeGreaterThanOrEqual(7);
    expect(BALL_VISUAL.outlineWidth).toBeGreaterThanOrEqual(2);
    let trail: Vec[] = [];
    for (let i = 0; i < 30; i += 1) trail = pushBallTrail(trail, { x: i * 4, y: 50 });
    expect(trail.length).toBeLessThanOrEqual(BALL_VISUAL.trailLength);
    // parado não enche o rastro
    const still = pushBallTrail(trail, trail[trail.length - 1] as Vec);
    expect(still.length).toBe(trail.length);
  });

  it('nome curto do indicador', () => {
    expect(shortPlayerName('Davi Rian Nascimento')).toBe('Davi');
    expect(shortPlayerName('Alexandrina Souza')).toBe('Alexandri…');
    expect(shortPlayerName('')).toBe('Você');
    expect(shortPlayerName(undefined)).toBe('Você');
  });
});

describe('contenção defensiva (jockey, sem bote seco)', () => {
  it('o mais próximo acompanha entre a bola e o gol, à distância de contenção', () => {
    const ball = { x: 220, y: 75 };
    const targets = computeTacticalTargets(homePlayers, ball, {
      pitch: PITCH, defendGoalX: 10, nowMs: 0,
    });
    const dists = targets.map((t, i) => ({ i, d: Math.hypot(t.x - ball.x, t.y - ball.y), t }))
      .sort((a, b) => a.d - b.d);
    const container = dists[0] as { i: number; d: number; t: Vec };
    // não cola na bola (bote seco) nem fica longe demais
    expect(container.d).toBeGreaterThan(9);
    expect(container.d).toBeLessThan(MATCH_VISUAL_CONFIG.pressure.containDistance + 14);
    // fica do lado do próprio gol em relação à bola
    expect(container.t.x).toBeLessThan(ball.x);
  });

  it('balança de lado com o tempo (jockey), sem sair da contenção', () => {
    const ball = { x: 220, y: 75 };
    const at = (nowMs: number) => computeTacticalTargets(homePlayers, ball, {
      pitch: PITCH, defendGoalX: 10, nowMs,
    });
    const a = at(0);
    const b = at(160);
    const moved = a.some((t, i) => Math.hypot(t.x - (b[i] as Vec).x, t.y - (b[i] as Vec).y) > 0.8);
    expect(moved).toBe(true);
  });
});

describe('troca assistida, chuva, torcida e cutscene', () => {
  it('próximo jogador é o companheiro mais perto, fora o controlado', () => {
    const positions: Vec[] = [{ x: 20, y: 75 }, { x: 100, y: 75 }, { x: 200, y: 75 }];
    expect(nextControlledIndex(positions, { x: 195, y: 75 }, 2)).toBe(1);
    expect(nextControlledIndex(positions, { x: 195, y: 75 }, 1)).toBe(2);
  });

  it('chuva reduz atrito (bola desliza), neve freia', () => {
    expect(ballDampForWeather('rainy')).toBeLessThan(ballDampForWeather('sunny'));
    expect(ballDampForWeather('snowy')).toBeGreaterThan(ballDampForWeather('sunny'));
    expect(ballDampForWeather(undefined)).toBe(ballDampForWeather('sunny'));
    expect(ballDampForWeather('clima-inventado')).toBe(ballDampForWeather('sunny'));
  });

  it('torcida nas cores dos clubes, quantidade pela qualidade', () => {
    const basico = crowdDots('basico', ['#ff0000', '#ffffff'], ['#0000ff', '#ffffff']);
    const ultra = crowdDots('ultra', ['#ff0000', '#ffffff'], ['#0000ff', '#ffffff']);
    expect(basico.length).toBe(MATCH_VISUAL_CONFIG.crowd.dotsByQuality.basico);
    expect(ultra.length).toBeGreaterThan(basico.length * 3);
    expect(new Set(ultra.map((d) => d.color))).toEqual(new Set(['#ff0000', '#ffffff', '#0000ff']));
    expect(crowdDots('basico', ['#ff0000'], ['#0000ff'])).toEqual(
      crowdDots('basico', ['#ff0000'], ['#0000ff']),
    );
  });

  it('cutscene de gol é curta, expira sozinha e pula no toque', () => {
    const cut = createGoalCutscene(1000, 'Clube da Casa', 'Craque');
    expect(goalCutsceneState(cut, 1200).active).toBe(true);
    expect(goalCutsceneState(cut, 1000 + MATCH_VISUAL_CONFIG.goalCutscene.durationMs).active).toBe(false);
    expect(goalCutsceneState(skipGoalCutscene(cut), 1100).active).toBe(false);
    expect(goalCutsceneState(null, 1100).active).toBe(false);
  });
});

describe('IA x IA rápida pra balancear', () => {
  it('determinística por semente e placar plausível', () => {
    const a = simulateAiVsAi({ seed: 7, homeStrength: 70, awayStrength: 70 });
    expect(simulateAiVsAi({ seed: 7, homeStrength: 70, awayStrength: 70 })).toEqual(a);
    let totalGoals = 0;
    const games = 300;
    for (let seed = 0; seed < games; seed += 1) {
      const r = simulateAiVsAi({ seed, homeStrength: 70, awayStrength: 70 });
      totalGoals += r.homeGoals + r.awayGoals;
      expect(r.homePossession).toBeGreaterThanOrEqual(30);
      expect(r.homePossession).toBeLessThanOrEqual(70);
    }
    const avg = totalGoals / games;
    expect(avg).toBeGreaterThan(1.6);
    expect(avg).toBeLessThan(4.2);
  });

  it('time bem mais forte vence bem mais (harness de balanceamento)', () => {
    let strongWins = 0;
    let weakWins = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      const r = simulateAiVsAi({ seed: 1000 + seed, homeStrength: 85, awayStrength: 60 });
      if (r.homeGoals > r.awayGoals) strongWins += 1;
      if (r.awayGoals > r.homeGoals) weakWins += 1;
    }
    expect(strongWins).toBeGreaterThan(weakWins * 2);
  });
});
