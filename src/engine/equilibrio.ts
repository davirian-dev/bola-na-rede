// Modo Equilíbrio da Bola — altinha/stall de equilíbrio (mecânica adaptada
// de jogos de equilíbrio: sweet spot, microajuste, pose risco×recompensa,
// terreno muda o controle, equipamento desbloqueável jogando).
// Lógica pura/testável; o componente só alimenta input e desenha.

export interface EquilibrioGear {
  id: string; name: string; icon: string; unlockShells: number;
  /** Meia-largura da zona verde (sweet spot) em ângulo normalizado. */
  zone: number;
  /** Amortecimento: equipamento melhor responde mais suave (handling). */
  damping: number;
  description: string;
}
export const EQUILIBRIO_GEAR: EquilibrioGear[] = [
  { id: 'bola-murcha', name: 'Bola murcha da pelada', icon: '⚽', unlockShells: 0, zone: 0.16, damping: 0.9, description: 'Pesada e teimosa: zona pequena, exige microajuste.' },
  { id: 'bola-campo', name: 'Bola de campo', icon: '🏟️', unlockShells: 4, zone: 0.2, damping: 1, description: 'Resposta honesta, zona maior.' },
  { id: 'bola-futsal', name: 'Bola de futsal', icon: '👟', unlockShells: 10, zone: 0.24, damping: 1.12, description: 'Gruda no pé: controle fino.' },
  { id: 'bola-freestyle', name: 'Bola de freestyle', icon: '🔥', unlockShells: 18, zone: 0.28, damping: 1.25, description: 'Feita pra stall: zona generosa e toque macio.' },
];
export function gearForShells(shells: number): EquilibrioGear {
  return [...EQUILIBRIO_GEAR].reverse().find((g) => shells >= g.unlockShells) ?? EQUILIBRIO_GEAR[0];
}

export interface EquilibrioState {
  /** Ângulo normalizado: -1 caiu p/ esquerda, 0 sweet spot, 1 caiu p/ direita. */
  angle: number;
  vel: number;
  distanceM: number;
  touches: number;
  chain: number;
  bestChain: number;
  score: number;
  poseUntil: number;
  poses: number;
  fallen: boolean;
  elapsed: number;
}
export function newEquilibrio(): EquilibrioState {
  return { angle: 0.08, vel: 0, distanceM: 0, touches: 0, chain: 0, bestChain: 0, score: 0, poseUntil: 0, poses: 0, fallen: false, elapsed: 0 };
}

/** Perturbação do terreno/vento: determinística por tempo+seed, cresce com distância. */
export function equilibrioDisturbance(elapsed: number, distanceM: number, terrainGrip: number, seedNum = 0): number {
  const grow = 1 + Math.min(1.6, distanceM / 220);
  const wave = Math.sin(elapsed * 1.7 + seedNum) * 0.72 + Math.sin(elapsed * 4.3 + seedNum * 2) * 0.34;
  // Piso escorregadio (grip alto = quadra/rua) perturba mais; areia segura.
  return wave * grow * (0.65 + terrainGrip * 0.45);
}

export interface EquilibrioStepInput {
  dt: number;
  /** Inclinação do jogador: -1 esquerda, 0 neutro, 1 direita (microajuste). */
  lean: number;
  terrainGrip: number;
  gear: EquilibrioGear;
  now: number;
  seedNum?: number;
}

/**
 * Um passo de física: pêndulo invertido suave. Input corrige, perturbação
 * empurra, pose estreita a zona mas multiplica pontos. Cair = |angle|>=1.
 */
export function stepEquilibrio(s: EquilibrioState, input: EquilibrioStepInput): EquilibrioState {
  if (s.fallen) return s;
  const dt = Math.max(0, Math.min(0.05, input.dt));
  const posing = input.now < s.poseUntil;
  const zone = input.gear.zone * (posing ? 0.55 : 1);
  const disturbance = equilibrioDisturbance(s.elapsed, s.distanceM, input.terrainGrip, input.seedNum ?? 0);
  // Gravidade do pêndulo: quanto mais inclinado, mais acelera pra cair.
  const gravity = s.angle * 2.05;
  const control = input.lean * 2.6 * input.gear.damping;
  const vel = (s.vel + (gravity + disturbance - control) * dt) * Math.pow(0.32, dt); // amortecimento
  const angle = s.angle + vel * dt * 2.2;
  const elapsed = s.elapsed + dt;
  const speedM = 2.1 + Math.min(2.4, s.distanceM / 160); // corrida infinita acelera devagar
  const distanceM = s.distanceM + speedM * dt;
  const inZone = Math.abs(angle) <= zone;
  const centerBonus = inZone ? 1 - Math.abs(angle) / zone : 0;
  const chain = inZone ? s.chain + dt * 2 : Math.max(0, s.chain - dt * 6);
  const touches = s.touches + (inZone ? dt * 1.6 : dt * 0.4);
  const score = s.score + dt * (inZone ? 90 * (1 + centerBonus) * (posing ? 2.4 : 1) * (1 + Math.min(2, chain / 8)) : 12);
  return {
    ...s, angle, vel, elapsed, distanceM, chain,
    bestChain: Math.max(s.bestChain, Math.floor(chain)),
    touches, score: Math.round(score),
    fallen: Math.abs(angle) >= 1,
  };
}

/** Pose/truque arriscado: 2,5s de zona estreita e pontos x2,4. Cooldown implícito. */
export function startPose(s: EquilibrioState, now: number): EquilibrioState {
  if (s.fallen || now < s.poseUntil) return s;
  return { ...s, poseUntil: now + 2500, poses: s.poses + 1, score: s.score + 60 };
}

export function equilibrioZone(gear: EquilibrioGear, posing: boolean): number {
  return gear.zone * (posing ? 0.55 : 1);
}
export function equilibrioVerdict(distanceM: number): string {
  if (distanceM >= 300) return 'Lenda do equilíbrio! 🏆';
  if (distanceM >= 180) return 'Craque do stall! 🔥';
  if (distanceM >= 90) return 'Boa corrida de equilíbrio!';
  if (distanceM >= 40) return 'Pegando o ponto certo…';
  return 'A bola caiu cedo — microajuste curto, sem segurar.';
}
