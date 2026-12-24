// Parâmetros editáveis dos visuais da partida (lote movimento 23/12/2026).
//
// Dados de balanceamento/aparência ficam AQUI, num lugar só — ajustar bloco,
// pressão, contenção, atrito da chuva, torcida ou cutscene é mexer neste
// arquivo, não caçar número hardcoded espalhado pelos componentes.

export const MATCH_VISUAL_CONFIG = {
  /** Bloco do time deslocando conforme a bola. */
  block: {
    shiftXFactor: 0.3,
    shiftXMax: 36,
    shiftYFactor: 0.2,
    shiftYMax: 15,
    goalkeeperShiftFactor: 0.12,
    goalkeeperYFactor: 0.32,
    goalkeeperYMax: 22,
  },
  /** Pressão na bola + contenção (jockey) do defensor mais próximo. */
  pressure: {
    pressCount: 3,
    /** Mistura alvo→bola por ordem de proximidade (1º, 2º, 3º). */
    blendByRank: [0.85, 0.66, 0.48],
    ringBase: 11,
    ringStep: 7,
    /**
     * Contenção: o mais próximo NÃO dá bote seco — acompanha de lado, entre
     * a bola e o próprio gol, a esta distância, balançando lateralmente
     * (jockey) até o segundo defensor fechar a linha de passe.
     */
    containDistance: 17,
    containShufflePx: 4.5,
    containShuffleHz: 1.6,
  },
  spacing: {
    minDistance: 13,
    margin: 12,
  },
  movement: {
    outfieldMaxSpeed: 58,
    goalkeeperMaxSpeed: 34,
    /** Histerese da troca pro jogador mais perto da bola (px). */
    switchHysteresis: 18,
  },
  kickoff: {
    lockMs: 1200,
  },
  ball: {
    radius: 7,
    outlineWidth: 2,
    outlineColor: '#111827',
    fillColor: '#ffffff',
    highlightRadius: 2.2,
    shadowOffsetY: 4.5,
    trailLength: 8,
    /** Suavização do deslize por clima: chuva = menos atrito, bola corre. */
    dampByWeather: {
      sunny: 0.08,
      rainy: 0.045,
      snowy: 0.12,
      windy: 0.07,
    } as Record<string, number>,
  },
  /** Torcida instanciada (pontinhos) — qualidade governa a quantidade. */
  crowd: {
    dotsByQuality: {
      basico: 90,
      equilibrado: 180,
      alto: 320,
      ultra: 480,
      auto: 180,
    } as Record<string, number>,
    dotSize: 2,
    bandHeight: 8,
  },
  /** Cutscene curta de gol: aparece, não pausa o jogo, toque pula. */
  goalCutscene: {
    durationMs: 1600,
  },
  /** IA x IA rápida pra balancear (harness). */
  aiVsAi: {
    baseChancePerMinute: 0.021,
    strengthSwing: 0.0016,
    homeAdvantage: 0.12,
  },
} as const;

export type MatchVisualConfig = typeof MATCH_VISUAL_CONFIG;
