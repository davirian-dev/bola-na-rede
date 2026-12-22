// ==============================================================================
// BOLA NA REDE — FREESTYLE / FUTEBOL ARTE (engine puro, determinístico)
// "Circuito da Praia": pista de cones/bonecos em cenário próprio inspirado
// na praia/rua de Salvador (Itapuã), conduzir driblando até o gol.
// Mecânica adaptada de jogos de freestyle mobile (joystick + skill, cadeia
// de truques, livro de truques) sem copiar arte, texto, nomes ou código.
// ==============================================================================

import { seededRng } from './momentPhysics';
import {
  ALTINHA_FORCED_FACTOR,
  ALTINHA_LATERAL_BONUS,
  ALTINHA_POSTURE_BROKEN_RESET,
  ALTINHA_POSTURE_FORCED_COST,
  ALTINHA_POSTURE_MISS_COST,
  ALTINHA_POSTURE_RECOVER_GOOD,
  ALTINHA_POSTURE_RECOVER_PERFECT,
  ALTINHA_POSTURE_SEARCH_COST,
  ALTINHA_POSTURE_START,
  ALTINHA_POSTURE_UNREACHED_COST,
  evaluateLateral,
  type AltinhaLateralGrade,
} from './altinhaTiming';

export type FreestyleMode = 'circuito' | 'embaixadinha' | 'batalha' | 'x1' | 'x2' | 'rua' | 'torneio' | 'altinha' | 'panna' | 'equilibrio';
export type SkillDirection = 'left' | 'right' | 'up' | 'down';

export interface FreestyleTrick {
  id: string;
  name: string;
  gesture: string;
  /** Ícones do gesto no livro de dribles (direções em sequência). */
  gestureIcons: string;
  direction: SkillDirection;
  points: number;
  tier: 1 | 2 | 3 | 4;
  /** Estrelas de dificuldade no livro: 1 básico → 5 lendário. */
  stars: 1 | 2 | 3 | 4 | 5;
  unlockShells: number;
  description: string;
}

export type DribbleLevel = 'basico' | 'intermediario' | 'avancado' | 'lendario';
export const DRIBBLE_LEVELS: { id: DribbleLevel; label: string; stars: number[] }[] = [
  { id: 'basico', label: 'Básicos', stars: [1] },
  { id: 'intermediario', label: 'Intermediários', stars: [2, 3] },
  { id: 'avancado', label: 'Avançados', stars: [4] },
  { id: 'lendario', label: 'Lendários', stars: [5] },
];

/** Caderno da Pelada: truques genéricos do futebol, desbloqueáveis por conchas. */
export const FREESTYLE_TRICKS: FreestyleTrick[] = [
  { id: 'pedalada', name: 'Pedalada', gesture: 'Deslize p/ esquerda', direction: 'left', points: 100, tier: 1, unlockShells: 0, stars: 1, gestureIcons: '◐', description: 'Gira o pé sobre a bola e sai pelo outro lado.' },
  { id: 'corte-seco', name: 'Corte seco', gesture: 'Deslize p/ direita', direction: 'right', points: 100, tier: 1, unlockShells: 0, stars: 1, gestureIcons: '→', description: 'Corta a bola com a parte interna e muda de direção.' },
  { id: 'embaixadinha', name: 'Embaixadinha', gesture: 'Deslize p/ cima', direction: 'up', points: 80, tier: 1, unlockShells: 0, stars: 1, gestureIcons: '↑', description: 'Mantém a bola no ar no ritmo.' },
  { id: 'joelho-peito', name: 'Joelho e peito', gesture: 'Deslize p/ baixo', direction: 'down', points: 120, tier: 1, unlockShells: 1, stars: 2, gestureIcons: '↓↑', description: 'Domina no joelho, ajeita no peito.' },
  { id: 'elastico', name: 'Elástico', gesture: 'Esquerda rápido', direction: 'left', points: 220, tier: 2, unlockShells: 3, stars: 3, gestureIcons: '←→', description: 'Joga pra fora e puxa de volta num toque só.' },
  { id: 'roleta', name: 'Roleta', gesture: 'Direita rápido', direction: 'right', points: 240, tier: 2, unlockShells: 5, stars: 3, gestureIcons: '↻', description: 'Gira o corpo sobre a bola e sai jogando.' },
  { id: 'chapeu', name: 'Chapéu', gesture: 'Cima rápido', direction: 'up', points: 280, tier: 3, unlockShells: 8, stars: 4, gestureIcons: '↑↗', description: 'Levanta a bola por cima do marcador.' },
  { id: 'lambreta', name: 'Lambreta', gesture: 'Baixo rápido', direction: 'down', points: 320, tier: 3, unlockShells: 12, stars: 4, gestureIcons: '↓↑↗', description: 'Prende a bola no calcanhar e joga por cima.' },
  { id: 'volta-ao-mundo', name: 'Volta ao mundo', gesture: 'Cima + lado', direction: 'up', points: 420, tier: 4, unlockShells: 18, stars: 5, gestureIcons: '↑↻', description: 'Embaixadinha com a perna girando ao redor da bola.' },
  { id: 'caneta', name: 'Caneta de costas', gesture: 'Baixo + lado', direction: 'down', points: 450, tier: 4, unlockShells: 24, stars: 5, gestureIcons: '↓→', description: 'Passa a bola entre as pernas do marcador.' },
  { id: 'pedalada-dupla', name: 'Pedalada dupla', gesture: 'Esquerda, esquerda rápido', direction: 'left', points: 160, tier: 2, stars: 2, gestureIcons: '◐◐', unlockShells: 2, description: 'Duas pedaladas seguidas pra embaralhar o marcador.' },
  { id: 'pedalada-fake', name: 'Pedalada fake', gesture: 'Esquerda e sai direita', direction: 'right', points: 180, tier: 2, stars: 2, gestureIcons: '◐→', unlockShells: 3, description: 'Finge a pedalada e sai pelo lado contrário.' },
  { id: 'corte-v', name: 'Corte em V', gesture: 'Direita e volta', direction: 'right', points: 200, tier: 2, stars: 3, gestureIcons: '→↙', unlockShells: 4, description: 'Arrasta pra um lado e corta de volta desenhando um V.' },
  { id: 'arrasto-corte', name: 'Arrasto e corte', gesture: 'Baixo, direita rápido', direction: 'down', points: 210, tier: 2, stars: 3, gestureIcons: '↓→', unlockShells: 5, description: 'Arrasta a bola pra trás e corta pro lado livre.' },
  { id: 'chute-fake-arrasto', name: 'Chute fake com arrasto', gesture: 'Cima, baixo rápido', direction: 'up', points: 260, tier: 3, stars: 4, gestureIcons: '↑↓→', unlockShells: 9, description: 'Arma o chute, o marcador voa, você arrasta e sai jogando.' },
  { id: 'arco-iris', name: 'Arco-íris', gesture: 'Baixo, cima rápido', direction: 'down', points: 380, tier: 4, stars: 5, gestureIcons: '↓↑🌈', unlockShells: 16, description: 'Prende entre os pés e joga por cima da cabeça em arco.' },
  { id: 'soleira', name: 'Soleira', gesture: 'Esquerda devagar', direction: 'left', points: 90, tier: 1, stars: 1, gestureIcons: '◐·', unlockShells: 0, description: 'Rola a sola sobre a bola e sai andando.' },
  { id: 'toque-calcanhar', name: 'Toque de calcanhar', gesture: 'Baixo devagar', direction: 'down', points: 110, tier: 1, stars: 1, gestureIcons: '↓·', unlockShells: 1, description: 'Toca de calcanhar pro parceiro sem olhar.' },
  { id: 'cabeca-altinha', name: 'Cabeçada de altinha', gesture: 'Cima devagar', direction: 'up', points: 120, tier: 1, stars: 2, gestureIcons: '↑·', unlockShells: 1, description: 'Cabeceia macio mantendo a roda viva.' },
  { id: 'peito-domina', name: 'Peito que domina', gesture: 'Direita devagar', direction: 'right', points: 130, tier: 1, stars: 2, gestureIcons: '→↓', unlockShells: 2, description: 'Mata no peito e já sai jogando.' },
  { id: 'giro-corpo', name: 'Giro de corpo', gesture: 'Esquerda, direita', direction: 'left', points: 190, tier: 2, stars: 2, gestureIcons: '↺', unlockShells: 3, description: 'Gira sem tocar e deixa o marcador no vazio.' },
  { id: 'caneta-simples', name: 'Caneta simples', gesture: 'Baixo rápido curto', direction: 'down', points: 240, tier: 2, stars: 3, gestureIcons: '↓→', unlockShells: 5, description: 'Empurra entre as pernas e busca do outro lado.' },
  { id: 'elastico-invertido', name: 'Elástico invertido', gesture: 'Direita rápido', direction: 'right', points: 260, tier: 2, stars: 3, gestureIcons: '→←', unlockShells: 6, description: 'Puxa pra dentro e joga pra fora num toque.' },
  { id: 'roleta-dupla', name: 'Roleta dupla', gesture: 'Direita, direita rápido', direction: 'right', points: 300, tier: 3, stars: 4, gestureIcons: '↻↻', unlockShells: 9, description: 'Duas roletas seguidas sem perder o ritmo.' },
  { id: 'chapeu-costas', name: 'Chapéu de costas', gesture: 'Cima, baixo rápido', direction: 'up', points: 320, tier: 3, stars: 4, gestureIcons: '↑↙', unlockShells: 10, description: 'Levanta de costas por cima do marcador.' },
  { id: 'lambreta-dupla', name: 'Lambreta dupla', gesture: 'Baixo, baixo rápido', direction: 'down', points: 360, tier: 3, stars: 4, gestureIcons: '↓↑↓↑', unlockShells: 13, description: 'Duas lambretas seguidas na cara do gol.' },
  { id: 'volta-mundo-dupla', name: 'Volta ao mundo dupla', gesture: 'Cima rápido duas vezes', direction: 'up', points: 480, tier: 4, stars: 5, gestureIcons: '↑↻↻', unlockShells: 20, description: 'Perna gira duas vezes ao redor da bola no ar.' },
  { id: 'sentada-bola', name: 'Sentada na bola', gesture: 'Baixo devagar longo', direction: 'down', points: 200, tier: 2, stars: 3, gestureIcons: '↓●', unlockShells: 7, description: 'Senta na bola provocando a resenha.' },
  { id: 'embaixada-ombro', name: 'Embaixada de ombro', gesture: 'Esquerda devagar', direction: 'left', points: 170, tier: 2, stars: 2, gestureIcons: '◐↑', unlockShells: 4, description: 'Equilibra no ombro e devolve pro pé.' },
  { id: 'toque-nuca', name: 'Toque de nuca', gesture: 'Cima devagar', direction: 'up', points: 230, tier: 2, stars: 3, gestureIcons: '↑●', unlockShells: 6, description: 'Amortece na nuca e gira saindo.' },
  { id: 'corte-trivela', name: 'Corte de trivela', gesture: 'Direita rápido', direction: 'right', points: 270, tier: 3, stars: 4, gestureIcons: '→↗', unlockShells: 9, description: 'Corta com o lado de fora do pé com efeito.' },
  { id: 'pedalada-tripla', name: 'Pedalada tripla', gesture: 'Esquerda três vezes', direction: 'left', points: 290, tier: 3, stars: 4, gestureIcons: '◐◐◐', unlockShells: 11, description: 'Três pedaladas embaralhando geral.' },
  { id: 'arco-iris-duplo', name: 'Arco-íris duplo', gesture: 'Baixo, cima duas vezes', direction: 'down', points: 520, tier: 4, stars: 5, gestureIcons: '↓↑🌈🌈', unlockShells: 26, description: 'Dois arcos seguidos por cima da cabeça.' },
  { id: 'caneta-lambreta', name: 'Caneta + lambreta', gesture: 'Baixo rápido, cima', direction: 'down', points: 560, tier: 4, stars: 5, gestureIcons: '↓→↑', unlockShells: 28, description: 'Caneta e já emenda a lambreta. A rua para.' },
  { id: 'giro-360-bola', name: 'Giro 360 com bola', gesture: 'Esquerda rápido longo', direction: 'left', points: 340, tier: 3, stars: 4, gestureIcons: '↺360', unlockShells: 12, description: 'Gira o corpo inteiro com a bola colada.' },
  { id: 'toque-sola-ar', name: 'Sola no ar', gesture: 'Cima rápido', direction: 'up', points: 310, tier: 3, stars: 4, gestureIcons: '↑◐', unlockShells: 10, description: 'Sola por cima da bola ainda no ar.' },
  { id: 'drible-corpo-seco', name: 'Drible de corpo seco', gesture: 'Direita devagar', direction: 'right', points: 150, tier: 1, stars: 2, gestureIcons: '→·', unlockShells: 2, description: 'Só o corpo: marcador vai, bola fica.' },
  { id: 'puxada-calcanhar', name: 'Puxada de calcanhar', gesture: 'Baixo devagar', direction: 'down', points: 180, tier: 2, stars: 2, gestureIcons: '↓↙', unlockShells: 4, description: 'Puxa de calcanhar e muda o rumo.' },
  { id: 'embaixada-peito-pe', name: 'Peito-pé de altinha', gesture: 'Esquerda, cima', direction: 'left', points: 210, tier: 2, stars: 3, gestureIcons: '◐↑●', unlockShells: 6, description: 'Peito, coxa e pé sem deixar cair.' },
  { id: 'finalizacao-bicicleta', name: 'Bicicleta de rua', gesture: 'Cima rápido longo', direction: 'up', points: 600, tier: 4, stars: 5, gestureIcons: '↑🤸', unlockShells: 30, description: 'Bicicleta completa pra fechar a apresentação.' },

];

