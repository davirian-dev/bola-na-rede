// ==============================================================================
// BOLA NA REDE: CARREIRA - PACOTES POR POSIÇÃO (src/engine/positionPacks.ts)
// Jogar de goleiro sente diferente de jogar de centroavante: cada posição tem
// arquétipo, atributos-chave, treino recomendado (com bônus real), objetivos,
// estatísticas próprias, lances decisivos, prêmio de temporada e comemoração.
// Trocar de posição é possível, mas cobra adaptação (energia/moral/semanas).
// Save compatível: campos novos são opcionais e derivados quando ausentes.
// ==============================================================================

import {
  MatchObjective,
  PlayerAttributes,
  PlayerCareerProfile,
  Position,
  TrainingFocus,
} from '@/types/game';
import { calculatePositionPenalty } from '@/engine/positionEngine';

export type PositionGroup =
  | 'goleiro'
  | 'defensor'
  | 'lateral'
  | 'volante'
  | 'meia'
  | 'ponta'
  | 'atacante';

export type AttributeKey = keyof PlayerAttributes;

/** Estatísticas próprias da posição (temporada/carreira acumuladas no save). */
export interface PositionSeasonStats {
  saves: number;          // defesas (GOL)
  cleanSheets: number;    // jogos sem sofrer gol (GOL/defesa)
  tackles: number;        // desarmes (defesa/volante)
  interceptions: number;  // interceptações
  aerialDuels: number;    // duelos aéreos vencidos (ZAG/ATA)
  keyPasses: number;      // passes que viram chance (meia/lateral/ponta)
  crosses: number;        // cruzamentos certos (lateral/ponta)
  dribbles: number;       // dribles certos (ponta/meia)
  chancesCreated: number; // chances criadas
  shotsOnTarget: number;  // chutes no alvo (atacante/ponta)
  goals: number;
  assists: number;
  matches: number;
}

export const emptyPositionStats = (): PositionSeasonStats => ({
  saves: 0, cleanSheets: 0, tackles: 0, interceptions: 0, aerialDuels: 0,
  keyPasses: 0, crosses: 0, dribbles: 0, chancesCreated: 0,
  shotsOnTarget: 0, goals: 0, assists: 0, matches: 0,
});

export interface PositionPack {
  position: Position;
  group: PositionGroup;
  label: string;
  archetype: string;
  icon: string;
  description: string;
  /** Atributos que definem a posição (1º = principal). */
  keyAttributes: AttributeKey[];
  /** Foco de treino recomendado — treinar nele rende +15% de ganho. */
  recommendedFocus: Exclude<TrainingFocus, 'rest'>;
  /** Objetivos secundários do cartão de jogo importante, na ordem do pacote. */
  objectives: MatchObjective[];
  /** Estatísticas exibidas na ficha, na ordem de importância. */
  statLabels: { key: keyof PositionSeasonStats; label: string }[];
  /** Lances decisivos típicos da posição (menu do momento decisivo). */
  decisiveMoments: string[];
  /** Tipos do lance decisivo recomendados (ids de momentPhysics). */
  momentTypeIds: string[];
  /** Prêmio de temporada da posição e como ele é medido. */
  award: { name: string; metricLabel: string };
  /** Comemoração sugerida (id de CELEBRATIONS em freestyle.ts). */
  celebrationId: string;
  celebrationLabel: string;
}

const obj = (id: string, kind: MatchObjective['kind'], label: string, target?: number): MatchObjective =>
  ({ id, kind, label, target });

