// ==============================================================================
// BOLA NA REDE — FÍSICA DO MOMENTO DECISIVO (Onda A)
// Motor puro e determinístico: mesma seed + mesmo gesto + mesmo atributo =
// mesmo resultado em qualquer fps (passo fixo de 1/120s). Anti-reroll: a seed
// vem da partida (fixture+minuto), fechar/abrir o lance não sorteia de novo.
// Sem foto/escudo/uniforme oficial: o visual usa cores + iniciais do kit.
// ==============================================================================

import { footAdvantage, sideFromAim, type Footedness } from './ambidexterity';

export type MomentKind = 'pass' | 'shot';
/** Curvatura do gesto do dedo (-1..1): desvio do meio do caminho vs corda. */
export function gestureSpinFromPath(points: {x:number;y:number}[]): number {
  if (points.length < 3) return 0;
  const a=points[0], b=points[points.length-1], m=points[Math.floor(points.length/2)];
  const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy); if(len<40) return 0;
  const dev=((m.x-a.x)*dy-(m.y-a.y)*dx)/len;
  return Math.max(-1,Math.min(1,dev/60));
}

export type PassTypeId =
  | 'curto' | 'enfiado' | 'lancamento' | 'cruzamento' | 'escanteio' | 'letra' | 'tabela';

export type ShotTypeId =
  | 'colocado' | 'forte' | 'chapado' | 'cobertura' | 'bicicleta' | 'primeira'
  | 'trivela' | 'folha_seca' | 'penalti' | 'falta' | 'cabeceio';

export type MomentTypeId = PassTypeId | ShotTypeId;

export interface MomentTypeDef {
  id: MomentTypeId;
  kind: MomentKind;
  label: string;
  hint: string;
  /** Distância até o plano do alvo (gol ou companheiro), em metros. */
  distance: number;
  /** Erro base de mira (m) antes do atributo. */
  sigma: number;
  /** Velocidade típica da bola (m/s) com potência 1. */
  speed: number;
  /** Altura de origem da bola (m). */
  startHeight: number;
  /** Multiplicador de arco: >1 sobe mais, <1 rasante. */
  arc: number;
  /** Spin lateral típico (-1..1): positivo curva p/ direita. */
  spin: number;
  /** Topspin extra (chapado mergulha no fim). */
  topspin: number;
  /** Pontos base do lance (combo multiplica). */
  points: number;
  attribute: 'passing' | 'vision' | 'crossing' | 'finishing' | 'shooting' | 'heading' | 'dribbling' | 'composure';
  wall?: boolean;
  /** Altura ideal de chegada p/ passe (janela de recepção). */
  receiveHeight?: [number, number];
  /** Posição lateral do companheiro (m). */
  receiverX?: number;
}

export const PASS_TYPES: MomentTypeDef[] = [
  { id: 'curto', kind: 'pass', label: 'Curto', hint: 'Rasteiro, no pé', distance: 12, sigma: 0.1, speed: 13, startHeight: 0.11, arc: 0.25, spin: 0, topspin: 0, points: 100, attribute: 'passing', receiverX: 2.2, receiveHeight: [0, 0.9] },
  { id: 'enfiado', kind: 'pass', label: 'Enfiado', hint: 'No espaço, nas costas da zaga', distance: 20, sigma: 0.28, speed: 17, startHeight: 0.11, arc: 0.35, spin: 0.1, topspin: 0, points: 140, attribute: 'vision', receiverX: 1.4, receiveHeight: [0, 1.1] },
  { id: 'lancamento', kind: 'pass', label: 'Lançamento', hint: 'Bola longa pro outro lado', distance: 34, sigma: 0.9, speed: 24, startHeight: 0.11, arc: 1.15, spin: 0.05, topspin: 0, points: 140, attribute: 'passing', receiverX: -3.4, receiveHeight: [0, 2.2] },
  { id: 'cruzamento', kind: 'pass', label: 'Cruzamento', hint: 'Da ponta pra área, na cabeça', distance: 24, sigma: 0.72, speed: 21, startHeight: 0.11, arc: 1.0, spin: 0.35, topspin: 0, points: 150, attribute: 'crossing', receiverX: 0.4, receiveHeight: [1.1, 2.4] },
  { id: 'escanteio', kind: 'pass', label: 'Escanteio', hint: 'Efeito pra dentro, fugindo do goleiro', distance: 26, sigma: 0.68, speed: 20, startHeight: 0.11, arc: 1.05, spin: -0.55, topspin: 0, points: 150, attribute: 'crossing', receiverX: 0.8, receiveHeight: [1.0, 2.5] },
  { id: 'letra', kind: 'pass', label: 'De letra', hint: 'Calcanhar de costas — só técnica alta', distance: 13, sigma: 0.5, speed: 14, startHeight: 0.11, arc: 0.45, spin: -0.3, topspin: 0, points: 170, attribute: 'dribbling', receiverX: -2.6, receiveHeight: [0, 1.2] },
  { id: 'tabela', kind: 'pass', label: 'Tabela 1-2', hint: 'Toca e recebe de volta', distance: 11, sigma: 0.16, speed: 15, startHeight: 0.11, arc: 0.3, spin: 0, topspin: 0, points: 130, attribute: 'passing', receiverX: 2.8, receiveHeight: [0, 0.9] },
];