export function unlockedTricks(shells: number): FreestyleTrick[] {
  return FREESTYLE_TRICKS.filter((t) => shells >= t.unlockShells);
}

export function trickForDirection(direction: SkillDirection, shells: number, fast: boolean, rotation = 0): FreestyleTrick {
  const pool = unlockedTricks(shells).filter((t) => t.direction === direction);
  if (!pool.length) return FREESTYLE_TRICKS[0];
  // Rotação pelo repertório desbloqueado: gesto rápido gira pela metade
  // avançada, devagar pela metade básica. Antes só os 2 extremos apareciam
  // (2-4 truques de 40 numa sessão) e o livro inteiro era enfeite.
  const sorted = [...pool].sort((a, b) => a.points - b.points);
  const half = Math.max(1, Math.ceil(sorted.length / 2));
  const rot = Math.abs(Math.floor(rotation)) % half;
  return fast ? sorted[sorted.length - 1 - rot] : sorted[rot];
}

export interface TrackObstacle {
  id: number;
  kind: 'cone' | 'boneco' | 'portao';
  /** Posição na pista: x -1..1 (largura), z 0..1 (comprimento). */
  x: number;
  z: number;
}

/** Pista determinística por seed: slalom de cones, bonecos e portões. */
export function generateTrack(seed: string, level = 1): TrackObstacle[] {
  const rng = seededRng(`freestyle-track-${seed}-${level}`);
  const obstacles: TrackObstacle[] = [];
  let id = 0;
  const rows = 7 + Math.min(5, level);
  for (let row = 0; row < rows; row++) {
    const z = 0.12 + (row / rows) * 0.72;
    const kind: TrackObstacle['kind'] = row % 3 === 2 ? 'boneco' : row % 3 === 1 ? 'portao' : 'cone';
    const count = kind === 'portao' ? 2 : 1 + (rng() > 0.55 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      obstacles.push({ id: id++, kind, x: Math.max(-0.85, Math.min(0.85, (rng() * 2 - 1) * 0.8)), z: z + rng() * 0.03 });
    }
  }
  return obstacles.sort((a, b) => a.z - b.z);
}

/** Sequência da Resenha: multiplicador sobe com truque variado, cai repetindo. */
export function chainMultiplier(chain: number): number {
  return Math.min(3, 1 + Math.max(0, chain) * 0.25);
}

export interface TrickJudgement {
  points: number;
  chain: number;
  multiplier: number;
  repeated: boolean;
  label: string;
}

export function judgeTrick(params: {
  trick: FreestyleTrick;
  lastTrickId: string | null;
  chain: number;
  nearDefender: boolean;
  dribbling: number;
  /** Quantas vezes esse truque já saiu na sessão (repetição rende menos). */
  usedCount?: number;
}): TrickJudgement {
  const repeated = params.lastTrickId === params.trick.id;
  const chain = repeated ? Math.max(0, params.chain - 2) : params.chain + 1;
  const multiplier = chainMultiplier(chain);
  const skillBonus = 1 + Math.max(0, Math.min(50, params.dribbling - 50)) / 200;
  const nearBonus = params.nearDefender ? 1.5 : 1;
  const sessionRepeat = 1 / (1 + Math.max(0, params.usedCount ?? 0) * 0.3);
  const points = Math.round(params.trick.points * multiplier * skillBonus * nearBonus * (repeated ? 0.4 : 1) * sessionRepeat);
  return {
    points,
    chain,
    multiplier,
    repeated,
    label: repeated
      ? `${params.trick.name} repetido — a sequência esfriou`
      : params.nearDefender
        ? `${params.trick.name} na cara do marcador!`
        : `${params.trick.name}!`,
  };
}

/** Conchas (1-3) pelo desempenho — desbloqueiam truques, sem moeda paga. */
export function shellsForScore(score: number, finished: boolean): number {
  // Calibrado pela simulação: sessão comum faz 8-12 mil; 3 conchas é prêmio
  // de sessão boa/variada, não automático (antes 4.500 = sempre 3).
  // Concha é prêmio de desempenho: parado/perdendo sem pontuar = 0.
  if (score >= 14000) return 3;
  if (score >= 8000) return 2;
  if (finished && score >= 2500) return 1;
  if (!finished && score >= 6000) return 1;
  return 0;
}

/** CPU da batalha 1x1: alvo determinístico por seed e nível. */
export function cpuLevelForShells(shells: number): number {
  return 1 + Math.min(4, Math.floor(Math.max(0, shells) / 8));
}

export function cpuBattleScore(seed: string, level = 1): number {
  // P0 21/12 (playtest S23+): nível 5 pedia 14,5–17,5 mil — acima de uma
  // sessão excelente (12–14 mil), ou seja, impossível. Recalibrado p/
  // nível 1 ≈ 5,4–7,0 mil e nível 5 ≈ 10,2–11,8 mil: sessão excelente
  // vence o topo, sessão comum não.
  const rng = seededRng(`freestyle-cpu-${seed}-${level}`);
  const lvl = Math.max(1, Math.min(5, level));
  return Math.round(4200 + lvl * 1200 + rng() * 1600);
}

export interface FreestyleResult {
  sessionId: string;
  mode: FreestyleMode;
  score: number;
  bestChain: number;
  tricks: number;
  shells: number;
  finished: boolean;
  wonBattle?: boolean;
  /** Vitória no modo (X1/X2/Panna/Rua/batalha) p/ vitrine de troféus. */
  won?: boolean;
  rewardEligible: boolean;
}

export const FREESTYLE_REWARD_SCORE = 6000;
export const FREESTYLE_REWARD_CHAIN = 6;

export function finishFreestyle(params: {
  sessionId: string;
  mode: FreestyleMode;
  score: number;
  bestChain: number;
  tricks: number;
  finished: boolean;
  cpuScore?: number;
  won?: boolean;
}): FreestyleResult {
  // Evento vencido (batalha/torneio/X1...) paga +1 concha sobre a sessão:
  // a curva até os truques de 24-30 conchas não depende só de grind de score.
  const eventBonus = (params.won === true || (params.mode === 'batalha' && params.cpuScore !== undefined && params.score > params.cpuScore)) ? 1 : 0;
  const shells = Math.min(4, shellsForScore(params.score, params.finished) + eventBonus);
  return {
    ...params,
    shells,
    wonBattle: params.mode === 'batalha' ? params.score > (params.cpuScore ?? Infinity) : undefined,
    rewardEligible: params.score >= FREESTYLE_REWARD_SCORE || params.bestChain >= FREESTYLE_REWARD_CHAIN || ((params.mode === 'x1' || params.mode === 'x2' || params.mode === 'rua' || params.mode === 'torneio' || params.mode === 'altinha' || params.mode === 'panna' || params.mode === 'equilibrio') && params.finished),
  };
}