export const POSITION_PACKS: Record<Position, PositionPack> = {
  GOL: {
    position: 'GOL', group: 'goleiro', label: 'Goleiro', archetype: 'Paredão', icon: '🧤',
    description: 'Última linha: reflexo, saída de gol e reposição. Jogo sem sofrer gol é o teu gol.',
    keyAttributes: ['elasticity', 'positioning', 'defending', 'jumping'],
    recommendedFocus: 'defending',
    objectives: [
      obj('clean', 'clean_sheet', 'Sair sem sofrer gol'),
      obj('rating', 'rating', 'Terminar com nota 7,5 ou mais', 7.5),
      obj('not_lose', 'not_lose', 'Segurar o resultado até o apito'),
    ],
    statLabels: [
      { key: 'saves', label: 'Defesas' },
      { key: 'cleanSheets', label: 'Jogos sem sofrer gol' },
      { key: 'matches', label: 'Jogos' },
    ],
    decisiveMoments: ['Defesa de reflexo', 'Saída em cruzamento', 'Pênalti contra', 'Reposição desenhada'],
    momentTypeIds: ['lancamento', 'curto'],
    award: { name: 'Luva de Ouro', metricLabel: 'defesas + jogos sem sofrer gol' },
    celebrationId: 'mao-na-orelha', celebrationLabel: 'Mão na orelha pra torcida',
  },
  ZAG: {
    position: 'ZAG', group: 'defensor', label: 'Zagueiro', archetype: 'Xerife da área', icon: '🧱',
    description: 'Comanda a linha, ganha no alto e sai jogando. Atacante não passa.',
    keyAttributes: ['defending', 'tackling', 'heading', 'positioning'],
    recommendedFocus: 'defending',
    objectives: [
      obj('clean', 'clean_sheet', 'Sair sem sofrer gol'),
      obj('rating', 'rating', 'Terminar com nota 7,0 ou mais', 7),
      obj('score', 'score_goal', 'Subir no escanteio e balançar as redes'),
    ],
    statLabels: [
      { key: 'tackles', label: 'Desarmes' },
      { key: 'interceptions', label: 'Interceptações' },
      { key: 'aerialDuels', label: 'Duelos aéreos vencidos' },
      { key: 'cleanSheets', label: 'Jogos sem sofrer gol' },
    ],
    decisiveMoments: ['Desarme 1x1', 'Duelo aéreo', 'Interceptação', 'Bloqueio de chute'],
    momentTypeIds: ['cabeceio', 'lancamento', 'curto'],
    award: { name: 'Muralha do Ano', metricLabel: 'desarmes + interceptações + jogos sem sofrer gol' },
    celebrationId: 'braco-pro-alto', celebrationLabel: 'Braço pro alto',
  },
  LD: {
    position: 'LD', group: 'lateral', label: 'Lateral Direito', archetype: 'Motor do corredor', icon: '🏃',
    description: 'Sobe e desce o corredor: marca, apoia e cruza. Fôlego é atributo.',
    keyAttributes: ['pace', 'crossing', 'tackling', 'dribbling'],
    recommendedFocus: 'pace',
    objectives: [
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
      obj('clean', 'clean_sheet', 'Sair sem sofrer gol'),
      obj('rating', 'rating', 'Terminar com nota 7,0 ou mais', 7),
    ],
    statLabels: [
      { key: 'crosses', label: 'Cruzamentos certos' },
      { key: 'assists', label: 'Assistências' },
      { key: 'tackles', label: 'Desarmes' },
      { key: 'keyPasses', label: 'Passes pra chance' },
    ],
    decisiveMoments: ['Cruzamento na área', 'Ultrapassagem e passe', 'Desarme no corredor', 'Tabela com o ponta'],
    momentTypeIds: ['cruzamento', 'tabela', 'escanteio'],
    award: { name: 'Lateral do Ano', metricLabel: 'cruzamentos + assistências + desarmes' },
    celebrationId: 'aviao', celebrationLabel: 'Aviãozinho pelo corredor',
  },
  LE: {
    position: 'LE', group: 'lateral', label: 'Lateral Esquerdo', archetype: 'Motor do corredor', icon: '🏃',
    description: 'Sobe e desce o corredor: marca, apoia e cruza. Fôlego é atributo.',
    keyAttributes: ['pace', 'crossing', 'tackling', 'dribbling'],
    recommendedFocus: 'pace',
    objectives: [
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
      obj('clean', 'clean_sheet', 'Sair sem sofrer gol'),
      obj('rating', 'rating', 'Terminar com nota 7,0 ou mais', 7),
    ],
    statLabels: [
      { key: 'crosses', label: 'Cruzamentos certos' },
      { key: 'assists', label: 'Assistências' },
      { key: 'tackles', label: 'Desarmes' },
      { key: 'keyPasses', label: 'Passes pra chance' },
    ],
    decisiveMoments: ['Cruzamento na área', 'Ultrapassagem e passe', 'Desarme no corredor', 'Tabela com o ponta'],
    momentTypeIds: ['cruzamento', 'tabela', 'escanteio'],
    award: { name: 'Lateral do Ano', metricLabel: 'cruzamentos + assistências + desarmes' },
    celebrationId: 'aviao', celebrationLabel: 'Aviãozinho pelo corredor',
  },
  VOL: {
    position: 'VOL', group: 'volante', label: 'Volante', archetype: 'Cão de guarda', icon: '🐺',
    description: 'Protege a zaga, rouba e distribui. O time respira por ti.',
    keyAttributes: ['tackling', 'defending', 'passing', 'positioning'],
    recommendedFocus: 'defending',
    objectives: [
      obj('clean', 'clean_sheet', 'Sair sem sofrer gol'),
      obj('rating', 'rating', 'Terminar com nota 7,0 ou mais', 7),
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
    ],
    statLabels: [
      { key: 'tackles', label: 'Desarmes' },
      { key: 'interceptions', label: 'Interceptações' },
      { key: 'keyPasses', label: 'Passes pra chance' },
      { key: 'cleanSheets', label: 'Jogos sem sofrer gol' },
    ],
    decisiveMoments: ['Interceptação', 'Desarme 1x1', 'Saída de bola sob pressão', 'Lançamento pro contra-ataque'],
    momentTypeIds: ['lancamento', 'curto', 'enfiado'],
    award: { name: 'Volante do Ano', metricLabel: 'desarmes + interceptações' },
    celebrationId: 'braco-pro-alto', celebrationLabel: 'Braço pro alto',
  },
  MC: {
    position: 'MC', group: 'meia', label: 'Meia Central', archetype: 'Motor do meio', icon: '⚙️',
    description: 'Liga defesa e ataque: gira, passa e chega de trás pra chutar.',
    keyAttributes: ['passing', 'playmaker', 'dribbling', 'shooting'],
    recommendedFocus: 'passing',
    objectives: [
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
      obj('rating', 'rating', 'Terminar com nota 7,5 ou mais', 7.5),
      obj('score', 'score_goal', 'Chegar de trás e balançar as redes'),
    ],
    statLabels: [
      { key: 'keyPasses', label: 'Passes pra chance' },
      { key: 'assists', label: 'Assistências' },
      { key: 'chancesCreated', label: 'Chances criadas' },
      { key: 'goals', label: 'Gols' },
    ],
    decisiveMoments: ['Passe enfiado', 'Chute de fora', 'Virada de jogo', 'Tabela no meio'],
    momentTypeIds: ['enfiado', 'forte', 'tabela'],
    award: { name: 'Maestro do Ano', metricLabel: 'passes pra chance + assistências' },
    celebrationId: 'danca-ombros', celebrationLabel: 'Dança dos ombros',
  },
  MEI: {
    position: 'MEI', group: 'meia', label: 'Meia Armador', archetype: 'Camisa 10', icon: '🪄',
    description: 'O cérebro: último passe, falta venenosa e gol de placa.',
    keyAttributes: ['playmaker', 'passing', 'dribbling', 'finishing'],
    recommendedFocus: 'passing',
    objectives: [
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
      obj('score', 'score_goal', 'Balançar as redes'),
      obj('rating', 'rating', 'Terminar com nota 7,5 ou mais', 7.5),
    ],
    statLabels: [
      { key: 'assists', label: 'Assistências' },
      { key: 'chancesCreated', label: 'Chances criadas' },
      { key: 'keyPasses', label: 'Passes pra chance' },
      { key: 'goals', label: 'Gols' },
    ],
    decisiveMoments: ['Passe enfiado', 'Falta direta', 'Chute colocado', 'De letra pro companheiro'],
    momentTypeIds: ['enfiado', 'falta', 'letra', 'colocado'],
    award: { name: 'Camisa 10 do Ano', metricLabel: 'assistências + chances criadas' },
    celebrationId: 'meditar', celebrationLabel: 'Sentar e meditar',
  },
  PD: {
    position: 'PD', group: 'ponta', label: 'Ponta Direita', archetype: 'Raio do lado direito', icon: '⚡',
    description: 'Um contra um, fundo e cruzamento ou corte pra dentro e chute.',
    keyAttributes: ['pace', 'dribbling', 'crossing', 'finishing'],
    recommendedFocus: 'pace',
    objectives: [
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
      obj('score', 'score_goal', 'Cortar pra dentro e balançar as redes'),
      obj('rating', 'rating', 'Terminar com nota 7,5 ou mais', 7.5),
    ],
    statLabels: [
      { key: 'dribbles', label: 'Dribles certos' },
      { key: 'assists', label: 'Assistências' },
      { key: 'crosses', label: 'Cruzamentos certos' },
      { key: 'goals', label: 'Gols' },
    ],
    decisiveMoments: ['Drible no lateral', 'Cruzamento na área', 'Corte pra dentro e chute', 'Enfiada nas costas'],
    momentTypeIds: ['cruzamento', 'trivela', 'colocado'],
    award: { name: 'Ponta do Ano', metricLabel: 'dribles + assistências + gols' },
    celebrationId: 'passinho', celebrationLabel: 'Passinho da quebrada',
  },
  PE: {
    position: 'PE', group: 'ponta', label: 'Ponta Esquerda', archetype: 'Raio do lado esquerdo', icon: '⚡',
    description: 'Um contra um, fundo e cruzamento ou corte pra dentro e chute.',
    keyAttributes: ['pace', 'dribbling', 'crossing', 'finishing'],
    recommendedFocus: 'pace',
    objectives: [
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
      obj('score', 'score_goal', 'Cortar pra dentro e balançar as redes'),
      obj('rating', 'rating', 'Terminar com nota 7,5 ou mais', 7.5),
    ],
    statLabels: [
      { key: 'dribbles', label: 'Dribles certos' },
      { key: 'assists', label: 'Assistências' },
      { key: 'crosses', label: 'Cruzamentos certos' },
      { key: 'goals', label: 'Gols' },
    ],
    decisiveMoments: ['Drible no lateral', 'Cruzamento na área', 'Corte pra dentro e chute', 'Enfiada nas costas'],
    momentTypeIds: ['cruzamento', 'trivela', 'colocado'],
    award: { name: 'Ponta do Ano', metricLabel: 'dribles + assistências + gols' },
    celebrationId: 'samba-no-pe', celebrationLabel: 'Samba no pé',
  },
  ATA: {
    position: 'ATA', group: 'atacante', label: 'Centroavante', archetype: 'Matador', icon: '🎯',
    description: 'Vive de gol: posicionamento, frieza e presença de área.',
    keyAttributes: ['finishing', 'attacking', 'heading', 'shooting'],
    recommendedFocus: 'finishing',
    objectives: [
      obj('score', 'score_goal', 'Balançar as redes'),
      obj('goal_part', 'goal_participation', 'Participar de um gol (gol ou assistência)'),
      obj('rating', 'rating', 'Terminar com nota 7,5 ou mais', 7.5),
    ],
    statLabels: [
      { key: 'goals', label: 'Gols' },
      { key: 'shotsOnTarget', label: 'Chutes no alvo' },
      { key: 'aerialDuels', label: 'Duelos aéreos vencidos' },
      { key: 'assists', label: 'Assistências' },
    ],
    decisiveMoments: ['Chute colocado', 'Cabeceio', 'Pênalti', 'Voleio / bicicleta'],
    momentTypeIds: ['colocado', 'cabeceio', 'penalti', 'primeira'],
    award: { name: 'Artilheiro do Ano', metricLabel: 'gols + chutes no alvo' },
    celebrationId: 'deslize-joelhos', celebrationLabel: 'Deslize de joelhos',
  },
};