export const SHOT_TYPES: MomentTypeDef[] = [
  { id: 'colocado', kind: 'shot', label: 'Colocado', hint: 'Precisão no canto, menos força', distance: 16, sigma: 0.3, speed: 21, startHeight: 0.11, arc: 0.55, spin: 0.25, topspin: 0, points: 220, attribute: 'finishing' },
  { id: 'forte', kind: 'shot', label: 'Forte', hint: 'Bomba de longe, erro maior', distance: 26, sigma: 0.5, speed: 31, startHeight: 0.11, arc: 0.6, spin: 0.05, topspin: 0.2, points: 240, attribute: 'shooting' },
  { id: 'chapado', kind: 'shot', label: 'Chapado', hint: 'Topspin: a bola mergulha no fim', distance: 20, sigma: 0.34, speed: 27, startHeight: 0.11, arc: 0.85, spin: 0.1, topspin: 1, points: 250, attribute: 'shooting' },
  { id: 'cobertura', kind: 'shot', label: 'Cobertura', hint: 'Cavadinha por cima do goleiro', distance: 14, sigma: 0.3, speed: 15, startHeight: 0.11, arc: 1.7, spin: 0, topspin: 0, points: 260, attribute: 'finishing' },
  { id: 'bicicleta', kind: 'shot', label: 'Bicicleta', hint: 'De costas, bola aérea — maior recompensa', distance: 12, sigma: 0.92, speed: 23, startHeight: 1.7, arc: 0.8, spin: 0.1, topspin: 0.3, points: 320, attribute: 'finishing' },
  { id: 'primeira', kind: 'shot', label: 'De primeira', hint: 'Bola vem rolando: timing manda', distance: 17, sigma: 0.4, speed: 26, startHeight: 0.3, arc: 0.55, spin: 0.1, topspin: 0.2, points: 240, attribute: 'finishing' },
  { id: 'trivela', kind: 'shot', label: 'Trivela', hint: 'Parte externa, foge do goleiro', distance: 19, sigma: 0.44, speed: 24, startHeight: 0.11, arc: 0.7, spin: 0.58, topspin: 0, points: 270, attribute: 'finishing' },
  { id: 'folha_seca', kind: 'shot', label: 'Folha seca', hint: 'Sem spin: balança no ar, ninguém sabe', distance: 24, sigma: 0.48, speed: 26, startHeight: 0.11, arc: 1.0, spin: 0, topspin: 0.55, points: 280, attribute: 'shooting', wall: true },
  { id: 'penalti', kind: 'shot', label: 'Pênalti', hint: '11m, goleiro escolhe o canto pela seed', distance: 11, sigma: 0.14, speed: 24, startHeight: 0.11, arc: 0.4, spin: 0.15, topspin: 0, points: 200, attribute: 'composure' },
  { id: 'falta', kind: 'shot', label: 'Falta', hint: 'Por cima/por fora da barreira', distance: 22, sigma: 0.46, speed: 23, startHeight: 0.11, arc: 1.1, spin: 0.65, topspin: 0.35, points: 260, attribute: 'shooting', wall: true },
  { id: 'cabeceio', kind: 'shot', label: 'Cabeceio', hint: 'Bola aérea, testa firme pro chão', distance: 9, sigma: 0.3, speed: 19, startHeight: 1.9, arc: 0.35, spin: 0, topspin: 0.5, points: 230, attribute: 'heading' },
];

