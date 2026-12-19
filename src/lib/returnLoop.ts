// ==============================================================================
// BOLA NA REDE: CARREIRA - VOLTAR AMANHÃ (objetivo curto + sequência de dias)
// Sem push fingido: o objetivo sai do estado real da carreira (próximo jogo /
// treino da semana) e a sequência só conta dias em que a pessoa abriu o jogo
// neste aparelho. A recompensa (pedido do Davi) só sai com objetivo cumprido
// de verdade hoje — jogou partida ou treinou — 1x por dia neste aparelho,
// valendo pra todos os slots: trocar de carreira não farma de novo.
// ==============================================================================

export interface ObjectiveBaseline {
  /** Carreira dona da foto do dia (trocar de slot recaptura, não herda). */
  profileKey: string;
  seasonYear: number;
  week: number;
  matchesPlayed: number;
  trainingGainsThisWeek: number;
}

export interface ReturnLoopState {
  /** Dia local YYYY-MM-DD da última visita. */
  day: string;
  /** Dias seguidos abrindo o jogo (inclui hoje). */
  streak: number;
  /** Dia da última recompensa resgatada (anti-farm: 1x/dia no aparelho). */
  claimedDay?: string;
  /** Foto do estado na primeira visita do dia, pra provar objetivo cumprido. */
  baseline?: ObjectiveBaseline;
}

/** Chave do dia no fuso do aparelho (não UTC: virada é meia-noite local). */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dayDiff(fromKey: string, toKey: string): number {
  const from = Date.parse(`${fromKey}T12:00:00`);
  const to = Date.parse(`${toKey}T12:00:00`);
  if (Number.isNaN(from) || Number.isNaN(to)) return Number.NaN;
  return Math.round((to - from) / 86_400_000);
}

/** Atualiza a sequência pra visita de hoje. Mesmo dia não soma de novo. */
export function nextReturnLoop(prev: ReturnLoopState | null, today: Date): ReturnLoopState {
  const todayKey = dayKey(today);
  if (!prev || !prev.day) return { day: todayKey, streak: 1 };
  const diff = dayDiff(prev.day, todayKey);
  if (diff === 0) {
    return { day: todayKey, streak: Math.max(1, prev.streak || 1), claimedDay: prev.claimedDay, baseline: prev.baseline };
  }
  // Dia novo: foto do objetivo recaptura; claimedDay fica pra travar o 1x/dia.
  if (diff === 1) return { day: todayKey, streak: Math.max(1, prev.streak || 1) + 1, claimedDay: prev.claimedDay };
  // Faltou um dia (ou relógio voltou): recomeça sem punição além da contagem.
  return { day: todayKey, streak: 1, claimedDay: prev.claimedDay };
}

export interface DailyReward {
  money: number;
  morale: number;
  energy: number;
}

/**
 * Recompensa balanceada: base pequena perto do salário da Série D
 * (R$1.200/sem) e das missões (R$2–6 mil), bônus de sequência com teto
 * no 7º dia — voltar todo dia ajuda, farmar não quebra a economia.
 */
export function dailyReward(streak: number): DailyReward {
  const tier = Math.min(Math.max(1, streak || 1), 7) - 1;
  return {
    money: 150 + 50 * tier, // R$150 → R$450
    morale: 2 + Math.floor(tier / 2), // +2 → +5
    energy: Math.min(8, 3 + tier), // +3 → +8
  };
}

/** Objetivo cumprido de verdade desde a foto do dia: jogou ou treinou. */
export function objectiveDone(baseline: ObjectiveBaseline | undefined, current: ObjectiveBaseline): boolean {
  if (!baseline || baseline.profileKey !== current.profileKey) return false;
  if (baseline.seasonYear !== current.seasonYear) return false;
  if (current.matchesPlayed > baseline.matchesPlayed) return true;
  return current.week === baseline.week
    && current.trainingGainsThisWeek > baseline.trainingGainsThisWeek;
}

/** Pode resgatar: objetivo cumprido e ainda não resgatou hoje neste aparelho. */
export function canClaimReward(state: ReturnLoopState, today: Date, done: boolean): boolean {
  return done && state.claimedDay !== dayKey(today);
}

export interface DailyObjectiveInput {
  hasMatchThisWeek: boolean;
  opponentName?: string | null;
  currentWeek: number;
  /** Ganhos de treino ainda disponíveis nesta semana (0..3). */
  trainingGainsLeft?: number;
  retired?: boolean;
  /** Treinador não busca nota: comanda o time. */
  mode?: 'player' | 'manager';
}

/** Objetivo curto e verdadeiro pra sessão de hoje. */
export function dailyObjective(input: DailyObjectiveInput): string {
  if (input.retired) return 'Decide teu legado: filho assume, virar técnico ou nova carreira.';
  if (input.currentWeek > 48) return 'Fecha a temporada e vê teu ano na vitrine de troféus.';
  if (input.hasMatchThisWeek) {
    if (input.mode === 'manager') {
      return input.opponentName
        ? `Comanda a rodada contra o ${input.opponentName} e sai sem derrota.`
        : 'Comanda a rodada desta semana e sai sem derrota.';
    }
    return input.opponentName
      ? `Joga a rodada contra o ${input.opponentName} e busca nota 7+.`
      : 'Joga a rodada desta semana e busca nota 7+.';
  }
  if ((input.trainingGainsLeft ?? 0) > 0) {
    return input.mode === 'manager'
      ? 'Sem jogo nesta semana: ajusta treino e tática do elenco.'
      : 'Sem jogo nesta semana: treina um fundamento e sobe atributo.';
  }
  return 'Semana de folga: confere a tabela e prepara a próxima rodada.';
}