export function packFor(position: Position): PositionPack {
  return POSITION_PACKS[position] || POSITION_PACKS.ATA;
}

/** Bônus de treino: foco recomendado do pacote rende 15% a mais. */
export function trainingFocusMultiplier(position: Position, focus: TrainingFocus): number {
  if (focus === 'rest') return 1;
  return packFor(position).recommendedFocus === focus ? 1.15 : 1;
}

/**
 * Acumula estatísticas da posição a partir de um jogo real do usuário.
 * Determinístico pela nota/atributos (sem sorteio): defensor bom desarma mais,
 * goleiro defende conforme chutes sofridos, ponta dribla conforme nota.
 */
export function accumulatePositionStats(
  current: PositionSeasonStats | undefined,
  params: {
    position: Position;
    rating?: number;
    goals: number;
    assists: number;
    oppGoals: number;
    attributes?: Partial<PlayerAttributes>;
  },
): PositionSeasonStats {
  const s = { ...emptyPositionStats(), ...(current || {}) };
  const rating = params.rating ?? 6.5;
  const quality = Math.max(0, Math.min(1.4, (rating - 5) / 3)); // 0..1,4
  const attr = (k: AttributeKey, fallback = 60) => (params.attributes?.[k] as number) || fallback;
  const group = packFor(params.position).group;

  s.matches += 1;
  s.goals += params.goals;
  s.assists += params.assists;
  if (params.oppGoals === 0) s.cleanSheets += 1;

  if (group === 'goleiro') {
    s.saves += Math.max(0, Math.round((2 + params.oppGoals * 1.5 + quality * 3) * (attr('elasticity') / 70)));
  }
  if (group === 'defensor' || group === 'lateral' || group === 'volante') {
    s.tackles += Math.round((1.5 + quality * 3) * (attr('tackling') / 65));
    s.interceptions += Math.round((1 + quality * 2.5) * (attr('positioning') / 65));
  }
  if (group === 'defensor' || group === 'atacante') {
    s.aerialDuels += Math.round((1 + quality * 2.5) * (attr('heading') / 65));
  }
  if (group === 'lateral' || group === 'ponta') {
    s.crosses += Math.round((1 + quality * 3) * (attr('crossing') / 65)) + params.assists;
  }
  if (group === 'meia' || group === 'lateral' || group === 'ponta') {
    s.keyPasses += Math.round((0.5 + quality * 2.5) * (attr('passing') / 65)) + params.assists;
    s.chancesCreated += Math.round(quality * 2 * (attr('playmaker') / 65)) + params.assists;
  }
  if (group === 'ponta' || group === 'meia') {
    s.dribbles += Math.round((1 + quality * 3.5) * (attr('dribbling') / 65));
  }
  if (group === 'atacante' || group === 'ponta') {
    s.shotsOnTarget += params.goals + Math.round(quality * 2 * (attr('finishing') / 65));
  }
  return s;
}

