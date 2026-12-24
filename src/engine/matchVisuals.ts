// Visuais procedurais da partida ao vivo (lote movimento 23/12/2026).
//
// Antes, os 22 da partida eram pontinhos de 4,5px parados na formação com
// micro-flutuação de 2px — por isso o movimento (que já existia no editor,
// na Altinha/Freestyle e no lance decisivo) não aparecia no jogo. Aqui fica
// a lógica PURA e testável do novo desenho: variantes de personagem geradas
// em código (zero download, vale pro Básico), alvo tático com bloco do time
// deslocando conforme a bola, pressão dos mais próximos, espaçamento sem
// amontoar, troca pro jogador mais perto da bola, trava de saída de bola e
// parâmetros de visibilidade da bola. Tudo procedural nosso, sem asset
// externo e sem tocar no save.

import { MATCH_VISUAL_CONFIG } from './matchVisualConfig';

export { MATCH_VISUAL_CONFIG };

export interface Vec {
  x: number;
  y: number;
}

export type VisualGender = 'F' | 'M';

export type VisualHairStyle =
  | 'curto'
  | 'buzz'
  | 'afro'
  | 'dreads'
  | 'careca'
  | 'longo'
  | 'coque'
  | 'tranca'
  | 'franja';

export interface CharacterVariant {
  seed: number;
  gender: VisualGender;
  skinTone: string;
  hairColor: string;
  hairStyle: VisualHairStyle;
  kitPrimary: string;
  kitSecondary: string;
  shorts: string;
}

/** Tons de pele do elenco procedural (do mais claro ao mais escuro). */
export const SKIN_TONES = [
  '#f6d7b8',
  '#f1c27d',
  '#e0ac69',
  '#c68642',
  '#8d5524',
  '#5c3836',
] as const;

export const HAIR_COLORS = [
  '#17130f',
  '#2b1d12',
  '#4a2f1b',
  '#7a4a21',
  '#b7791f',
  '#d9c27a',
  '#9aa0a6',
] as const;

const FEMALE_HAIR: readonly VisualHairStyle[] = ['longo', 'coque', 'tranca', 'franja', 'afro', 'dreads'];
const MALE_HAIR: readonly VisualHairStyle[] = ['curto', 'buzz', 'afro', 'dreads', 'careca', 'tranca'];

