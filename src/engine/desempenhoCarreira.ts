// ==============================================================================
// BOLA NA REDE: DESEMPENHO → CARREIRA (src/engine/desempenhoCarreira.ts)
// Resultado de minigame/treino/altinha/arena gera ganho tangível na carreira
// — atributo específico do modo + moral/reputação — e não só moeda/concha.
// Anti-farm em duas travas que já existiam e continuam mandando:
//  1) recompensa de freestyle/arena só 1x por semana (gate na store);
//  2) ganho de atributo sai do pool semanal de treino (TRAINING_WEEKLY_
//     GAIN_LIMIT = 3, fração pequena via applyTrainingGain) — desempenho
//     excelente NÃO cria ganho extra fora do pool, só moral/reputação.
// Lógica pura e testável; a store aplica.
// ==============================================================================

export type PerformanceTier = 'fraco' | 'bom' | 'excelente';

export interface ModeCareerFocus {
  /** Chave aceita por applyMinigameResult (TRAINING_SKILL_TO_ATTRIBUTE). */
  trainingSkill: string;
  /** Atributo que o jogador vê subir. */
  attributeLabel: string;
  /** O que o modo treina, em linguagem de jogo. */
  focusLabel: string;
}

/** Cada modo treina o fundamento que ele realmente exercita. */
export const MODE_CAREER_FOCUS: Record<string, ModeCareerFocus> = {
  altinha: { trainingSkill: 'controle', attributeLabel: 'Drible', focusLabel: 'controle de bola da altinha' },
  embaixadinha: { trainingSkill: 'controle', attributeLabel: 'Drible', focusLabel: 'controle de bola' },
  equilibrio: { trainingSkill: 'equilibrio', attributeLabel: 'Posicionamento', focusLabel: 'equilíbrio e postura' },
  circuito: { trainingSkill: 'pace', attributeLabel: 'Velocidade', focusLabel: 'condução em velocidade' },
  batalha: { trainingSkill: 'dribbling', attributeLabel: 'Drible', focusLabel: 'drible de batalha' },
  x1: { trainingSkill: 'dribbling', attributeLabel: 'Drible', focusLabel: 'drible no X1' },
  panna: { trainingSkill: 'dribbling', attributeLabel: 'Drible', focusLabel: 'caneta e drible curto' },
  x2: { trainingSkill: 'passing', attributeLabel: 'Passe', focusLabel: 'passe e tabela no X2' },
  rua: { trainingSkill: 'passing', attributeLabel: 'Passe', focusLabel: 'jogo coletivo da rua' },
  torneio: { trainingSkill: 'dribbling', attributeLabel: 'Drible', focusLabel: 'repertório de freestyle' },
  arena: { trainingSkill: 'dribbling', attributeLabel: 'Drible', focusLabel: 'drible sob pressão da Arena' },
};

export function modeCareerFocus(mode?: string): ModeCareerFocus {
  return (mode && MODE_CAREER_FOCUS[mode]) || MODE_CAREER_FOCUS.torneio;
}

export interface FreestyleCareerReward {
  tier: PerformanceTier;
  /** Bateu o limiar da recompensa semanal (atributo + reputação). */
  eligible: boolean;
  trainingSkill: string;
  attributeLabel: string;
  focusLabel: string;
  /** Moral EXTRA além do +2 do treino; só no excelente, 1x/semana. */
  moraleExtra: number;
  reputation: number;
}

/**
 * Classifica a sessão de freestyle/altinha e diz o ganho de carreira.
 * `rewardScore` é o limiar já ajustado pela divisão (economyRules).
 * Vencer duelo (x1/x2/rua/panna/batalha) também qualifica: ganhar do CPU
 * com score modesto ainda é desempenho, não só farm de pontos.
 */
export function freestyleCareerReward(input: {
  mode?: string;
  score: number;
  bestChain: number;
  won?: boolean;
  rewardScore: number;
  rewardChain: number;
}): FreestyleCareerReward {
  const focus = modeCareerFocus(input.mode);
  const score = Math.max(0, Math.floor(input.score) || 0);
  const chain = Math.max(0, Math.floor(input.bestChain) || 0);
  const rewardScore = Math.max(1, Math.floor(input.rewardScore) || 1);
  const eligible = score >= rewardScore || chain >= input.rewardChain || Boolean(input.won);
  const excellent = score >= Math.round(rewardScore * 1.6)
    || chain >= input.rewardChain * 2
    || (Boolean(input.won) && score >= rewardScore);
  const tier: PerformanceTier = !eligible ? 'fraco' : excellent ? 'excelente' : 'bom';
  return {
    tier,
    eligible,
    trainingSkill: focus.trainingSkill,
    attributeLabel: focus.attributeLabel,
    focusLabel: focus.focusLabel,
    moraleExtra: tier === 'excelente' ? 3 : 0,
    reputation: eligible ? 1 : 0,
  };
}

export interface ArenaCareerTraining {
  /** Vitória paga da semana no Modo Jogador treina atributo do pool. */
  trains: boolean;
  trainingSkill: string;
  attributeLabel: string;
  /** Moral extra por sequência; dentro do teto semanal da Arena. */
  moraleExtra: number;
}

/**
 * Arena X1 (Modo Jogador): vitória dentro do teto semanal (3 premiações)
 * também treina Drible pelo pool semanal de treino — não é só moeda+moral.
 * Fora do teto ou no Modo Treinador, nada de atributo (confiança já paga).
 */
export function arenaCareerTraining(input: {
  result: 'win' | 'draw' | 'loss';
  mode: 'player' | 'manager';
  rewardsThisWeek: number;
  winStreak: number;
}): ArenaCareerTraining {
  const focus = modeCareerFocus('arena');
  const trains = input.result === 'win' && input.mode === 'player' && input.rewardsThisWeek < 3;
  return {
    trains,
    trainingSkill: focus.trainingSkill,
    attributeLabel: focus.attributeLabel,
    moraleExtra: trains && input.winStreak >= 3 ? 2 : 0,
  };
}