/** Pontuação do prêmio da posição (entra na votação de fim de temporada). */
export function positionAwardScore(
  position: Position,
  stats: PositionSeasonStats | undefined,
  profile: Pick<PlayerCareerProfile, 'stats' | 'overall' | 'reputation'>,
): { score: number; statsLabel: string } {
  const s = { ...emptyPositionStats(), ...(stats || {}) };
  // Save antigo sem positionStats: deriva do que existe (gols/assist/nota).
  if (!stats) {
    s.goals = profile.stats.goals;
    s.assists = profile.stats.assists;
    s.cleanSheets = profile.stats.cleanSheets || 0;
    s.matches = profile.stats.matchesPlayed;
  }
  const group = packFor(position).group;
  let metric = 0;
  let label = '';
  switch (group) {
    case 'goleiro':
      metric = s.saves * 0.45 + s.cleanSheets * 3.5;
      label = `${s.saves} defesas · ${s.cleanSheets} jogos sem sofrer gol · Nota ${profile.stats.averageRating}`;
      break;
    case 'defensor':
      metric = s.tackles * 0.42 + s.interceptions * 0.5 + s.cleanSheets * 3 + s.goals * 3.5;
      label = `${s.tackles} desarmes · ${s.interceptions} interceptações · ${s.cleanSheets} jogos sem sofrer gol`;
      break;
    case 'lateral':
      metric = s.crosses * 0.45 + s.assists * 2.8 + s.tackles * 0.3 + s.goals * 3.5;
      label = `${s.crosses} cruzamentos certos · ${s.assists} assistências · ${s.tackles} desarmes`;
      break;
    case 'volante':
      metric = s.tackles * 0.45 + s.interceptions * 0.55 + s.cleanSheets * 2.4 + s.assists * 2.8;
      label = `${s.tackles} desarmes · ${s.interceptions} interceptações · Nota ${profile.stats.averageRating}`;
      break;
    case 'meia':
      metric = s.assists * 2.8 + s.chancesCreated * 0.85 + s.keyPasses * 0.55 + s.goals * 3.5;
      label = `${s.assists} assistências · ${s.chancesCreated} chances criadas · ${s.goals} gols`;
      break;
    case 'ponta':
      metric = s.dribbles * 0.42 + s.assists * 2.8 + s.goals * 3.5 + s.crosses * 0.4;
      label = `${s.dribbles} dribles certos · ${s.goals} gols · ${s.assists} assistências`;
      break;
    default:
      metric = s.goals * 3.5 + s.shotsOnTarget * 0.35 + s.assists * 2.8;
      label = `${s.goals} gols · ${s.shotsOnTarget} chutes no alvo · ${s.assists} assistências`;
  }
  const score = Math.round(
    metric + profile.stats.averageRating * 9 + profile.overall * 0.45 + profile.reputation * 0.3,
  );
  return { score, statsLabel: label };
}