/** Ranking de estilo local (honesto: CPU nomeada, não PvP online). */
export function styleRanking(playerScore: number, seed: string): { name: string; score: number; you?: boolean }[] {
  const rng = seededRng(`freestyle-ranking-${seed}`);
  const rivals = ['Rei da Areia (CPU)', 'Moleque do Calçadão (CPU)', 'Rainha da Lambreta (CPU)', 'Capitão da Pelada (CPU)']
    .map((name) => ({ name, score: Math.round(3500 + rng() * 8000) }));
  return [...rivals, { name: 'Você', score: playerScore, you: true }].sort((a, b) => b.score - a.score);
}

// ==============================================================================
// COMEMORAÇÕES DE GOL — gestos genéricos famosos do futebol, sem nome nem
// imagem de jogador. Desbloqueiam com conchas; a escolhida toca no gol do
// freestyle/carreira com animação procedural do jogador desenhado em código.
// ==============================================================================
export type CelebrationAnim = 'salto-giro' | 'deslize-joelhos' | 'mao-orelha' | 'danca-ombros' | 'coracao' | 'arco-flecha' | 'robo' | 'aviao' | 'mortal' | 'meditar';
export interface Celebration {
  id: string; name: string; icon: string; anim: CelebrationAnim;
  stars: 1 | 2 | 3 | 4 | 5; unlockShells: number; description: string;
}
export const CELEBRATIONS: Celebration[] = [
  { id: 'braco-pro-alto', name: 'Braço pro alto', icon: '🙌', anim: 'salto-giro', stars: 1, unlockShells: 0, description: 'Salta girando de braços abertos pra torcida.' },
  { id: 'mao-na-orelha', name: 'Mão na orelha', icon: '👂', anim: 'mao-orelha', stars: 1, unlockShells: 1, description: 'Mão na orelha pedindo barulho da arquibancada.' },
  { id: 'coracao', name: 'Coração pra torcida', icon: '🫶', anim: 'coracao', stars: 2, unlockShells: 2, description: 'Forma um coração com as mãos.' },
  { id: 'aviao', name: 'Aviãozinho', icon: '✈️', anim: 'aviao', stars: 2, unlockShells: 4, description: 'Corre de braços abertos igual avião decolando.' },
  { id: 'danca-ombros', name: 'Dança dos ombros', icon: '🕺', anim: 'danca-ombros', stars: 3, unlockShells: 6, description: 'Rebola os ombros no ritmo da resenha.' },
  { id: 'arco-flecha', name: 'Arco e flecha', icon: '🏹', anim: 'arco-flecha', stars: 3, unlockShells: 8, description: 'Mira e solta a flecha imaginária.' },
  { id: 'robo', name: 'Robô', icon: '🤖', anim: 'robo', stars: 3, unlockShells: 10, description: 'Movimentos travados de robô dançando.' },
  { id: 'deslize-joelhos', name: 'Deslize de joelhos', icon: '🧎', anim: 'deslize-joelhos', stars: 4, unlockShells: 13, description: 'Desliza de joelhos na grama de braços abertos.' },
  { id: 'meditar', name: 'Sentar e meditar', icon: '🧘', anim: 'meditar', stars: 4, unlockShells: 17, description: 'Senta de pernas cruzadas em paz no meio da festa.' },
  { id: 'passinho', name: 'Passinho da quebrada', icon: '🩴', anim: 'danca-ombros', stars: 3, unlockShells: 7, description: 'Passinho rápido de chinelo imaginário, ombro solto.' },
  { id: 'samba-no-pe', name: 'Samba no pé', icon: '🥁', anim: 'danca-ombros', stars: 4, unlockShells: 14, description: 'Sambinha curto girando pra torcida.' },
  { id: 'frevo', name: 'Frevo com guarda-chuva', icon: '☂️', anim: 'salto-giro', stars: 4, unlockShells: 19, description: 'Pula girando com guarda-chuva colorido imaginário.' },
  { id: 'mortal', name: 'Mortal pra trás', icon: '🤸', anim: 'mortal', stars: 5, unlockShells: 22, description: 'Cambalhota aérea completa e cai de pé.' },
];
export const DEFAULT_CELEBRATION_ID = CELEBRATIONS[0].id;
export function unlockedCelebrations(shells: number): Celebration[] {
  return CELEBRATIONS.filter((c) => shells >= c.unlockShells);
}
export function celebrationById(id: string | undefined, shells = Infinity): Celebration {
  const found = CELEBRATIONS.find((c) => c.id === id);
  return found && shells >= found.unlockShells ? found : CELEBRATIONS[0];
}
/** Livro de dribles agrupado por nível, ordenado por estrelas/pontos. */
export function dribbleBook(): { level: DribbleLevel; label: string; tricks: FreestyleTrick[] }[] {
  return DRIBBLE_LEVELS.map((l) => ({
    level: l.id, label: l.label,
    tricks: FREESTYLE_TRICKS.filter((t) => l.stars.includes(t.stars)).sort((a, b) => a.stars - b.stars || a.points - b.points),
  }));
}
export interface CelebrationPose { jump: number; spin: number; armL: number; armR: number; lean: number; kneel: number; sit: number; sway: number; }
/** Pose procedural determinística t=0..1 p/ desenhar a comemoração em canvas. */
export function celebrationPose(anim: CelebrationAnim, t: number): CelebrationPose {
  const p: CelebrationPose = { jump: 0, spin: 0, armL: 0.4, armR: 0.4, lean: 0, kneel: 0, sit: 0, sway: 0 };
  const s = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
  switch (anim) {
    case 'salto-giro': p.jump = s * 46; p.spin = t * Math.PI * 2; p.armL = p.armR = 2.6; break;
    case 'deslize-joelhos': p.kneel = s; p.lean = -0.45 * s; p.armL = p.armR = 2.4; p.sway = s * 30; break;
    case 'mao-orelha': p.armR = 2.9; p.armL = 0.2; p.lean = 0.18 * s; p.jump = Math.abs(Math.sin(t * Math.PI * 4)) * 8; break;
    case 'danca-ombros': p.sway = Math.sin(t * Math.PI * 8) * 7; p.lean = Math.sin(t * Math.PI * 8) * 0.22; p.armL = 1.4; p.armR = 1.4; break;
    case 'coracao': p.armL = p.armR = 2.2; p.jump = Math.abs(Math.sin(t * Math.PI * 3)) * 12; break;
    case 'arco-flecha': p.armL = 1.57; p.armR = 0.6 + s * 0.8; p.lean = -0.15 * s; break;
    case 'robo': p.armL = Math.floor(t * 8) % 2 ? 1.57 : 0.4; p.armR = Math.floor(t * 8) % 2 ? 0.4 : 1.57; p.lean = Math.floor(t * 8) % 2 ? 0.12 : -0.12; break;
    case 'aviao': p.armL = p.armR = 1.57; p.lean = Math.sin(t * Math.PI * 4) * 0.3; p.sway = Math.sin(t * Math.PI * 2) * 26; break;
    case 'mortal': p.jump = s * 74; p.spin = t * Math.PI * 2; p.armL = p.armR = 2.8; break;
    case 'meditar': p.sit = s; p.armL = p.armR = 0.9; p.lean = 0.05 * s; break;
  }
  return p;
}
export function celebrationShareText(playerName: string, celebration: Celebration, score?: number): string {
  const pts = score ? ` Fiz ${score} pts no Circuito da Praia!` : '';
  return `⚽ GOOOL! ${playerName} comemorou com "${celebration.name}" ${celebration.icon} no Bola na Rede.${pts} Joga grátis: bolanarede.davirian.live/jogar`;
}

// ==============================================================================
// CARA DE BRASIL — cenários próprios (praia, terra, quadra, grama, rua),
// verde-amarelo genérico sem escudo oficial, narração original de pelada.
// ==============================================================================
export type ScenarioId = 'praia-itapua' | 'campo-terra' | 'quadra-favela' | 'campo-grama' | 'rua';
export interface Scenario {
  id: ScenarioId; name: string; icon: string;
  /** Física do piso: velocidade da condução e quique da bola. */
  speed: number; bounce: number; grip: number;
  sky: string; ground: string; line: string; description: string;
}
export const SCENARIOS: Scenario[] = [
  { id: 'praia-itapua', name: 'Praia de Itapuã', icon: '🏖️', speed: 0.85, bounce: 0.45, grip: 0.8, sky: '#7dd3fc', ground: '#fde68a', line: '#ffffff', description: 'Areia fofa, farol ao fundo, bola pesada no pé.' },
  { id: 'campo-terra', name: 'Campo de terra', icon: '🟤', speed: 0.95, bounce: 0.65, grip: 0.9, sky: '#bae6fd', ground: '#b45309', line: '#fef3c7', description: 'Terrão raiz: poeira, quique irregular e raça.' },
  { id: 'quadra-favela', name: 'Quadra da comunidade', icon: '🏀', speed: 1.15, bounce: 1.05, grip: 1.1, sky: '#fda4af', ground: '#64748b', line: '#fde047', description: 'Cimento rápido, grade, caixa de som e resenha.' },
  { id: 'campo-grama', name: 'Campo de grama', icon: '🌱', speed: 1.0, bounce: 0.85, grip: 1.0, sky: '#93c5fd', ground: '#16a34a', line: '#ffffff', description: 'Gramado verdinho, bola rolando lisa.' },
  { id: 'rua', name: 'Rua da pelada', icon: '🛣️', speed: 1.1, bounce: 1.15, grip: 0.95, sky: '#fdba74', ground: '#475569', line: '#f8fafc', description: 'Asfalto, chinelo de trave e gol entre duas pedras.' },
];
export function scenarioById(id: string | undefined): Scenario {
  return SCENARIOS.find((c) => c.id === id) ?? SCENARIOS[0];
}
/** Narração original de pelada (gírias genéricas, sem bordão protegido). */
export const NARRATION_LINES: Record<'trick' | 'goal' | 'miss' | 'start', string[]> = {
  trick: ['Olha o que ele fez, meu povo!', 'Quebrou a cintura do marcador!', 'Isso é futebol arte, rapaz!', 'A torcida foi à loucura!', 'Saiu jogando igual gente grande!'],
  goal: ['É GOOOL! A rede balançou, Brasil!', 'Guardou! Pode comemorar com a galera!', 'Na gaveta! Que categoria!', 'É dele! A pelada inteira levantou!'],
  miss: ['Passou raspando, quase!', 'O goleiro voou e tirou!', 'A bola tirou tinta da trave!', 'Não foi dessa vez, mas a jogada foi linda!'],
  start: ['Apita o árbitro da resenha, bola rolando!', 'Começou a pelada, segura que lá vem arte!', 'Valendo concha e moral na comunidade!'],
};
export function narrationLine(kind: keyof typeof NARRATION_LINES, seed: string, n = 0): string {
  const lines = NARRATION_LINES[kind];
  const rng = seededRng(`narracao-${kind}-${seed}-${n}`);
  return lines[Math.floor(rng() * lines.length)];
}
/** Diversidade brasileira genérica: tons de pele e cabelos p/ jogadores desenhados. */
export const PLAYER_LOOKS = [
  { skin: '#8d5524', hair: '#111827', hairStyle: 'curto' },
  { skin: '#c68642', hair: '#111827', hairStyle: 'moicano' },
  { skin: '#e0ac69', hair: '#3b2314', hairStyle: 'cacheado' },
  { skin: '#f1c27d', hair: '#78350f', hairStyle: 'coque' },
  { skin: '#5c3836', hair: '#000000', hairStyle: 'tranca' },
  { skin: '#ffdbac', hair: '#92400e', hairStyle: 'longo' },
] as const;
export function playerLook(seed: string, index = 0) {
  const rng = seededRng(`look-${seed}-${index}`);
  return PLAYER_LOOKS[Math.floor(rng() * PLAYER_LOOKS.length)];
}