export const MOMENT_TYPES: Record<MomentTypeId, MomentTypeDef> = Object.fromEntries(
  [...PASS_TYPES, ...SHOT_TYPES].map((t) => [t.id, t]),
) as Record<MomentTypeId, MomentTypeDef>;

// ---------------------------------------------------------------------------
// RNG determinístico (mulberry32) + hash de seed textual
// ---------------------------------------------------------------------------

export function hashSeed(seed: string | number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
  const text = String(seed);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRng(seed: string | number): () => number {
  let a = hashSeed(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed de uma etapa derivada da seed do lance (anti-reroll por etapa). */
export function deriveSeed(seed: string | number, stage: number): string {
  return `${seed}#${stage}`;
}

function gaussian(rng: () => number): number {
  // Box-Muller com guarda contra log(0).
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

// ---------------------------------------------------------------------------
// Física da bola: gravidade, arrasto quadrático, Magnus, quique, colisões
// ---------------------------------------------------------------------------

export const BALL_STEP = 1 / 120;
export const GRAVITY = 9.81;
export const GOAL_HALF_WIDTH = 3.66;
export const GOAL_HEIGHT = 2.44;

export interface BallVec { x: number; y: number; z: number }

export interface TrajectoryPoint extends BallVec { t: number }

export type MomentOutcome =
  | 'goal' | 'saved' | 'post' | 'wall' | 'out'
  | 'received' | 'received_hard' | 'intercepted' | 'missed_receiver';

export interface MomentInput {
  typeId: MomentTypeId;
  seed: string | number;
  /** Mira lateral: -1 (esquerda) .. 1 (direita). */
  aimX: number;
  /** Mira de altura: 0 (rasteiro) .. 1 (alto). */
  aimY: number;
  /** Potência: 0.3 .. 1.15 (acima de 1 = força demais). */
  power: number;
  /** Atributo que manda no tipo (40..99). */
  attribute: number;
  opponentOverall?: number;
  /** Combo atual (continuidade): acerto limpo reduz o erro seguinte. */
  combo?: number;
  /** Multiplicador de erro extra (pressão/tempo estourado = 1.8). */
  pressureFactor?: number;
  /** Pé dominante: ambidestro sem pé fraco e imprevisível; pé fraco penaliza. */
  preferredFoot?: Footedness;
  /** Efeito do gesto curvo do dedo (-1..1), soma ao spin do tipo. */
  gestureSpin?: number;
}

export interface MomentResult {
  typeId: MomentTypeId;
  kind: MomentKind;
  outcome: MomentOutcome;
  success: boolean;
  label: string;
  points: number;
  ratingBonus: number;
  trajectory: TrajectoryPoint[];
  /** Ponto onde a bola cruzou o plano do alvo / parou. */
  impact: BallVec;
  speedAtImpact: number;
  keeperDiveX: number;
  seed: string;
  /** Qualidade da execução 0–100 (mira + potência), independente do resultado:
   *  chute perfeito pode ser defendido, chute torto pode entrar. */
  executionQuality: number;
  executionLabel: 'Perfeita' | 'Boa' | 'Regular' | 'Torta';
}

const OUTCOME_LABELS: Record<MomentOutcome, string> = {
  goal: 'GOL! A física fez a parte dela e a bola morreu na rede.',
  saved: 'Defesa do goleiro! Ele leu o canto e espalmou.',
  post: 'NA TRAVE! A bola bateu no poste e saiu.',
  wall: 'Na barreira! Faltou altura ou curva pra passar.',
  out: 'Pra fora. Mira/potência passaram do ponto.',
  received: 'Chegou limpa, no pé do companheiro!',
  received_hard: 'Chegou forte — ele dominou no esforço, mas a jogada segue.',
  intercepted: 'Interceptado! O defensor leu a linha do passe.',
  missed_receiver: 'Longe do companheiro. O passe se perdeu.',
};

export function resolveMoment(input: MomentInput): MomentResult {
  const def = MOMENT_TYPES[input.typeId];
  const seed = String(input.seed);
  const rng = seededRng(`${seed}:${def.id}`);
  // Ambidestria/pé fraco: lado do lance vem da mira (chute) ou do companheiro
  // (passe/cruzamento). Sem preferredFoot, comportamento antigo intacto.
  const foot = footAdvantage(
    input.preferredFoot,
    def.id === 'cruzamento' || def.id === 'escanteio' ? 'cross' : def.kind,
    sideFromAim(def.kind === 'shot' ? input.aimX : (def.receiverX ?? 0) / 3),
  );
  const attribute = clamp((input.attribute || 65) + foot.attributeBonus, 30, 99);
  const opponent = clamp(input.opponentOverall ?? 70, 40, 99);
  const power = clamp(input.power, 0.3, 1.2);
  const combo = Math.max(0, input.combo ?? 0);
  const pressure = clamp(input.pressureFactor ?? 1, 1, 2.2);

  // Erro de mira: tipo difícil + atributo baixo erra muito; combo limpo ajuda;
  // força demais também espalha a mira.
  const sigma =
    def.sigma *
    (1.35 - attribute / 100) *
    Math.pow(0.88, combo) *
    foot.sigmaFactor *
    pressure *
    (power > 1 ? 1 + (power - 1) * 2.2 : 1);
  const errX = gaussian(rng) * sigma;
  const errY = gaussian(rng) * sigma * 0.7;

  const isShot = def.kind === 'shot';
  const targetX = isShot
    ? clamp(input.aimX, -1.25, 1.25) * (GOAL_HALF_WIDTH - 0.35) + errX
    : (def.receiverX ?? 0) + clamp(input.aimX, -1, 1) * 1.6 + errX;
  const receiveMid = def.receiveHeight ? (def.receiveHeight[0] + def.receiveHeight[1]) / 2 : 0.5;
  const targetY = isShot
    ? clamp(input.aimY, 0, 1.2) * (GOAL_HEIGHT - 0.25) + 0.15 + errY
    : Math.max(0.12, receiveMid + (clamp(input.aimY, 0, 1) - 0.5) * 1.5 + errY);

  // Velocidade inicial resolvida pro alvo, com compensação de gravidade.
  // Arco alto = voo mais longo e lento; rasante = voo curto e rápido.
  const speed = def.speed * (0.72 + power * 0.42) * (0.88 + attribute / 400);
  const flightTime = def.distance / Math.max(6, speed * (def.arc > 1.2 ? 0.82 : 0.97));
  const start: BallVec = { x: 0, y: def.startHeight, z: 0 };
  let vx = (targetX - start.x) / flightTime;
  let vz = def.distance / flightTime;
  let vy =
    (targetY - start.y + 0.5 * GRAVITY * flightTime * flightTime * (def.arc > 0.9 ? 1 : 0.55)) /
    flightTime;
  if (def.arc <= 0.4) vy = Math.min(vy, 2.2); // passe rasteiro não sobe
  if (def.id === 'cobertura') vy = Math.max(vy, 5.2);

  // Spin: trivela/falta curvam pra fora do goleiro conforme o lado da mira;
  // folha seca quase não tem spin, mas balança (knuckle) pela seed.
  let spin = def.spin * (input.aimX < 0 ? -1 : 1) + Math.max(-1, Math.min(1, input.gestureSpin ?? 0)) * 0.8;
  if (def.id === 'escanteio') spin = def.spin; // sempre pra dentro
  const knucklePhase = rng() * Math.PI * 2;
  const knuckleAmp = def.id === 'folha_seca' ? 2.6 : 0;

  // Goleiro: escolhe o canto pela seed (anti-reroll), alcance pelo OVR rival.
  const keeperGuess = rng();
  // Perto do gol o goleiro lê menos (pênalti/bicicleta não podem converter
  // menos que chute de longe): acerto do canto cai com a proximidade.
  // Atributo importa: craque engana o goleiro, perna de pau é lido fácil.
  const typeReadBonus = def.id === 'bicicleta' ? 0.1 : def.id === 'falta' ? 0.06 : 0;
  const keeperReadChance = clamp(
    0.62 - Math.max(0, 20 - def.distance) * 0.022 + typeReadBonus - (attribute - opponent) * 0.009 + foot.readDelta,
    0.16, 0.78,
  );
  const keeperDiveX = isShot
    ? keeperGuess < keeperReadChance
      ? targetX * (0.72 + rng() * 0.34) * (0.82 + opponent / 260) * (1.28 - attribute / 200)
      : -Math.sign(targetX || 1) * (1.1 + rng() * 1.7)
    : 0;
  const keeperReach = (0.94 + (opponent - 50) / 85) * (1.32 - attribute / 175); // atributo alto tira do alcance

  // Defensor no caminho do passe (cápsula): posição pela seed.
  const defenderZ = def.distance * (0.45 + rng() * 0.2);
  const defenderInLine = rng() < clamp(def.sigma * 0.45 + foot.readDelta, 0.05, 0.28);
  const defenderX =
    (def.receiverX ?? 0) * 0.55 +
    (defenderInLine ? (rng() - 0.5) * 1.1 : Math.sign(rng() - 0.5 || 1) * (1.5 + rng() * 2.2));
  const defenderHeight = 1.85;

  const wallZ = 9.15;
  const dragK = 0.0038;
  const pos: BallVec = { ...start };
  const trajectory: TrajectoryPoint[] = [{ ...pos, t: 0 }];
  let outcome: MomentOutcome | null = null;
  let impact: BallVec = { ...pos };
  let speedAtImpact = Math.hypot(vx, vy, vz);
  let t = 0;
  let step = 0;
  const maxSteps = 120 * 6;

  while (!outcome && step < maxSteps) {
    const prev = { ...pos };
    const speedNow = Math.hypot(vx, vy, vz);
    // Arrasto quadrático + Magnus lateral + topspin (mergulho) + knuckle.
    const drag = dragK * speedNow;
    vx += (-drag * vx + spin * vz * 0.09 + Math.sin(t * 11 + knucklePhase) * knuckleAmp) * BALL_STEP;
    vy += (-GRAVITY - drag * vy - def.topspin * 1.7) * BALL_STEP;
    vz += -drag * vz * BALL_STEP;
    pos.x += vx * BALL_STEP;
    pos.y += vy * BALL_STEP;
    pos.z += vz * BALL_STEP;
    t += BALL_STEP;
    step++;

    // Quique no gramado (restituição 0,55 + atrito horizontal).
    if (pos.y < 0.11 && vy < 0) {
      pos.y = 0.11;
      if (Math.abs(vy) > 1.4) {
        vy = -vy * 0.55;
        vx *= 0.85;
        vz *= 0.9;
        spin *= 0.6;
      } else {
        // Rolando no gramado: atrito suave, sem matar a bola a cada passo.
        vy = 0;
        const roll = Math.exp(-0.32 * BALL_STEP);
        vx *= roll;
        vz *= roll;
      }
    }

    if (step % 4 === 0) trajectory.push({ ...pos, t });

    // Barreira (falta/folha seca): bloqueia chute baixo no meio.
    if (def.wall && prev.z < wallZ && pos.z >= wallZ && pos.x > -1.95 && pos.x < 0.45 && pos.y < 1.78) {
      outcome = 'wall';
      impact = { ...pos };
      break;
    }

    // Interceptação: defensor corta bola baixa perto dele.
    if (!isShot && prev.z < defenderZ && pos.z >= defenderZ) {
      if (Math.abs(pos.x - defenderX) < 0.75 && pos.y < defenderHeight) {
        outcome = 'intercepted';
        impact = { ...pos };
        break;
      }
    }

    // Plano do alvo.
    if (pos.z >= def.distance) {
      impact = { ...pos };
      speedAtImpact = Math.hypot(vx, vy, vz);
      if (isShot) {
        const nearPost =
          (Math.abs(Math.abs(pos.x) - GOAL_HALF_WIDTH) < 0.13 && pos.y < GOAL_HEIGHT + 0.1) ||
          (Math.abs(pos.y - GOAL_HEIGHT) < 0.13 && Math.abs(pos.x) < GOAL_HALF_WIDTH);
        if (nearPost) outcome = 'post';
        else if (Math.abs(pos.x) > GOAL_HALF_WIDTH || pos.y > GOAL_HEIGHT || pos.y < 0) outcome = 'out';
        else if (
          Math.hypot(pos.x - keeperDiveX, pos.y - 1.05) < keeperReach &&
          // Cobertura/chapado alto por cima do goleiro adiantado é indefensável.
          !(def.id === 'cobertura' && pos.y > 1.55)
        ) outcome = 'saved';
        else outcome = 'goal';
      } else {
        const receiverX = def.receiverX ?? 0;
        const distToReceiver = Math.abs(pos.x - receiverX);
        const [hMin, hMax] = def.receiveHeight ?? [0, 2.2];
        const heightOk = pos.y >= hMin - 0.25 && pos.y <= hMax + 0.35;
        const receiverTolerance = clamp(1.55 - def.distance / 42, 0.78, 1.18);
        if (distToReceiver <= receiverTolerance && heightOk) {
          outcome = speedAtImpact > 21.5 || distToReceiver > 0.8 ? 'received_hard' : 'received';
        } else {
          outcome = 'missed_receiver';
        }
      }
      break;
    }

    // Bola morreu antes (potência fraca demais / rolou e parou).
    if (t > 1.2 && Math.hypot(vx, vz) < 0.7 && pos.y <= 0.12) {
      impact = { ...pos };
      outcome = isShot ? 'saved' : 'missed_receiver';
      break;
    }
  }

  if (!outcome) {
    outcome = isShot ? 'out' : 'missed_receiver';
    impact = { ...pos };
  }
  trajectory.push({ ...impact, t });

  // Sensação do lance: o jogador lê na hora se executou bem, mesmo quando o
  // goleiro salva ou a bola entra no sufoco. Erro de mira pequeno + potência
  // na zona ideal (0,65–0,95) = execução perfeita.
  const aimError = Math.hypot(errX, errY);
  const powerPenalty = power > 0.95 ? (power - 0.95) * 160 : power < 0.55 ? (0.55 - power) * 120 : 0;
  const executionQuality = Math.max(0, Math.min(100, Math.round(100 - aimError * 55 - powerPenalty)));
  const executionLabel = executionQuality >= 85 ? 'Perfeita' : executionQuality >= 65 ? 'Boa' : executionQuality >= 40 ? 'Regular' : 'Torta';

  const success = outcome === 'goal' || outcome === 'received' || outcome === 'received_hard';
  const clean = outcome === 'goal' || outcome === 'received';
  const points = success ? Math.round(def.points * (clean ? 1 : 0.7)) : outcome === 'post' ? 60 : 0;
  const ratingBonus = success ? (isShot ? 0.45 : 0.3) * (clean ? 1 : 0.7) : 0;

  return {
    typeId: def.id,
    kind: def.kind,
    outcome,
    success,
    label: OUTCOME_LABELS[outcome],
    points,
    ratingBonus,
    trajectory,
    impact,
    speedAtImpact,
    keeperDiveX,
    seed,
    executionQuality,
    executionLabel,
  };
}

// ---------------------------------------------------------------------------
// Continuidade / combo: sequência encadeada, bola não reseta entre etapas
// ---------------------------------------------------------------------------

export const CONTINUITY_SEQUENCES: MomentTypeId[][] = [
  ['curto', 'tabela', 'enfiado', 'cruzamento', 'cabeceio'],
  ['curto', 'enfiado', 'colocado'],
  ['tabela', 'enfiado', 'letra', 'trivela'],
  ['curto', 'lancamento', 'cruzamento', 'bicicleta'],
  ['enfiado', 'curto', 'tabela', 'forte'],
];

export function continuitySequence(seed: string | number): MomentTypeId[] {
  const rng = seededRng(`continuity:${seed}`);
  return CONTINUITY_SEQUENCES[Math.floor(rng() * CONTINUITY_SEQUENCES.length)];
}

export function comboMultiplier(combo: number): number {
  return 1 + Math.min(4, Math.max(0, combo)) * 0.5; // x1 → x3
}

/** Pressão por etapa: 7s na primeira, apertando até 4,5s. */
export function stageTimeLimit(stage: number): number {
  return Math.max(4.5, 7 - stage * 0.6);
}

export function continuityRating(points: number, stagesDone: number, totalStages: number, scored: boolean): number {
  const base = totalStages > 0 ? (stagesDone / totalStages) * 6 : 0;
  return Math.round(Math.min(10, base + (scored ? 3 : 0) + Math.min(1, points / 1500)) * 10) / 10;
}

// ---------------------------------------------------------------------------
// Deslize contínuo: desenhar a trajetória com o dedo, sem soltar
// ---------------------------------------------------------------------------

export interface SwipePoint { x: number; z: number }
export interface SwipeActor { x: number; z: number }

export interface SwipeResult {
  outcome: 'goal' | 'intercepted' | 'out' | 'released' | 'lost_contact' | 'short';
  success: boolean;
  reached: number;
  totalTeammates: number;
  points: number;
  ratingBonus: number;
  label: string;
}

export const SWIPE_GOAL_Z = 46;
export const SWIPE_HALF_WIDTH = 10.5;

export function swipeLayout(seed: string | number): { teammates: SwipeActor[]; defenders: SwipeActor[] } {
  const rng = seededRng(`swipe:${seed}`);
  const teammates: SwipeActor[] = [];
  for (let i = 0; i < 6; i++) {
    teammates.push({ x: (i % 2 === 0 ? -1 : 1) * (2.4 + rng() * 3.4), z: 7 + i * 6.4 });
  }
  const defenders: SwipeActor[] = [];
  for (let i = 0; i < 5; i++) {
    defenders.push({ x: (rng() - 0.5) * 11, z: 10 + i * 7.2 });
  }
  return { teammates, defenders };
}

function distToSegment(p: SwipePoint, a: SwipePoint, b: SwipePoint): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz || 1;
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / len2, 0, 1);
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

export function evaluateSwipe(
  path: SwipePoint[],
  teammates: SwipeActor[],
  defenders: SwipeActor[],
  releasedEarly: boolean,
): SwipeResult {
  const total = teammates.length;
  const finish = (outcome: SwipeResult['outcome'], reached: number, label: string): SwipeResult => {
    const scored = outcome === 'goal';
    const points = Math.round(reached * 110 * comboMultiplier(reached) + (scored ? 300 * comboMultiplier(reached) : 0));
    return {
      outcome,
      success: scored || reached >= Math.ceil(total / 2),
      reached,
      totalTeammates: total,
      points,
      ratingBonus: scored ? 0.5 : reached >= 3 ? 0.25 : 0,
      label,
    };
  };

  if (path.length < 2) return finish('short', 0, 'Deslize desenhando o caminho da bola até os companheiros.');

  let reached = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (Math.hypot(b.x - a.x, b.z - a.z) > 4.2) {
      return finish('lost_contact', reached, 'O dedo correu demais e perdeu o contato com a bola.');
    }
    if (Math.abs(b.x) > SWIPE_HALF_WIDTH) {
      return finish('out', reached, 'Saiu pela lateral. A jogada morreu.');
    }
    for (const d of defenders) {
      if (distToSegment(d, a, b) < 0.9) {
        return finish('intercepted', reached, 'Interceptado! O caminho cruzou o defensor.');
      }
    }
    while (reached < total && distToSegment(teammates[reached], a, b) < 1.7) reached++;
    if (b.z >= SWIPE_GOAL_Z) {
      if (Math.abs(b.x) <= GOAL_HALF_WIDTH && reached >= 3) {
        return finish('goal', reached, 'GOOOL deslizando! Tabela desenhada até a rede.');
      }
      return finish('out', reached, 'Chegou no fundo, mas fora do gol (ou sem tabela suficiente).');
    }
  }
  if (releasedEarly) return finish('released', reached, 'Soltou o dedo — a jogada parou onde estava.');
  return finish('short', reached, 'A jogada parou antes do gol.');
}

// ---------------------------------------------------------------------------
// Qualidade gráfica: Automático/Básico/Equilibrado/Alto/Ultra
// ---------------------------------------------------------------------------

export type GraphicsQualitySetting = 'auto' | 'basico' | 'equilibrado' | 'alto' | 'ultra';
export type GraphicsQualityPreset = Exclude<GraphicsQualitySetting, 'auto'>;

export interface QualityPreset {
  id: GraphicsQualityPreset;
  label: string;
  dpr: number;
  fpsCap: number;
  crowd: number; // 0..1 densidade da torcida/partículas
  shadows: boolean;
  detail: boolean; // listras/cabelo/número detalhados
  trail: number; // pontos de rastro
}

export const QUALITY_PRESETS: Record<GraphicsQualityPreset, QualityPreset> = {
  basico: { id: 'basico', label: 'Básico', dpr: 1, fpsCap: 30, crowd: 0.15, shadows: false, detail: false, trail: 4 },
  equilibrado: { id: 'equilibrado', label: 'Equilibrado', dpr: 1.5, fpsCap: 60, crowd: 0.5, shadows: true, detail: true, trail: 8 },
  alto: { id: 'alto', label: 'Alto', dpr: 2, fpsCap: 60, crowd: 0.8, shadows: true, detail: true, trail: 12 },
  ultra: { id: 'ultra', label: 'Ultra', dpr: 2.5, fpsCap: 120, crowd: 1, shadows: true, detail: true, trail: 16 },
};

export const QUALITY_OPTIONS: { id: GraphicsQualitySetting; label: string; hint: string }[] = [
  { id: 'auto', label: 'Automático', hint: 'Detecta o aparelho e ajusta pelo fps real' },
  { id: 'basico', label: 'Básico', hint: 'Celular fraco / economizar bateria' },
  { id: 'equilibrado', label: 'Equilibrado', hint: 'Maioria dos aparelhos' },
  { id: 'alto', label: 'Alto', hint: 'Intermediário forte' },
  { id: 'ultra', label: 'Ultra', hint: 'Top de linha (cai pra Alto se não aguentar)' },
];

export interface DeviceHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  devicePixelRatio?: number;
  screenWidth?: number;
  batteryLevel?: number;
  batteryCharging?: boolean;
  /** Hz da tela (120 no Galaxy S23+): aparelho forte + tela rápida = Ultra. */
  refreshRate?: number;
}

export function detectQuality(hints: DeviceHints): GraphicsQualityPreset {
  if (
    hints.batteryLevel !== undefined &&
    hints.batteryLevel < 0.2 &&
    hints.batteryCharging === false
  ) return 'basico';
  const memory = hints.deviceMemory ?? 4;
  const cores = hints.hardwareConcurrency ?? 4;
  const dpr = hints.devicePixelRatio ?? 1.5;
  if (memory <= 2 || cores <= 2) return 'basico';
  if (memory >= 8 && cores >= 8 && dpr >= 2.3) return 'ultra';
  if ((hints.refreshRate ?? 60) >= 100 && memory >= 6 && cores >= 6 && dpr >= 2) return 'ultra';
  if (memory >= 6 && cores >= 6) return 'alto';
  return 'equilibrado';
}

export function resolveQuality(setting: GraphicsQualitySetting, hints: DeviceHints): QualityPreset {
  if (setting === 'auto') return QUALITY_PRESETS[detectQuality(hints)];
  // Ultra em aparelho fraco cai pra Alto (não trava o lance).
  if (setting === 'ultra' && detectQuality(hints) === 'basico') return QUALITY_PRESETS.alto;
  return QUALITY_PRESETS[setting];
}

const QUALITY_ORDER: GraphicsQualityPreset[] = ['basico', 'equilibrado', 'alto', 'ultra'];

export function downgradeQuality(current: GraphicsQualityPreset): GraphicsQualityPreset {
  const idx = QUALITY_ORDER.indexOf(current);
  return QUALITY_ORDER[Math.max(0, idx - 1)];
}

/** Fps sustentado abaixo de 72% do cap por ~2s = descer um nível (só no Automático). */
export function shouldDowngradeForFps(measuredFps: number, preset: QualityPreset): boolean {
  return measuredFps > 0 && measuredFps < preset.fpsCap * 0.72 && preset.id !== 'basico';
}

export function isGraphicsQualitySetting(value: unknown): value is GraphicsQualitySetting {
  return value === 'auto' || value === 'basico' || value === 'equilibrado' || value === 'alto' || value === 'ultra';
}