export interface PositionSwitchCost {
  allowed: boolean;
  reason?: string;
  /** Penalidade de overall enquanto adapta (0 se já domina a posição). */
  overallPenalty: number;
  energyCost: number;
  moraleCost: number;
  reputationCost: number;
  /** Semanas até dominar (adaptabilidade sobe ~20%/semana treinando). */
  adaptationWeeks: number;
  label: string;
}

/**
 * Custo de trocar a posição principal. Posição irmã é barata; atravessar o
 * campo (atacante virar zagueiro, linha virar goleiro) cobra caro e demora.
 * Quem já domina a posição (secundária/adaptabilidade 100) troca de graça.
 */
export function positionSwitchCost(
  profile: Pick<PlayerCareerProfile, 'position' | 'overall' | 'secondaryPositions' | 'positionAdaptability'>,
  target: Position,
): PositionSwitchCost {
  if (target === profile.position) {
    return { allowed: false, reason: 'Já é a tua posição principal.', overallPenalty: 0, energyCost: 0, moraleCost: 0, reputationCost: 0, adaptationWeeks: 0, label: 'Posição atual' };
  }
  const mastered = (profile.secondaryPositions || []).includes(target)
    || (profile.positionAdaptability?.[target] || 0) >= 100;
  if (mastered) {
    return { allowed: true, overallPenalty: 0, energyCost: 5, moraleCost: 0, reputationCost: 0, adaptationWeeks: 0, label: 'Posição já dominada — troca livre' };
  }
  const penalty = calculatePositionPenalty(
    profile.position, target, profile.overall,
    profile.secondaryPositions, profile.positionAdaptability,
  ).penalty;
  const adaptationWeeks = penalty >= 25 ? 8 : penalty >= 10 ? 5 : penalty >= 5 ? 3 : 2;
  return {
    allowed: true,
    overallPenalty: penalty,
    energyCost: Math.min(35, 8 + penalty),
    moraleCost: Math.min(12, Math.round(penalty / 2)),
    reputationCost: penalty >= 16 ? 4 : penalty >= 8 ? 2 : 0,
    adaptationWeeks,
    label: `Adaptação de ~${adaptationWeeks} semanas · -${penalty} de overall até dominar`,
  };
}