// ==============================================================================
// X1 / X2 — duelo jogável contra CPU: drible do livro, caneta/lambreta com
// bônus, primeiro a 3 gols ou fim do tempo. Ranking local honesto (CPU).
// ==============================================================================
export const DUEL_GOALS_TO_WIN = 3;
export interface DuelState { goals: number; cpuGoals: number; bonus: number; finished: boolean; won: boolean; }
export function duelShotChance(params: { dribbling: number; chain: number; lastTrickId: string | null; mode: 'x1' | 'x2' | 'panna' }): number {
  const special = params.lastTrickId === 'caneta' || params.lastTrickId === 'lambreta' || params.lastTrickId === 'arco-iris';
  const base = 0.38 + Math.max(0, Math.min(40, params.dribbling - 50)) / 160 + Math.min(0.22, params.chain * 0.035);
  return Math.max(0.12, Math.min(0.92, base + (special ? 0.16 : 0) + (params.mode === 'x2' ? 0.05 : 0)));
}
export function duelBonusForTrick(trickId: string, nearDefender: boolean): number {
  if (!nearDefender) return 0;
  if (trickId === 'caneta') return 400;
  if (trickId === 'lambreta' || trickId === 'arco-iris') return 300;
  if (trickId === 'chapeu') return 200;
  return 0;
}
export function finishDuel(goals: number, cpuGoals: number): DuelState {
  return { goals, cpuGoals, bonus: goals * 500, finished: true, won: goals > cpuGoals };
}


// ==============================================================================
// MODO RUA / STYLE — futebol de rua 4x4 inspirado em clássicos de street
// soccer (pontos de estilo, barra especial, truque encadeado, vencer o
// marcador, quadra/rua, times pequenos). Mecânica adaptada, sem copiar arte,
// música, nomes, personagens ou textos de nenhum jogo.
// ==============================================================================
export const STYLE_METER_MAX = 100;
export const STYLE_SPECIAL_SECONDS = 8;
export const RUA_MATCH_SECONDS = 90;
export const RUA_TEAM_SIZE = 4;

/** Barra de estilo: enche com drible/passe bonito, variedade paga mais. */
export function styleMeterGain(params: { points: number; repeated: boolean; nearDefender: boolean; kind: 'trick' | 'pass' }): number {
  const base = params.kind === 'pass' ? 9 : params.points / 28;
  return Math.max(1, Math.round(base * (params.repeated ? 0.35 : 1) * (params.nearDefender ? 1.5 : 1)));
}
export function addStyleMeter(current: number, gain: number): { meter: number; ready: boolean } {
  const meter = Math.max(0, Math.min(STYLE_METER_MAX, current + gain));
  return { meter, ready: meter >= STYLE_METER_MAX };
}
/** Sem arte por um tempo, a barra esfria devagar (não zera de uma vez). */
export function decayStyleMeter(current: number, dtSeconds: number, specialActive: boolean): number {
  if (specialActive) return Math.max(0, current - (STYLE_METER_MAX / STYLE_SPECIAL_SECONDS) * dtSeconds);
  return Math.max(0, current - dtSeconds * 1.6);
}
export interface StyleSpecial { active: boolean; secondsLeft: number; pointsMultiplier: number; shotBonus: number; speedBonus: number; }
export function activateStyleSpecial(meter: number): StyleSpecial | null {
  if (meter < STYLE_METER_MAX) return null;
  return { active: true, secondsLeft: STYLE_SPECIAL_SECONDS, pointsMultiplier: 2, shotBonus: 0.24, speedBonus: 1.45 };
}
/** Passe bonito (tabela/de letra/enfiado): estilo sem precisar driblar. */
export const STYLE_PASSES = [
  { id: 'tabela', name: 'Tabela rápida', points: 140 },
  { id: 'de-letra', name: 'Passe de letra', points: 220 },
  { id: 'enfiado', name: 'Enfiada no espaço', points: 200 },
  { id: 'chapeu-passe', name: 'Chapéu pro parceiro', points: 280 },
] as const;
export function stylePassForChain(chain: number) {
  return STYLE_PASSES[Math.min(STYLE_PASSES.length - 1, Math.floor(Math.max(0, chain) / 2))];
}
/** Chance de gol no 4x4: estilo e momento especial pesam, sem garantia. */
export function ruaShotChance(params: { dribbling: number; chain: number; specialActive: boolean; styleScore: number }): number {
  const base = 0.34 + Math.max(0, Math.min(40, params.dribbling - 50)) / 170
    + Math.min(0.18, params.chain * 0.03) + Math.min(0.08, params.styleScore / 60000);
  return Math.max(0.1, Math.min(0.94, base + (params.specialActive ? 0.24 : 0)));
}
/** Placar de estilo final: gol vale, mas arte decide o ranking da rua. */
export function ruaStyleScore(params: { trickPoints: number; goals: number; bestChain: number; specialsUsed: number; won: boolean }): number {
  return Math.round(params.trickPoints + params.goals * 600 + params.bestChain * 120 + params.specialsUsed * 250 + (params.won ? 500 : 0));
}
export function ruaRanking(playerScore: number, seed: string) {
  return styleRanking(playerScore, `rua-${seed}`);
}


// ==============================================================================
// CAMPEONATO DE FREESTYLE — chaveamento honesto contra CPU nomeada:
// oitavas → quartas → semifinal → final, juiz por estilo/variedade/execução.
// ==============================================================================
export const TOURNAMENT_ROUNDS = ['Oitavas de final', 'Quartas de final', 'Semifinal', 'FINAL'] as const;
export const TOURNAMENT_RIVALS = [
  'Rei da Areia', 'Rainha da Lambreta', 'Moleque do Calçadão', 'Capitã da Quadra',
  'Príncipe do Terrão', 'Dona da Caneta', 'Filho da Pelada', 'Mestre do Elástico',
  'Garota do Chapéu', 'Veterano da Rua', 'Pivete da Roleta', 'Lenda do Bairro',
  'Craque da Favela', 'Rei do Passinho', 'Rainha do Circuito',
] as const;
export interface TournamentOpponent { name: string; round: number; roundLabel: string; targetScore: number; scenarioId: ScenarioId; style: string; }
export function tournamentOpponent(seed: string, round: number): TournamentOpponent {
  const r = Math.max(0, Math.min(3, round));
  const rng = seededRng(`torneio-${seed}-${r}`);
  const name = TOURNAMENT_RIVALS[Math.floor(rng() * TOURNAMENT_RIVALS.length)];
  return {
    name: `${name} (CPU)`, round: r, roundLabel: TOURNAMENT_ROUNDS[r],
    // P0 21/12: final pedia 16,5–18,5 mil (impossível). Agora oitavas
    // ≈ 4,5–5,7 mil e FINAL ≈ 10,8–12,0 mil — vencível com sessão
    // excelente de 12–14 mil, sem virar passeio.
    targetScore: Math.round(4500 + r * 2100 + rng() * 1200),
    scenarioId: SCENARIOS[Math.floor(rng() * SCENARIOS.length)].id,
    style: ['variedade total', 'truque pesado', 'ritmo e embaixadinha', 'caneta e lambreta'][r],
  };
}
export interface JudgeScore { estilo: number; variedade: number; execucao: number; total: number; verdict: string; }
export function judgeTournamentRun(params: { score: number; tricks: number; bestChain: number; distinctTricks: number; finished: boolean }): JudgeScore {
  const estilo = Math.min(40, Math.round(params.score / 350));
  const variedade = Math.min(30, params.distinctTricks * 4 + Math.min(10, params.bestChain));
  const execucao = Math.min(30, Math.round(params.tricks * 1.6) + (params.finished ? 8 : 0));
  const total = estilo + variedade + execucao;
  return { estilo, variedade, execucao, total, verdict: total >= 85 ? 'Nota de campeão! 🏆' : total >= 65 ? 'Apresentação de finalista' : total >= 45 ? 'Boa, mas o juiz quer mais variedade' : 'Faltou arte — varia os truques!' };
}
export function tournamentAdvance(round: number, playerScore: number, opponent: TournamentOpponent): { won: boolean; nextRound: number | null; champion: boolean; trophy: string | null } {
  const won = playerScore > opponent.targetScore;
  if (!won) return { won, nextRound: null, champion: false, trophy: null };
  if (round >= 3) return { won, nextRound: null, champion: true, trophy: '🏆 Troféu Rei/Rainha da Pelada' };
  return { won, nextRound: round + 1, champion: false, trophy: null };
}