/** Hash determinístico (FNV-1a) — mesma semente, mesmo personagem sempre. */
export function hashSeed(input: string | number): number {
  const text = String(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function pick<T>(pool: readonly T[], seed: number, salt: number): T {
  return pool[(seed + salt * 2654435761) % pool.length] as T;
}

export interface VariantOptions {
  gender?: VisualGender;
  kitPrimary?: string;
  kitSecondary?: string;
  shorts?: string;
}

/**
 * Variante determinística de um personagem a partir de uma semente estável
 * (id/nome do jogador). Sem gênero informado, ~40% nascem jogadoras — a liga
 * já é mista (jogadora junto), o desenho só passa a mostrar isso.
 */
export function characterVariant(seedInput: string | number, opts: VariantOptions = {}): CharacterVariant {
  const seed = hashSeed(seedInput);
  const gender: VisualGender = opts.gender ?? (seed % 10 < 4 ? 'F' : 'M');
  const hairStyle = pick(gender === 'F' ? FEMALE_HAIR : MALE_HAIR, seed, 3);
  return {
    seed,
    gender,
    skinTone: pick(SKIN_TONES, seed, 1),
    hairColor: pick(HAIR_COLORS, seed, 2),
    hairStyle,
    kitPrimary: opts.kitPrimary ?? '#dc2626',
    kitSecondary: opts.kitSecondary ?? '#ffffff',
    shorts: opts.shorts ?? opts.kitSecondary ?? '#ffffff',
  };
}

/**
 * Variantes de um time inteiro garantindo mistura feminino/masculino nos
 * NPCs: se o sorteio determinístico deixar menos de `minFemale` jogadoras
 * (ou menos de `minMale` jogadores), os índices estáveis do meio do elenco
 * viram o gênero que falta, com cabelo coerente. O usuário (se estiver no
 * elenco) deve vir com `gender` explícito via `genders[i]`.
 */
export function squadVariants(
  seedInputs: readonly (string | number)[],
  opts: VariantOptions & { genders?: readonly (VisualGender | undefined)[]; minFemale?: number; minMale?: number } = {},
): CharacterVariant[] {
  const variants = seedInputs.map((seed, i) =>
    characterVariant(seed, { ...opts, gender: opts.genders?.[i] }),
  );
  const minFemale = opts.minFemale ?? 3;
  const minMale = opts.minMale ?? 3;
  const flipOrder = [5, 1, 9, 3, 7, 2, 8, 4, 6, 10, 0];
  const ensure = (gender: VisualGender, min: number) => {
    let count = variants.filter((v) => v.gender === gender).length;
    for (const idx of flipOrder) {
      if (count >= min || idx >= variants.length) break;
      const current = variants[idx];
      if (!current || current.gender === gender || opts.genders?.[idx]) continue;
      variants[idx] = characterVariant(seedInputs[idx] as string | number, { ...opts, gender });
      count += 1;
    }
  };
  ensure('F', minFemale);
  ensure('M', minMale);
  return variants;
}

// ---------------------------------------------------------------------------
// Alvo tático: bloco desloca com a bola + pressão + espaçamento
// ---------------------------------------------------------------------------

export interface TacticalPlayerInput {
  base: Vec;
  isGoalkeeper?: boolean;
}

export interface TacticalOptions {
  pitch: { w: number; h: number };
  /** Quantos jogadores de linha pressionam a bola (2–3). */
  pressCount?: number;
  /** Distância mínima entre jogadores do mesmo time (anti-amontoado). */
  minSpacing?: number;
  margin?: number;
  /** X do gol que este time defende (contenção fica entre bola e gol). */
  defendGoalX?: number;
  /** Relógio p/ o balanço lateral da contenção (jockey). */
  nowMs?: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Alvo de cada jogador neste instante:
 * - o bloco inteiro desloca na direção da bola (time sobe quando a bola
 *   avança, recua quando ela volta) — nada de totem parado na formação;
 * - os 2–3 de linha mais próximos pressionam a bola, cada um parando num
 *   anel ao redor dela (sem os três caírem no mesmo pixel);
 * - o goleiro acompanha pouco, preso perto do gol;
 * - separação iterativa garante espaçamento mínimo dentro do time.
 */
export function computeTacticalTargets(
  players: readonly TacticalPlayerInput[],
  ball: Vec,
  opts: TacticalOptions,
): Vec[] {
  const cfg = MATCH_VISUAL_CONFIG;
  const { w, h } = opts.pitch;
  const pressCount = clamp(opts.pressCount ?? cfg.pressure.pressCount, 0, 3);
  const minSpacing = opts.minSpacing ?? cfg.spacing.minDistance;
  const margin = opts.margin ?? cfg.spacing.margin;

  const blockDx = clamp((ball.x - w / 2) * cfg.block.shiftXFactor, -cfg.block.shiftXMax, cfg.block.shiftXMax);
  const blockDy = clamp((ball.y - h / 2) * cfg.block.shiftYFactor, -cfg.block.shiftYMax, cfg.block.shiftYMax);

  const targets: Vec[] = players.map((p) => {
    if (p.isGoalkeeper) {
      return {
        x: p.base.x + blockDx * cfg.block.goalkeeperShiftFactor,
        y: p.base.y + clamp((ball.y - h / 2) * cfg.block.goalkeeperYFactor, -cfg.block.goalkeeperYMax, cfg.block.goalkeeperYMax),
      };
    }
    return { x: p.base.x + blockDx, y: p.base.y + blockDy };
  });

  // Pressão: os mais próximos da bola (já com o bloco deslocado) vão nela.
  const pressers = players
    .map((p, i) => ({ i, d: Math.hypot((targets[i] as Vec).x - ball.x, (targets[i] as Vec).y - ball.y), gk: Boolean(p.isGoalkeeper) }))
    .filter((entry) => !entry.gk)
    .sort((a, b) => a.d - b.d)
    .slice(0, pressCount);

  const pressBlend = cfg.pressure.blendByRank;
  pressers.forEach((entry, rank) => {
    const target = targets[entry.i] as Vec;
    let ringPoint: Vec;
    if (rank === 0 && opts.defendGoalX !== undefined) {
      // Contenção (jockey): o mais próximo acompanha sem dar bote seco —
      // fica entre a bola e o próprio gol, à distância de contenção,
      // balançando de lado pra fechar o ângulo enquanto a cobertura chega.
      const goal = { x: opts.defendGoalX, y: h / 2 };
      const dx = goal.x - ball.x;
      const dy = goal.y - ball.y;
      const dist = Math.hypot(dx, dy) || 1;
      const shuffle = Math.sin(((opts.nowMs ?? 0) / 1000) * cfg.pressure.containShuffleHz * Math.PI * 2 + entry.i)
        * cfg.pressure.containShufflePx;
      ringPoint = {
        x: ball.x + (dx / dist) * cfg.pressure.containDistance + (-dy / dist) * shuffle,
        y: ball.y + (dy / dist) * cfg.pressure.containDistance + (dx / dist) * shuffle,
      };
    } else {
      const angle = Math.atan2(target.y - ball.y, target.x - ball.x) + rank * 0.9;
      const ring = cfg.pressure.ringBase + rank * cfg.pressure.ringStep;
      ringPoint = { x: ball.x + Math.cos(angle) * ring, y: ball.y + Math.sin(angle) * ring };
    }
    const blend = pressBlend[rank] ?? 0.45;
    targets[entry.i] = {
      x: target.x + (ringPoint.x - target.x) * blend,
      y: target.y + (ringPoint.y - target.y) * blend,
    };
  });

  // Espaçamento: empurra pares colados (2 passadas bastam em 11 jogadores).
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < targets.length; i += 1) {
      for (let j = i + 1; j < targets.length; j += 1) {
        const a = targets[i] as Vec;
        const b = targets[j] as Vec;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist >= minSpacing) continue;
        if (dist < 0.01) {
          dx = 1;
          dy = (i - j) * 0.5;
          dist = Math.hypot(dx, dy);
        }
        const push = ((minSpacing - dist) / dist) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }

  return targets.map((t) => ({
    x: clamp(t.x, margin, w - margin),
    y: clamp(t.y, margin, h - margin),
  }));
}

/** Índice do jogador mais perto da bola (troca de controlado). */
export function nearestToBall(positions: readonly Vec[], ball: Vec): number {
  let best = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  positions.forEach((pos, i) => {
    const d = Math.hypot(pos.x - ball.x, pos.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

/**
 * Troca pro jogador mais perto da bola com histerese: só troca se o outro
 * estiver `hysteresis` px mais perto que o atual (sem piscar a cada frame).
 */
export function pickControlledIndex(
  positions: readonly Vec[],
  ball: Vec,
  currentIndex: number,
  hysteresis = MATCH_VISUAL_CONFIG.movement.switchHysteresis,
): number {
  const nearest = nearestToBall(positions, ball);
  if (nearest < 0) return currentIndex;
  if (currentIndex < 0 || currentIndex >= positions.length) return nearest;
  const current = positions[currentIndex] as Vec;
  const candidate = positions[nearest] as Vec;
  const currentDist = Math.hypot(current.x - ball.x, current.y - ball.y);
  const candidateDist = Math.hypot(candidate.x - ball.x, candidate.y - ball.y);
  return candidateDist + hysteresis < currentDist ? nearest : currentIndex;
}

// ---------------------------------------------------------------------------
// Movimento suave até o alvo + passada (pernas/braços pela velocidade)
// ---------------------------------------------------------------------------

export interface StepResult {
  pos: Vec;
  /** Velocidade real do passo em px/s (governa a animação das pernas). */
  speed: number;
  arrived: boolean;
}

/** Anda em direção ao alvo com teto de velocidade — sem teleporte. */
export function stepTowards(current: Vec, target: Vec, maxSpeedPxPerSec: number, dtSec: number): StepResult {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05 || dtSec <= 0) return { pos: { ...current }, speed: 0, arrived: dist < 0.05 };
  // Acelera suave perto do alvo pra não oscilar em volta dele.
  const speed = Math.min(maxSpeedPxPerSec, Math.max(14, dist * 3.2));
  const step = Math.min(dist, speed * dtSec);
  return {
    pos: { x: current.x + (dx / dist) * step, y: current.y + (dy / dist) * step },
    speed: step / dtSec,
    arrived: step >= dist,
  };
}

/** Avança a fase da passada proporcional à velocidade de deslocamento. */
export function advanceStride(phase: number, speedPxPerSec: number, dtSec: number): number {
  return phase + dtSec * (2.2 + speedPxPerSec * 0.16);
}

export interface LimbSwing {
  /** Deslocamento horizontal das pernas (px), sinais opostos. */
  legSwing: number;
  armSwing: number;
  /** Sobe-e-desce do corpo correndo (px). */
  bob: number;
  /** 0 parado … 1 correndo forte. */
  intensity: number;
}

export function limbSwing(phase: number, speedPxPerSec: number, reducedMotion = false): LimbSwing {
  if (reducedMotion) return { legSwing: 0, armSwing: 0, bob: 0, intensity: 0 };
  const intensity = clamp(speedPxPerSec / 70, 0, 1);
  const swing = Math.sin(phase) * (0.6 + intensity * 3.4);
  return {
    legSwing: swing,
    armSwing: -swing * 0.75,
    bob: Math.abs(Math.cos(phase)) * intensity * 1.6,
    intensity,
  };
}

// ---------------------------------------------------------------------------
// Trava de saída de bola (início e após gol)
// ---------------------------------------------------------------------------

export const KICKOFF_LOCK_MS = MATCH_VISUAL_CONFIG.kickoff.lockMs;

export interface KickoffLock {
  startedAt: number;
  durationMs: number;
}

export function createKickoffLock(now: number, durationMs: number = KICKOFF_LOCK_MS): KickoffLock {
  return { startedAt: now, durationMs };
}

export interface KickoffLockState {
  locked: boolean;
  remainingMs: number;
  /** 0 no apito da trava … 1 quando libera. */
  progress: number;
}

export function kickoffLockState(lock: KickoffLock | null | undefined, now: number): KickoffLockState {
  if (!lock) return { locked: false, remainingMs: 0, progress: 1 };
  const elapsed = now - lock.startedAt;
  if (elapsed >= lock.durationMs) return { locked: false, remainingMs: 0, progress: 1 };
  return {
    locked: true,
    remainingMs: Math.max(0, lock.durationMs - elapsed),
    progress: clamp(elapsed / lock.durationMs, 0, 1),
  };
}

// ---------------------------------------------------------------------------
// Bola visível + rastro curto
// ---------------------------------------------------------------------------

/** Bola da partida: maior que o pontinho antigo (4,5px), contorno forte. */
export const BALL_VISUAL = MATCH_VISUAL_CONFIG.ball;

/**
 * Atrito da bola por clima: na chuva o gramado molhado segura menos e a
 * bola desliza mais longe (damp menor); na neve ela freia antes.
 */
export function ballDampForWeather(weather: string | undefined | null): number {
  return MATCH_VISUAL_CONFIG.ball.dampByWeather[weather ?? 'sunny'] ?? MATCH_VISUAL_CONFIG.ball.dampByWeather.sunny as number;
}

/** Empurra a posição atual no rastro, mantendo só os últimos N pontos. */
export function pushBallTrail(trail: readonly Vec[], pos: Vec, maxLength: number = BALL_VISUAL.trailLength): Vec[] {
  const last = trail[trail.length - 1];
  if (last && Math.hypot(pos.x - last.x, pos.y - last.y) < 1.5) return [...trail];
  return [...trail, { x: pos.x, y: pos.y }].slice(-Math.max(0, maxLength));
}

/** Nome curto pro indicador do usuário (primeiro nome, teto de 10 chars). */
export function shortPlayerName(name: string | undefined | null): string {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return first.length > 10 ? `${first.slice(0, 9)}…` : first || 'Você';
}

// ---------------------------------------------------------------------------
// Troca assistida: quem é o próximo jogador
// ---------------------------------------------------------------------------

/**
 * Próximo jogador da troca assistida: o companheiro mais perto da bola
 * excluindo o controlado atual (é quem ganha o indicador na tela).
 */
export function nextControlledIndex(positions: readonly Vec[], ball: Vec, currentIndex: number): number {
  let best = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  positions.forEach((pos, i) => {
    if (i === currentIndex) return;
    const d = Math.hypot(pos.x - ball.x, pos.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

// ---------------------------------------------------------------------------
// Torcida instanciada nas cores do clube (leve; qualidade governa)
// ---------------------------------------------------------------------------

export interface CrowdDot {
  /** 0..1 ao longo da arquibancada. */
  u: number;
  /** 0..1 na profundidade da faixa. */
  v: number;
  color: string;
  /** Fase do pulinho (determinística). */
  phase: number;
}

/**
 * Pontinhos de torcida determinísticos nas cores dos dois clubes (metade
 * pra cada lado). Quantidade vem da qualidade gráfica: Básico leve, Ultra
 * cheio — sem baixar nada, só retângulos de 2px no canvas.
 */
export function crowdDots(
  quality: string | undefined | null,
  homeColors: readonly string[],
  awayColors: readonly string[],
): CrowdDot[] {
  const count = MATCH_VISUAL_CONFIG.crowd.dotsByQuality[quality ?? 'auto']
    ?? MATCH_VISUAL_CONFIG.crowd.dotsByQuality.auto as number;
  const dots: CrowdDot[] = [];
  for (let i = 0; i < count; i += 1) {
    const seed = hashSeed(`crowd-${i}`);
    const homeSide = i % 2 === 0;
    const colors = homeSide ? homeColors : awayColors;
    dots.push({
      u: homeSide ? (seed % 500) / 1000 : 0.5 + ((seed >> 3) % 500) / 1000,
      v: ((seed >> 6) % 100) / 100,
      color: colors[seed % Math.max(1, colors.length)] ?? '#ffffff',
      phase: (seed % 628) / 100,
    });
  }
  return dots;
}

// ---------------------------------------------------------------------------
// Cutscene curta de gol (não pausa o jogo; toque pula)
// ---------------------------------------------------------------------------

export interface GoalCutscene {
  startedAt: number;
  durationMs: number;
  clubName: string;
  scorerName?: string;
  skipped: boolean;
}

export function createGoalCutscene(
  now: number,
  clubName: string,
  scorerName?: string,
  durationMs: number = MATCH_VISUAL_CONFIG.goalCutscene.durationMs,
): GoalCutscene {
  return { startedAt: now, durationMs, clubName, scorerName, skipped: false };
}

export function skipGoalCutscene(cutscene: GoalCutscene): GoalCutscene {
  return { ...cutscene, skipped: true };
}

export interface GoalCutsceneState {
  active: boolean;
  /** 0 entra … 1 sai (governa fade/escala do banner). */
  progress: number;
}

export function goalCutsceneState(cutscene: GoalCutscene | null | undefined, now: number): GoalCutsceneState {
  if (!cutscene || cutscene.skipped) return { active: false, progress: 1 };
  const elapsed = now - cutscene.startedAt;
  if (elapsed >= cutscene.durationMs) return { active: false, progress: 1 };
  return { active: true, progress: clamp(elapsed / cutscene.durationMs, 0, 1) };
}

// ---------------------------------------------------------------------------
// IA x IA rápida pra balancear (harness determinístico)
// ---------------------------------------------------------------------------

/** PRNG determinístico (mulberry32) — mesma semente, mesmo jogo. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface AiVsAiInput {
  seed: number;
  homeStrength: number;
  awayStrength: number;
  minutes?: number;
}

export interface AiVsAiResult {
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homePossession: number;
}

/**
 * Partida IA x IA em microssegundos, sem UI: serve pra balancear força x
 * resultado em lote (harness/teste) antes de mexer no motor ao vivo.
 * Parâmetros em MATCH_VISUAL_CONFIG.aiVsAi.
 */
export function simulateAiVsAi(input: AiVsAiInput): AiVsAiResult {
  const cfg = MATCH_VISUAL_CONFIG.aiVsAi;
  const minutes = input.minutes ?? 90;
  const random = seededRandom(input.seed);
  const diff = input.homeStrength - input.awayStrength;
  const homeChance = Math.max(0.004, cfg.baseChancePerMinute + diff * cfg.strengthSwing + cfg.homeAdvantage * 0.01);
  const awayChance = Math.max(0.004, cfg.baseChancePerMinute - diff * cfg.strengthSwing);
  let homeGoals = 0;
  let awayGoals = 0;
  let homeShots = 0;
  let awayShots = 0;
  let homePossessionMinutes = 0;
  const homePossessionShare = clamp(0.5 + diff * 0.008, 0.3, 0.7);
  for (let minute = 0; minute < minutes; minute += 1) {
    if (random() < homePossessionShare) homePossessionMinutes += 1;
    if (random() < homeChance * 3.4) {
      homeShots += 1;
      if (random() < homeChance / (homeChance * 3.4)) homeGoals += 1;
    }
    if (random() < awayChance * 3.4) {
      awayShots += 1;
      if (random() < awayChance / (awayChance * 3.4)) awayGoals += 1;
    }
  }
  return {
    homeGoals,
    awayGoals,
    homeShots,
    awayShots,
    homePossession: Math.round((homePossessionMinutes / minutes) * 100),
  };
}
