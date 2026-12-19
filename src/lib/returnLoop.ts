// ==============================================================================
// BOLA NA REDE: CARREIRA - VOLTAR AMANHÃ (objetivo curto + sequência de dias)
// Sem recompensa inventada e sem push fingido: o objetivo sai do estado real
// da carreira (próximo jogo / treino da semana) e a sequência só conta dias
// em que a pessoa abriu o jogo neste aparelho.
// ==============================================================================

export interface ReturnLoopState {
  /** Dia local YYYY-MM-DD da última visita. */
  day: string;
  /** Dias seguidos abrindo o jogo (inclui hoje). */
  streak: number;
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
  if (diff === 0) return { day: todayKey, streak: Math.max(1, prev.streak || 1) };
  if (diff === 1) return { day: todayKey, streak: Math.max(1, prev.streak || 1) + 1 };
  // Faltou um dia (ou relógio voltou): recomeça sem punição além da contagem.
  return { day: todayKey, streak: 1 };
}

export interface DailyObjectiveInput {
  hasMatchThisWeek: boolean;
  opponentName?: string | null;
  currentWeek: number;
  /** Ganhos de treino ainda disponíveis nesta semana (0..3). */
  trainingGainsLeft?: number;
  retired?: boolean;
}

/** Objetivo curto e verdadeiro pra sessão de hoje. */
export function dailyObjective(input: DailyObjectiveInput): string {
  if (input.retired) return 'Decide teu legado: filho assume, virar técnico ou nova carreira.';
  if (input.currentWeek > 48) return 'Fecha a temporada e vê teu ano na vitrine de troféus.';
  if (input.hasMatchThisWeek) {
    return input.opponentName
      ? `Joga a rodada contra o ${input.opponentName} e busca nota 7+.`
      : 'Joga a rodada desta semana e busca nota 7+.';
  }
  if ((input.trainingGainsLeft ?? 0) > 0) {
    return 'Sem jogo nesta semana: treina um fundamento e sobe atributo.';
  }
  return 'Semana de folga: confere a tabela e prepara a próxima rodada.';
}