// ==============================================================================
// PERSONALIZAÇÃO — jogador/time do seu jeito, desbloqueio jogando (conchas),
// sem venda de item real, sem rosto/escudo de pessoa/clube real.
// ==============================================================================
export interface PlayerCustomization {
  skin: string; hairColor: string; hairStyle: string; beard: boolean; tattoo: string;
  tattooColor: string; tattooSize: 'pequena' | 'media' | 'grande'; tattooPlace: 'braco' | 'pescoco' | 'perna';
  beardStyle: 'sem' | 'aparada' | 'cheia' | 'cavanhaque' | 'bigode' | 'costeletas' | 'sombreada';
  browSlit: 'sem' | '1-esquerda' | '1-direita' | '2-esquerda' | '2-direita' | '1-cada-lado';
  heightCm: number; body: 'leve' | 'atletico' | 'forte';
  shirtColor: string; shirtPattern: 'lisa' | 'listras' | 'faixa' | 'metade';
  shortsColor: string; socksColor: string; bootsColor: string;
  number: number; nickname: string; ballColor: string;
  scenarioId: ScenarioId; flagColor: string;
}
export const DEFAULT_CUSTOMIZATION: PlayerCustomization = {
  skin: '#c68642', hairColor: '#111827', hairStyle: 'cacheado', beard: false, tattoo: 'nenhuma',
  tattooColor: '#1f2937', tattooSize: 'media', tattooPlace: 'braco', beardStyle: 'sem', browSlit: 'sem',
  heightCm: 178, body: 'atletico', shirtColor: '#16a34a', shirtPattern: 'faixa',
  shortsColor: '#111827', socksColor: '#facc15', bootsColor: '#f97316',
  number: 10, nickname: 'Craque', ballColor: '#ffffff', scenarioId: 'quadra-favela', flagColor: '#16a34a',
};
export const CUSTOM_OPTIONS = {
  skins: ['#5c3836', '#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#ffdbac'],
  hairColors: ['#000000', '#3b2314', '#78350f', '#b45309', '#e5e7eb', '#2563eb', '#dc2626'],
  hairStyles: ['curto', 'fade', 'cacheado', 'platinado', 'moicano', 'coque', 'tranca', 'tranca nagô', 'dread', 'mullet', 'risco na sobrancelha', 'longo', 'careca', 'black power', 'topete', 'raspado', 'franja'],
  beardStyles: ['sem', 'aparada', 'cheia', 'cavanhaque', 'bigode', 'costeletas', 'sombreada'] as const,
  browSlits: ['sem', '1-esquerda', '1-direita', '2-esquerda', '2-direita', '1-cada-lado'] as const,
  tattoos: ['nenhuma', 'tribal original', 'estrela', 'bola', 'faixa', 'raio', 'onda'],
  tattooColors: ['#1f2937', '#111827', '#2563eb', '#dc2626', '#7c3aed', '#059669'],
  tattooSizes: ['pequena', 'media', 'grande'] as const,
  tattooPlaces: ['braco', 'pescoco', 'perna'] as const,
  bodies: ['leve', 'atletico', 'forte'] as const,
  patterns: ['lisa', 'listras', 'faixa', 'metade'] as const,
  colors: ['#16a34a', '#facc15', '#dc2626', '#2563eb', '#111827', '#f8fafc', '#f97316', '#db2777', '#0891b2', '#7c3aed'],
};
/** Itens premium de visual liberam por conchas acumuladas (sem gastar). */
export function customizationUnlocked(shells: number, premium: boolean): boolean {
  return !premium || shells >= 6;
}
/** Personalização do freestyle nasce do avatar da criação (mesma fonte). */
export function customizationFromAvatar(
  avatar: { skinTone?: string; hairColor?: string; chibiHair?: string; hairStyle?: string; kitColor?: string; jerseyNumber?: number } | undefined,
  jerseyNumber?: number,
  nickname?: string,
): PlayerCustomization {
  const hair = avatar?.chibiHair === 'moicano' ? 'moicano'
    : avatar?.chibiHair === 'cornrows' ? 'tranca nagô'
    : avatar?.chibiHair === 'none' ? 'careca'
    : avatar?.chibiHair === 'fade' ? 'fade' : undefined;
  return sanitizeCustomization({
    ...(avatar?.skinTone ? { skin: avatar.skinTone } : {}),
    ...(avatar?.hairColor ? { hairColor: avatar.hairColor } : {}),
    ...(hair ? { hairStyle: hair } : {}),
    ...(avatar?.kitColor ? { shirtColor: avatar.kitColor, socksColor: avatar.kitColor } : {}),
    number: avatar?.jerseyNumber || jerseyNumber || 10,
    ...(nickname ? { nickname } : {}),
  });
}

export function sanitizeCustomization(input: Partial<PlayerCustomization> | undefined): PlayerCustomization {
  const c = { ...DEFAULT_CUSTOMIZATION, ...(input ?? {}) };
  c.heightCm = Math.max(150, Math.min(210, Math.round(c.heightCm || 178)));
  c.number = Math.max(1, Math.min(99, Math.round(c.number || 10)));
  c.nickname = String(c.nickname || 'Craque').slice(0, 16);
  if (!SCENARIOS.some((x) => x.id === c.scenarioId)) c.scenarioId = DEFAULT_CUSTOMIZATION.scenarioId;
  if (!CUSTOM_OPTIONS.tattoos.includes(c.tattoo)) c.tattoo = c.tattoo && c.tattoo !== 'nenhuma' ? 'tribal original' : 'nenhuma';
  if (!CUSTOM_OPTIONS.tattooColors.includes(c.tattooColor)) c.tattooColor = DEFAULT_CUSTOMIZATION.tattooColor;
  if (!CUSTOM_OPTIONS.tattooSizes.includes(c.tattooSize)) c.tattooSize = 'media';
  if (!CUSTOM_OPTIONS.tattooPlaces.includes(c.tattooPlace)) c.tattooPlace = 'braco';
  if (!CUSTOM_OPTIONS.hairStyles.includes(c.hairStyle)) c.hairStyle = 'cacheado';
  if (!input?.beardStyle && input?.beard) c.beardStyle = 'cheia'; // save antigo só tinha boolean
  if (!CUSTOM_OPTIONS.beardStyles.includes(c.beardStyle)) c.beardStyle = c.beard ? 'cheia' : 'sem';
  c.beard = c.beardStyle !== 'sem';
  if (!input?.browSlit && c.hairStyle === 'risco na sobrancelha') c.browSlit = '1-direita';
  if (!CUSTOM_OPTIONS.browSlits.includes(c.browSlit)) c.browSlit = 'sem';
  return c;
}

// ==============================================================================
// VIDA DO JOGADOR — identidade, bairro e escolhas fora de campo, adaptado de
// jogos de vida/RP urbano sem copiar nada e sem crime/armas: casa, carro,
// roupa, bico da base, reputação, celular fictício, amizades e colecionáveis.
// Desbloqueio por conchas/reputação jogando; salário da carreira é narrativa.
// ==============================================================================
export interface LifestyleItem { id: string; kind: 'casa' | 'carro' | 'roupa' | 'bico' | 'celular' | 'colecionavel'; name: string; icon: string; unlockShells: number; description: string; }
export const LIFESTYLE_ITEMS: LifestyleItem[] = [
  { id: 'quarto-mae', kind: 'casa', name: 'Quarto na casa da mãe', icon: '🏠', unlockShells: 0, description: 'Começo de todo craque: marmita e moral.' },
  { id: 'kitnet-bairro', kind: 'casa', name: 'Kitnet no bairro', icon: '🏢', unlockShells: 8, description: 'Primeiro aluguel pago com o futebol.' },
  { id: 'casa-familia', kind: 'casa', name: 'Casa pra família', icon: '🏡', unlockShells: 20, description: 'O sonho: tirar a família do aperto.' },
  { id: 'bike', kind: 'carro', name: 'Bike da pelada', icon: '🚲', unlockShells: 0, description: 'Chega em qualquer quadra.' },
  { id: 'moto-trabalho', kind: 'carro', name: 'Motinha de trabalho', icon: '🛵', unlockShells: 10, description: 'Pra treino, bico e resenha.' },
  { id: 'carro-popular', kind: 'carro', name: 'Carro popular', icon: '🚗', unlockShells: 22, description: 'Primeiro carro, placa do bairro.' },
  { id: 'chinelo', kind: 'roupa', name: 'Chinelo e bermuda', icon: '🩴', unlockShells: 0, description: 'Uniforme oficial da pelada.' },
  { id: 'kit-treino', kind: 'roupa', name: 'Kit de treino novo', icon: '👟', unlockShells: 5, description: 'Chuteira nova muda a confiança.' },
  { id: 'look-resenha', kind: 'roupa', name: 'Look da resenha', icon: '🧢', unlockShells: 14, description: 'Pra foto com a torcida depois do jogo.' },
  { id: 'bico-escolinha', kind: 'bico', name: 'Ajudar na escolinha do bairro', icon: '🧒', unlockShells: 3, description: 'Ensina a molecada e ganha moral.' },
  { id: 'bico-arbitro', kind: 'bico', name: 'Apitar pelada de domingo', icon: '📣', unlockShells: 9, description: 'Respeito e um trocado honesto.' },
  { id: 'celular-quebrado', kind: 'celular', name: 'Celular trincado', icon: '📱', unlockShells: 0, description: 'Rede social fictícia da pelada: @craque.dobairro' },
  { id: 'celular-novo', kind: 'celular', name: 'Celular novo', icon: '🤳', unlockShells: 12, description: 'Posta o drible e a torcida compartilha.' },
  { id: 'bola-assinada', kind: 'colecionavel', name: 'Bola do primeiro gol', icon: '⚽', unlockShells: 6, description: 'Guardada na estante do quarto.' },
  { id: 'camisa-trofeu', kind: 'colecionavel', name: 'Camisa do título da rua', icon: '👕', unlockShells: 18, description: 'Emoldurada na parede da sala.' },
];
export interface LifeEvent { id: string; title: string; text: string; choices: { label: string; consequence: string; reputation: number; stylePoints: number }[]; }
export const LIFE_EVENTS: LifeEvent[] = [
  { id: 'molecada', title: 'A molecada da quadra', text: 'A criançada pede pra você ensinar o elástico depois do treino.', choices: [
    { label: 'Ficar e ensinar', consequence: 'Moral no bairro lá em cima, torcida mirim garantida.', reputation: 2, stylePoints: 150 },
    { label: 'Descansar pro jogo', consequence: 'Corpo descansado, mas a molecada ficou na vontade.', reputation: 0, stylePoints: 0 } ] },
  { id: 'rival', title: 'Rival da rua vizinha', text: 'O craque da rua de cima te desafia pro X1 valendo a moral do bairro.', choices: [
    { label: 'Aceitar o X1', consequence: 'Resenha pegando fogo: quem ganhar vira lenda local.', reputation: 1, stylePoints: 200 },
    { label: 'Chamar pra pelada junto', consequence: 'Rivalidade vira amizade e time mais forte.', reputation: 2, stylePoints: 100 } ] },
  { id: 'post', title: 'Vídeo do drible viralizou', text: 'Seu chapéu rodou nas redes fictícias da pelada e o povo quer mais.', choices: [
    { label: 'Postar bastidores do treino', consequence: 'Seguidores fictícios sobem, patrocinador local aparece.', reputation: 2, stylePoints: 120 },
    { label: 'Focar só no campo', consequence: 'Sem distração: o próximo jogo agradece.', reputation: 0, stylePoints: 60 } ] },
  { id: 'familia', title: 'Almoço de domingo', text: 'Família reunida, churrasco e cobrança carinhosa por gol.', choices: [
    { label: 'Ir e ajudar na brasa', consequence: 'Energia renovada e promessa de gol feita.', reputation: 1, stylePoints: 80 },
    { label: 'Treinar dobrado', consequence: 'Foco total, mas perdeu a farofa da mãe.', reputation: 0, stylePoints: 140 } ] },
];
export function lifeEventForWeek(seed: string, week: number): LifeEvent {
  const rng = seededRng(`vida-${seed}-${week}`);
  return LIFE_EVENTS[Math.floor(rng() * LIFE_EVENTS.length)];
}
export function unlockedLifestyle(shells: number): LifestyleItem[] {
  return LIFESTYLE_ITEMS.filter((i) => shells >= i.unlockShells);
}


