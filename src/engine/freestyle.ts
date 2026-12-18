// ==============================================================================
// BOLA NA REDE — FREESTYLE / FUTEBOL ARTE (engine puro, determinístico)
// "Circuito da Praia": pista de cones/bonecos em cenário próprio inspirado
// na praia/rua de Salvador (Itapuã), conduzir driblando até o gol.
// Mecânica adaptada de jogos de freestyle mobile (joystick + skill, cadeia
// de truques, livro de truques) sem copiar arte, texto, nomes ou código.
// ==============================================================================

import { seededRng } from './momentPhysics';

export type FreestyleMode = 'circuito' | 'embaixadinha' | 'batalha' | 'x1' | 'x2';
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
];

export function unlockedTricks(shells: number): FreestyleTrick[] {
  return FREESTYLE_TRICKS.filter((t) => shells >= t.unlockShells);
}

export function trickForDirection(direction: SkillDirection, shells: number, fast: boolean): FreestyleTrick {
  const pool = unlockedTricks(shells).filter((t) => t.direction === direction);
  if (!pool.length) return FREESTYLE_TRICKS[0];
  // Gesto rápido usa o truque mais avançado desbloqueado naquela direção.
  const sorted = [...pool].sort((a, b) => a.points - b.points);
  return fast ? sorted[sorted.length - 1] : sorted[0];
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
}): TrickJudgement {
  const repeated = params.lastTrickId === params.trick.id;
  const chain = repeated ? Math.max(0, params.chain - 2) : params.chain + 1;
  const multiplier = chainMultiplier(chain);
  const skillBonus = 1 + Math.max(0, Math.min(50, params.dribbling - 50)) / 200;
  const nearBonus = params.nearDefender ? 1.5 : 1;
  const points = Math.round(params.trick.points * multiplier * skillBonus * nearBonus * (repeated ? 0.4 : 1));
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
  if (!finished) return score >= 1500 ? 1 : 0;
  if (score >= 4500) return 3;
  if (score >= 2500) return 2;
  return 1;
}

/** CPU da batalha 1x1: alvo determinístico por seed e nível. */
export function cpuBattleScore(seed: string, level = 1): number {
  const rng = seededRng(`freestyle-cpu-${seed}-${level}`);
  return Math.round(1800 + level * 350 + rng() * 900);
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
  rewardEligible: boolean;
}

export const FREESTYLE_REWARD_SCORE = 2000;
export const FREESTYLE_REWARD_CHAIN = 6;

export function finishFreestyle(params: {
  sessionId: string;
  mode: FreestyleMode;
  score: number;
  bestChain: number;
  tricks: number;
  finished: boolean;
  cpuScore?: number;
}): FreestyleResult {
  const shells = shellsForScore(params.score, params.finished);
  return {
    ...params,
    shells,
    wonBattle: params.mode === 'batalha' ? params.score > (params.cpuScore ?? Infinity) : undefined,
    rewardEligible: params.score >= FREESTYLE_REWARD_SCORE || params.bestChain >= FREESTYLE_REWARD_CHAIN || ((params.mode === 'x1' || params.mode === 'x2') && params.finished),
  };
}

/** Ranking de estilo local (honesto: CPU nomeada, não PvP online). */
export function styleRanking(playerScore: number, seed: string): { name: string; score: number; you?: boolean }[] {
  const rng = seededRng(`freestyle-ranking-${seed}`);
  const rivals = ['Rei da Areia (CPU)', 'Moleque do Calçadão (CPU)', 'Rainha da Lambreta (CPU)', 'Capitão da Pelada (CPU)']
    .map((name) => ({ name, score: Math.round(1200 + rng() * 4200) }));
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
export function duelShotChance(params: { dribbling: number; chain: number; lastTrickId: string | null; mode: 'x1' | 'x2' }): number {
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