/**
 * Aplica a troca de posição principal no perfil (puro, sem mutar o original).
 * A posição antiga vira secundária dominada (não se desaprende), a nova entra
 * em treino de adaptação e o foco de treino passa a ser o recomendado do pacote.
 */
export function applyPositionSwitch(
  profile: PlayerCareerProfile,
  target: Position,
): { profile: PlayerCareerProfile; cost: PositionSwitchCost } {
  const cost = positionSwitchCost(profile, target);
  if (!cost.allowed) return { profile, cost };
  const secondary = new Set<Position>(profile.secondaryPositions || []);
  secondary.add(profile.position);
  secondary.delete(target);
  const adaptability = { ...(profile.positionAdaptability || {}) };
  if (cost.adaptationWeeks > 0 && (adaptability[target] || 0) < 100) {
    adaptability[target] = adaptability[target] || 0;
  }
  return {
    cost,
    profile: {
      ...profile,
      position: target,
      secondaryPositions: [...secondary],
      positionAdaptability: adaptability,
      trainingPosition: cost.adaptationWeeks > 0 ? target : undefined,
      trainingFocus: packFor(target).recommendedFocus,
      energy: Math.max(5, profile.energy - cost.energyCost),
      morale: Math.max(0, profile.morale - cost.moraleCost),
      reputation: Math.max(0, profile.reputation - cost.reputationCost),
      positionStats: profile.positionStats || emptyPositionStats(),
      positionHistory: [
        ...(profile.positionHistory || []),
        { position: target, fromPosition: profile.position },
      ],
    },
  };
}