// ==============================================================================
// TENTAÇÕES DA RUA — ficção com consequência (conteúdo: crime fictício leve,
// sem instrução de crime real, sem arma jogável, sem glorificar). Aceitar
// caminho errado cobra reputação, suspensão e pode travar a temporada na
// narrativa; recusar e ajudar a comunidade recompensa moral e carreira.
// ==============================================================================
export interface TemptationEvent {
  id: string; title: string; text: string; contentNote: string;
  choices: { label: string; consequence: string; reputation: number; careerRisk: number; suspensionWeeks: number; stylePoints: number }[];
}
export const TEMPTATION_EVENTS: TemptationEvent[] = [
  { id: 'manipulacao', title: 'Proposta suja', contentNote: 'Crime fictício: manipulação de jogo',
    text: 'Um estranho oferece dinheiro pra você facilitar um jogo. Isso é crime e acaba com carreira de verdade.',
    choices: [
      { label: 'Recusar e denunciar ao clube', consequence: 'Clube te protege, torcida respeita, consciência limpa.', reputation: 3, careerRisk: 0, suspensionWeeks: 0, stylePoints: 200 },
      { label: 'Aceitar escondido', consequence: 'Investigação descobre: suspensão longa, reputação destruída e temporada em risco.', reputation: -8, careerRisk: 90, suspensionWeeks: 12, stylePoints: 0 } ] },
  { id: 'divida', title: 'Dívida na rua', contentNote: 'Ficção: dívida e pressão',
    text: 'Você gastou além do salário e a cobrança apertou. Sair pelo atalho errado só piora.',
    choices: [
      { label: 'Pedir ajuda ao clube/família e parcelar', consequence: 'Aperto temporário, mas carreira intacta e moral recuperada.', reputation: 1, careerRisk: 5, suspensionWeeks: 0, stylePoints: 80 },
      { label: 'Pegar atalho ilegal', consequence: 'Blitz e confusão: manchete negativa, afastamento e processo na narrativa.', reputation: -6, careerRisk: 70, suspensionWeeks: 6, stylePoints: 0 } ] },
  { id: 'blitz', title: 'Blitz depois da resenha', contentNote: 'Ficção: abordagem policial, sem violência detalhada',
    text: 'Voltando da resenha, uma blitz para o carro. Documento e cabeça fria resolvem.',
    choices: [
      { label: 'Colaborar e seguir pra casa', consequence: 'Só o susto. Amanhã tem treino e você dorme em paz.', reputation: 1, careerRisk: 0, suspensionWeeks: 0, stylePoints: 60 },
      { label: 'Tentar fugir da abordagem', consequence: 'Perseguição vira caso de polícia na história: detenção, suspensão e vergonha pra família.', reputation: -7, careerRisk: 80, suspensionWeeks: 8, stylePoints: 0 } ] },
  { id: 'sair-do-crime', title: 'Puxar o parceiro pra fora', contentNote: 'Ficção: redenção e comunidade',
    text: 'Um amigo de infância tá no caminho errado e pede ajuda pra sair.',
    choices: [
      { label: 'Ajudar com escolinha e trabalho honesto', consequence: 'Ele sai dessa, bairro te chama de referência. Moral lá em cima.', reputation: 4, careerRisk: 0, suspensionWeeks: 0, stylePoints: 250 },
      { label: 'Ignorar', consequence: 'Nada muda pra você, mas a consciência pesa.', reputation: -1, careerRisk: 0, suspensionWeeks: 0, stylePoints: 0 } ] },
];
TEMPTATION_EVENTS.push({
  id: 'arma-ficticia', title: 'Item perigoso na mochila', contentNote: 'Ficção estilizada: arma fictícia, sem gore e sem instrução real',
  text: 'Um conhecido pede pra você guardar um item ilegal fictício. Andar com isso aumenta risco de blitz, prisão narrativa e fim de carreira. Não há minigame de tiro nem uso detalhado.',
  choices: [
    { label: 'Recusar e entregar à polícia', consequence: 'Você sai limpo, ajuda a comunidade e o clube te apoia.', reputation: 3, careerRisk: 0, suspensionWeeks: 0, stylePoints: 200 },
    { label: 'Devolver e cortar contato', consequence: 'Tensão passa, amizade errada fica pra trás.', reputation: 1, careerRisk: 5, suspensionWeeks: 0, stylePoints: 80 },
    { label: 'Guardar escondido', consequence: 'Blitz encontra: detenção narrativa, suspensão longa e carreira em risco máximo.', reputation: -9, careerRisk: 95, suspensionWeeks: 16, stylePoints: 0 } ],
});
export function temptationForWeek(seed: string, week: number): TemptationEvent {
  const rng = seededRng(`tentacao-${seed}-${week}`);
  return TEMPTATION_EVENTS[Math.floor(rng() * TEMPTATION_EVENTS.length)];
}
/** Risco acumulado vira consequência de temporada (narrativa, sem instrução). */
export function careerRiskOutcome(risk: number): { label: string; seasonImpact: string } {
  if (risk >= 80) return { label: 'Carreira em risco máximo', seasonImpact: 'Suspensão longa/prisão narrativa pode encerrar a temporada.' };
  if (risk >= 50) return { label: 'Risco alto', seasonImpact: 'Afastamento, manchete negativa e perda de titularidade.' };
  if (risk >= 20) return { label: 'Risco moderado', seasonImpact: 'Clube de olho, reputação abalada.' };
  return { label: 'Ficha limpa', seasonImpact: 'Carreira protegida, moral no bairro em alta.' };
}


// ==============================================================================
// ORIGEM — começa criança com sonho de jogador: pelada na rua/quadra/terra,
// adolescência X1/freestyle, peneira, base Copinha/Sub-20 e contrato.
// Tentação/crime só em fase adolescente/adulta, nunca com criança e sem arma.
// ==============================================================================
export interface OriginPhase { id: string; ageLabel: string; title: string; icon: string; mode: FreestyleMode; scenarioId: ScenarioId; goal: string; unlockShells: number; }
export const ORIGIN_PHASES: OriginPhase[] = [
  { id: 'infancia', ageLabel: '8–11 anos', title: 'Infância: pelada descalço', icon: '🧒', mode: 'circuito', scenarioId: 'rua', goal: 'Conduzir entre cones na rua e sonhar alto', unlockShells: 0 },
  { id: 'adolescencia', ageLabel: '12–15 anos', title: 'Adolescência: X1 e freestyle', icon: '⚔️', mode: 'x1', scenarioId: 'quadra-favela', goal: 'Vencer o X1 da quadra e encher o livro de dribles', unlockShells: 3 },
  { id: 'peneira', ageLabel: '15–16 anos', title: 'Peneira: o teste da vida', icon: '📋', mode: 'torneio', scenarioId: 'campo-terra', goal: 'Impressionar o olheiro: variedade e execução no juiz', unlockShells: 6 },
  { id: 'base', ageLabel: '16–19 anos', title: 'Base: Copinha e Sub-20', icon: '🌱', mode: 'rua', scenarioId: 'campo-grama', goal: 'Style 4x4 da base rumo ao profissional', unlockShells: 10 },
  { id: 'profissional', ageLabel: '18+ anos', title: 'Contrato profissional', icon: '✍️', mode: 'torneio', scenarioId: 'campo-grama', goal: 'Campeonato de freestyle e carreira no topo', unlockShells: 16 },
];
export function originPhaseForShells(shells: number): OriginPhase {
  return [...ORIGIN_PHASES].reverse().find((f) => shells >= f.unlockShells) ?? ORIGIN_PHASES[0];
}
/** Personalização cresce com a idade da fase (altura/corpo narrativos). */
export function ageScaleForPhase(phaseId: string): number {
  return { infancia: 0.72, adolescencia: 0.86, peneira: 0.93, base: 0.98, profissional: 1 }[phaseId] ?? 1;
}
export function temptationAllowedForPhase(phaseId: string): boolean {
  return phaseId !== 'infancia';
}


// ==============================================================================
// ALTINHA — roda na praia/quadra: pé, cabeça, peito, coxa e calcanhar no
// ritmo, parceiros CPU na roda, vento da areia empurrando a bola, combo por
// variedade e ranking de estilo local. Não deixar cair!
// ==============================================================================
export const ALTINHA_TOUCHES = [
  { id: 'pe', name: 'Pé', icon: '🦶', direction: 'up' as SkillDirection, points: 90 },
  { id: 'cabeca', name: 'Cabeça', icon: '🗣️', direction: 'down' as SkillDirection, points: 150 },
  { id: 'peito', name: 'Peito', icon: '🫁', direction: 'left' as SkillDirection, points: 130 },
  { id: 'coxa', name: 'Coxa', icon: '🦵', direction: 'right' as SkillDirection, points: 120 },
  { id: 'calcanhar', name: 'Calcanhar', icon: '✨', direction: 'down' as SkillDirection, points: 210 },
] as const;
export function altinhaTouchForDirection(direction: SkillDirection, fast: boolean) {
  if (direction === 'down' && fast) return ALTINHA_TOUCHES[4];
  return ALTINHA_TOUCHES.find((t) => t.direction === direction) ?? ALTINHA_TOUCHES[0];
}
/** Vento determinístico -1..1 por seed/toque: areia empurra a bola de lado. */
export function altinhaWind(seed: string, touchNumber: number): number {
  const rng = seededRng(`altinha-vento-${seed}-${touchNumber}`);
  return Math.round((rng() * 2 - 1) * 100) / 100;
}
export interface AltinhaJudgeResult {
  points: number;
  chain: number;
  dropped: boolean;
  label: string;
  lateral: AltinhaLateralGrade;
  posture: number;
  postureBroken: boolean;
}

/**
 * Juiz da altinha da roda. Sem ballOffset/playerOffset = clássico centrado
 * (pontos idênticos). Com lateral: buscar fora do eixo paga bônus e sobe o
 * combo; forçado de longe metade dos pontos, combo parado e postura -18;
 * longe demais não alcança (cai). Postura zerada quebra o combo.
 */
export function altinhaJudge(params: {
  touchId: string;
  lastTouchId: string | null;
  chain: number;
  timingError: number;
  ballOffset?: number;
  playerOffset?: number;
  posture?: number;
}): AltinhaJudgeResult {
  const touch = ALTINHA_TOUCHES.find((t) => t.id === params.touchId) ?? ALTINHA_TOUCHES[0];
  const posture0 = params.posture ?? ALTINHA_POSTURE_START;
  const lateral: AltinhaLateralGrade = params.ballOffset === undefined || params.playerOffset === undefined
    ? 'centrado'
    : evaluateLateral(params.ballOffset, params.playerOffset);
  if (params.timingError > 0.42) {
    return {
      points: 0, chain: 0, dropped: true, lateral, postureBroken: false,
      posture: Math.max(0, posture0 - ALTINHA_POSTURE_MISS_COST),
      label: 'Caiu! A roda zoou, mas chama de novo',
    };
  }
  if (lateral === 'fora') {
    return {
      points: 0, chain: 0, dropped: true, lateral, postureBroken: false,
      posture: Math.max(0, posture0 - ALTINHA_POSTURE_UNREACHED_COST),
      label: 'Não alcançou — a bola caiu fora do eixo! Busca com o MOVE',
    };
  }
  const repeated = params.lastTouchId === touch.id;
  const forced = lateral === 'forcado';
  const chain = forced
    ? params.chain
    : repeated ? Math.max(0, params.chain - 1) : params.chain + 1;
  const perfect = params.timingError < 0.1;
  const factor = lateral === 'buscou' ? ALTINHA_LATERAL_BONUS : forced ? ALTINHA_FORCED_FACTOR : 1;
  const points = Math.round(touch.points * chainMultiplier(chain) * (repeated ? 0.45 : 1) * (perfect ? 1.5 : 1) * factor);
  let posture = posture0;
  if (forced) posture -= ALTINHA_POSTURE_FORCED_COST;
  else if (lateral === 'buscou') posture -= ALTINHA_POSTURE_SEARCH_COST;
  else posture += perfect ? ALTINHA_POSTURE_RECOVER_PERFECT : ALTINHA_POSTURE_RECOVER_GOOD;
  posture = Math.min(ALTINHA_POSTURE_START, posture);
  const postureBroken = posture <= 0;
  const lateralLabel = postureBroken
    ? ' postura quebrou — combo zerou!'
    : lateral === 'buscou'
      ? ' buscou fora do eixo!'
      : forced ? ' forçado — postura!' : '';
  return {
    points,
    chain: postureBroken ? 0 : chain,
    dropped: false,
    lateral,
    postureBroken,
    posture: postureBroken ? ALTINHA_POSTURE_BROKEN_RESET : posture,
    label: `${touch.icon} ${touch.name}${perfect ? ' perfeito!' : ''}${repeated ? ' repetido — varia!' : ''}${lateralLabel} +${points}`,
  };
}
export const ALTINHA_PARTNERS = ['Parceiro da areia (CPU)', 'Mina da altinha (CPU)', 'Veterano da roda (CPU)'] as const;


// ==============================================================================
// CASA DOS SONHOS JOGÁVEL + FAMA + CONTRATO — apresentação no clube novo,
// viagem de transferência, casa evolutiva favela→mansão com cômodos/troféus/
// academia, entrevista e celular com rede social fictícia. Mecânica adaptada
// de jogos de carreira/vida, sem copiar arte, nome ou UI de nenhum jogo.
// ==============================================================================
export interface HouseTier { id: string; name: string; icon: string; unlockShells: number; rooms: string[]; }
export const HOUSE_TIERS: HouseTier[] = [
  { id: 'quarto-favela', name: 'Quarto na favela', icon: '🏠', unlockShells: 0, rooms: ['quarto', 'porta'] },
  { id: 'kitnet', name: 'Kitnet do bairro', icon: '🏢', unlockShells: 8, rooms: ['quarto', 'tv', 'porta'] },
  { id: 'casa-familia', name: 'Casa da família', icon: '🏡', unlockShells: 16, rooms: ['quarto', 'tv', 'trofeus', 'porta'] },
  { id: 'casa-sonhos', name: 'Casa dos sonhos', icon: '🏰', unlockShells: 26, rooms: ['quarto', 'tv', 'trofeus', 'academia', 'piscina', 'celular', 'porta'] },
  { id: 'mansao', name: 'Mansão do craque', icon: '👑', unlockShells: 40, rooms: ['quarto', 'tv', 'trofeus', 'academia', 'piscina', 'celular', 'porta'] },
];
export function houseTierForShells(shells: number): HouseTier {
  return [...HOUSE_TIERS].reverse().find((h) => shells >= h.unlockShells) ?? HOUSE_TIERS[0];
}
export interface HouseSpot { id: string; name: string; icon: string; x: number; y: number; action: string; effect: string; }
export const HOUSE_SPOTS: HouseSpot[] = [
  { id: 'quarto', name: 'Cama', icon: '🛏️', x: 0.16, y: 0.3, action: 'Descansar', effect: 'Energia recuperada pra próxima rodada' },
  { id: 'academia', name: 'Academia', icon: '🏋️', x: 0.82, y: 0.28, action: 'Treinar', effect: 'Força e fôlego sobem no treino da semana' },
  { id: 'trofeus', name: 'Sala de troféus', icon: '🏆', x: 0.5, y: 0.2, action: 'Ver troféus', effect: 'Relembrar conquistas e moral lá em cima' },
  { id: 'tv', name: 'TV / entrevista', icon: '📺', x: 0.3, y: 0.62, action: 'Dar entrevista', effect: 'Fama sobe com resposta boa pra torcida' },
  { id: 'celular', name: 'Celular', icon: '📱', x: 0.66, y: 0.62, action: 'Postar na rede fictícia', effect: 'Seguidores fictícios e moral no bairro' },
  { id: 'piscina', name: 'Piscina', icon: '🏊', x: 0.86, y: 0.78, action: 'Recuperar na piscina', effect: 'Corpo leve, cabeça fresca' },
  { id: 'porta', name: 'Porta', icon: '🚪', x: 0.12, y: 0.82, action: 'Sair pro bairro', effect: 'Pelada, resenha e escolinha te esperam' },
];
export function nearestHouseSpot(x: number, y: number, unlockedRooms: string[]): HouseSpot | null {
  let best: HouseSpot | null = null; let bestDist = 0.22;
  for (const spot of HOUSE_SPOTS) {
    if (!unlockedRooms.includes(spot.id)) continue;
    const d = Math.hypot(spot.x - x, spot.y - y);
    if (d < bestDist) { bestDist = d; best = spot; }
  }
  return best;
}
export function fameFollowers(params: { shells: number; tournamentTitles: number; lifeReputation: number; bestScore: number }): number {
  return Math.max(120, Math.round(120 + params.shells * 850 + params.tournamentTitles * 25000 + Math.max(0, params.lifeReputation) * 1400 + params.bestScore * 2));
}
export const CONTRACT_STAGES = [
  { id: 'peneira', name: 'Peneira aprovada', icon: '📋', text: 'O olheiro anotou teu nome. Contrato de base na mesa!' },
  { id: 'apresentacao', name: 'Apresentação no clube novo', icon: '🎤', text: 'Camisa erguida, foto oficial genérica e torcida gritando teu apelido.' },
  { id: 'viagem', name: 'Voo pro novo clube', icon: '✈️', text: 'Avião decolando: da favela pro mundo, família acenando.' },
  { id: 'estreia', name: 'Estreia e fama', icon: '⭐', text: 'Entrevista na TV, celular bombando e seguidores fictícios subindo.' },
] as const;
export function contractStageForShells(shells: number) {
  if (shells >= 26) return CONTRACT_STAGES[3];
  if (shells >= 16) return CONTRACT_STAGES[2];
  if (shells >= 8) return CONTRACT_STAGES[1];
  return CONTRACT_STAGES[0];
}
export const FAME_POSTS = [
  'Treino feito, sonho vivo. Da rua pro mundo! ⚽',
  'Obrigado bairro! Cada concha é de vocês também 🐚',
  'Altinha na praia pra recarregar. Quem vem? 🏖️',
  'Família primeiro. Casa nova é pra vocês 🏡',
] as const;


/** Cartas de truque colecionáveis da altinha (aprender/masterizar jogando). */
export interface TrickCard { id: string; name: string; icon: string; rarity: 'comum' | 'rara' | 'lendaria'; unlockShells: number; masterChain: number; description: string; }
export const TRICK_CARDS: TrickCard[] = [
  { id: 'carta-pe', name: 'Carta do Pé Firme', icon: '🦶', rarity: 'comum', unlockShells: 0, masterChain: 5, description: 'Toque de pé no ritmo sem deixar cair.' },
  { id: 'carta-cabeca', name: 'Carta da Cabeça', icon: '🗣️', rarity: 'comum', unlockShells: 2, masterChain: 6, description: 'Cabeçada macia na roda da favela.' },
  { id: 'carta-peito', name: 'Carta do Peito', icon: '🫁', rarity: 'rara', unlockShells: 5, masterChain: 8, description: 'Domina no peito e devolve redonda.' },
  { id: 'carta-calcanhar', name: 'Carta do Calcanhar', icon: '✨', rarity: 'rara', unlockShells: 9, masterChain: 10, description: 'Calcanhar surpresa que levanta a roda.' },
  { id: 'carta-volta-mundo', name: 'Carta Volta ao Mundo', icon: '🌍', rarity: 'lendaria', unlockShells: 18, masterChain: 14, description: 'Master skill: perna gira ao redor da bola no ar.' },
  { id: 'carta-bicicleta', name: 'Carta da Bicicleta', icon: '🤸', rarity: 'lendaria', unlockShells: 28, masterChain: 18, description: 'Master skill final da altinha brasileira.' },
];
export function trickCardsForShells(shells: number): TrickCard[] {
  return TRICK_CARDS.filter((c) => shells >= c.unlockShells);
}


// ==============================================================================
// TEMPO / APOSENTADORIA — envelhecimento por temporada, queda física,
// despedida/homenagem, virar treinador/lenda e regeneração da base.
// ==============================================================================
export function physicalDecline(age: number): { pace: number; stamina: number; label: string } {
  if (age < 28) return { pace: 0, stamina: 0, label: 'No auge físico' };
  if (age < 32) return { pace: -2, stamina: -3, label: 'Experiência compensa o fôlego' };
  if (age < 36) return { pace: -5, stamina: -7, label: 'Veterano: posicionamento é tudo' };
  return { pace: -9, stamina: -12, label: 'Últimas temporadas: lenda em campo' };
}
export function retirementChance(params: { age: number; overall: number; injuries: number; titles: number }): number {
  let chance = params.age >= 38 ? 0.85 : params.age >= 36 ? 0.55 : params.age >= 34 ? 0.3 : params.age >= 32 ? 0.12 : 0.02;
  chance += Math.min(0.2, params.injuries * 0.04);
  chance -= Math.min(0.15, Math.max(0, params.overall - 80) * 0.01);
  chance -= Math.min(0.1, params.titles * 0.02);
  return Math.max(0, Math.min(0.97, chance));
}
/** Decisão na virada de temporada: só veterano aposenta (32+), rolando a chance do motor. */
export function shouldRetireAfterSeason(
  params: { age: number; overall: number; injuries: number; titles: number },
  roll: number,
): boolean {
  if (params.age < 32) return false;
  return roll < retirementChance(params);
}
export function retirementFarewell(name: string, titles: number, goals: number): { title: string; text: string; nextChapter: string } {
  return {
    title: `Despedida de ${name} 👋`,
    text: `Jogo de homenagem, torcida de pé, camisa emoldurada. ${titles} título(s) e ${goals} gol(s) na memória do bairro.`,
    nextChapter: titles >= 2 || goals >= 100 ? 'Vira lenda jogável e pode virar treinador da base.' : 'Pode virar treinador, olheiro ou lenda da pelada.',
  };
}
export function managerRetirement(age: number, seasons: number, titles: number): { shouldRetire: boolean; legacy: string } {
  const shouldRetire = age >= 70 || (age >= 65 && seasons >= 20);
  return { shouldRetire, legacy: titles >= 5 ? 'Legado de lenda dos bancos: nome no estádio.' : titles >= 1 ? 'Legado respeitado: prancheta guardada no museu do clube.' : 'Legado de quem formou gente e deixou a base pronta.' };
}
/** Regeneração: cada aposentadoria abre vaga pra novo talento da base. */
export function regenerationProspect(seed: string, seasonYear: number) {
  const rng = seededRng(`regen-${seed}-${seasonYear}`);
  return {
    name: ['Kayque', 'Enzo', 'Rian', 'Théo', 'Gael'][Math.floor(rng() * 5)] + ' da Base',
    age: 15 + Math.floor(rng() * 4),
    potential: Math.round(72 + rng() * 22),
    note: 'Novo talento surge da comunidade pra ocupar o lugar da lenda.',
  };
}


// ==============================================================================
// FREESTYLE FIEL/VICIANTE — categorias, física semi-realista, ritmo+equilíbrio,
// combo criatividade, nota do juiz, barra Flow, batalha/Panna/carreira.
// Trilha funk/hip-hop apenas sintetizada original; sem copiar música/arte.
// ==============================================================================
export type TrickCategory = 'lower' | 'upper' | 'sit-down' | 'ground' | 'transicao';
export const TRICK_CATEGORIES: { id: TrickCategory; name: string; icon: string; examples: string }[] = [
  { id: 'lower', name: 'Lower (pernas)', icon: '🦵', examples: 'volta ao mundo, pedalada, embaixadinha' },
  { id: 'upper', name: 'Upper (tronco/cabeça)', icon: '🗣️', examples: 'cabeça, peito, nuca, ombro' },
  { id: 'sit-down', name: 'Sit-down (sentado)', icon: '🧎', examples: 'sentada na bola, controle no chão sentado' },
  { id: 'ground', name: 'Ground (chão)', icon: '🛹', examples: 'soleira, corte, caneta, elástico' },
  { id: 'transicao', name: 'Transições', icon: '🔀', examples: 'lower→upper, chapéu, lambreta, arco-íris' },
];
export function trickCategory(trickId: string): TrickCategory {
  if (['sentada-bola'].includes(trickId)) return 'sit-down';
  if (['cabeca-altinha', 'peito-domina', 'toque-nuca', 'embaixada-ombro', 'joelho-peito'].includes(trickId)) return 'upper';
  if (['chapeu', 'lambreta', 'arco-iris', 'chapeu-costas', 'lambreta-dupla', 'arco-iris-duplo', 'caneta-lambreta', 'finalizacao-bicicleta'].includes(trickId)) return 'transicao';
  if (['pedalada', 'corte-seco', 'soleira', 'caneta', 'elastico', 'roleta'].some((k) => trickId.includes(k))) return 'ground';
  return 'lower';
}
/** Física semi-realista: peso/rotação/altura do toque por timing. */
export function ballTouchPhysics(params: { timingError: number; spin: number; power: number }): { heightM: number; rotationRps: number; stallQuality: number; label: string } {
  const heightM = Math.round((0.4 + params.power * 1.6 - params.timingError) * 100) / 100;
  const rotationRps = Math.round(Math.abs(params.spin) * 6 * 10) / 10;
  const stallQuality = Math.max(0, Math.min(100, Math.round(100 - params.timingError * 180)));
  return { heightM: Math.max(0.1, heightM), rotationRps, stallQuality, label: stallQuality >= 85 ? 'Stall perfeito: bola colada!' : stallQuality >= 60 ? 'Controle firme' : 'Bola escapando — equilibra!' };
}
export interface FreestyleJudge { dificuldade: number; controle: number; originalidade: number; execucao: number; total: number; }
export function judgeFreestyleRun(params: { tricks: number; distinct: number; categories: number; bestChain: number; drops: number }): FreestyleJudge {
  const dificuldade = Math.min(30, params.tricks * 2 + params.bestChain);
  const controle = Math.max(0, 30 - params.drops * 8);
  const originalidade = Math.min(25, params.distinct * 3 + params.categories * 3);
  const execucao = Math.min(15, params.bestChain * 2);
  return { dificuldade, controle, originalidade, execucao, total: dificuldade + controle + originalidade + execucao };
}
/** Barra Flow: enche com variedade/categoria nova; especial = câmera lenta + bônus. */
export function flowGain(params: { repeated: boolean; newCategory: boolean; onBeat: boolean }): number {
  return Math.round((params.repeated ? 3 : 10) + (params.newCategory ? 8 : 0) + (params.onBeat ? 6 : 0));
}
export const FLOW_SPECIAL = { seconds: 6, slowMotion: 0.45, pointsMultiplier: 2 } as const;
export const BATTLE_FORMATS = [
  { id: 'round-30s', name: 'Round relâmpago 30s', seconds: 30, rounds: 1 },
  { id: 'batalha-3min', name: 'Batalha 3min (3 rounds)', seconds: 60, rounds: 3 },
  { id: 'panna', name: 'Panna 1x1 — caneta é KO', seconds: 90, rounds: 1 },
] as const;
export const FREESTYLE_CAREER_STAGES = [
  { id: 'quadra-bairro', name: 'Quadra do bairro', icon: '🏘️', unlockShells: 0 },
  { id: 'praca-cidade', name: 'Praça da cidade', icon: '🌆', unlockShells: 6 },
  { id: 'galpao', name: 'Galpão underground', icon: '🏭', unlockShells: 12 },
  { id: 'arena-nacional', name: 'Arena nacional', icon: '🏟️', unlockShells: 20 },
  { id: 'mundial', name: 'Mundial de freestyle', icon: '🌍', unlockShells: 32 },
] as const;
export const FREESTYLE_SCENES = ['Quadra da comunidade', 'Laje da favela', 'Praia de Itapuã', 'Praça da cidade', 'Galpão', 'Arena'] as const;
export function pannaResult(canetaScored: boolean, goals: number, cpuGoals: number): { finished: boolean; won: boolean; label: string } {
  if (canetaScored) return { finished: true, won: true, label: 'PANNA! Caneta = KO imediato 😱' };
  if (goals >= 3 || cpuGoals >= 3) return { finished: true, won: goals > cpuGoals, label: goals > cpuGoals ? 'Vitória no Panna 1x1' : 'CPU levou o Panna' };
  return { finished: false, won: false, label: 'Panna rolando: caneta encerra na hora' };
}
export function replayShareText(nickname: string, score: number, judgeTotal: number): string {
  return `🎬 Replay em câmera lenta: ${nickname} fez ${score} pts no freestyle do Bola na Rede (juiz ${judgeTotal}/100). Da favela pro mundo! bolanarede.davirian.live/jogar`;
}

/** Nível curto estilo SkillTwins: 30s, meta fechada, sem sessão longa. */
export function shortLevel(seed: string, level = 1): { seconds: number; targetScore: number; label: string } {
  const lvl = Math.max(1, Math.min(10, level));
  return { seconds: 30, targetScore: 800 + lvl * 250, label: `Nível curto ${lvl} · 30s · meta ${800 + lvl * 250} pts` };
}
