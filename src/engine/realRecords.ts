// ==============================================================================
// BOLA NA REDE: CARREIRA - RECORDES REAIS x TEU JOGADOR
// Compara as estatísticas do jogador com as marcas reais do futebol, gera
// notícia quando ele se aproxima (>=80%) ou quebra (>=100%) um recorde e
// alimenta a coleção/vitrine. Notícia sai uma vez por marco (seenKeys).
// ==============================================================================

import { GameState, NewsItem } from '@/types/game';
import { REAL_RECORDS, RealRecordDef } from '@/data/realRecordsSeed';

export interface RecordComparison {
  def: RealRecordDef;
  userValue: number;
  /** 0..100+ (% da marca real). */
  pct: number;
  missing: number;
  status: 'longe' | 'aproximando' | 'quebrado';
}

/** Estatísticas do jogador usadas na comparação (temporada + carreira). */
export function userRecordStats(state: GameState): Record<string, number> {
  const p = state.playerProfile;
  const m = state.managerProfile;
  const season = p?.stats;
  const career = p?.careerStats;
  const pos = p?.positionStats;
  const titlesFromProfile = Object.values(
    (state.mode === 'player' ? p?.titles : m?.titles) || {},
  ).reduce((a, b) => a + (Number(b) || 0), 0);
  return {
    careerGoals: (career?.goals || 0) + (season?.goals || 0),
    seasonGoals: season?.goals || 0,
    careerAssists: (career?.assists || 0) + (season?.assists || 0),
    seasonAssists: season?.assists || 0,
    hatTricks: p?.careerRecords?.hatTricks || 0,
    titles: Math.max(titlesFromProfile, (state.trophies || []).length),
    bestUnbeaten: Math.max(
      p?.careerRecords?.bestInvincibleStreak || 0,
      m?.careerRecords?.bestInvincibleStreak || 0,
    ),
    careerCleanSheets: (career?.cleanSheets || 0) + (season?.cleanSheets || 0),
    seasonSaves: pos?.saves || 0,
    longestGoalM: p?.momentRecords?.longestGoalM || 0,
    longestPassM: p?.momentRecords?.longestPassM || 0,
    seasonTackles: pos?.tackles || 0,
    seasonKeyPasses: pos?.keyPasses || 0,
    careerMatches: (career?.matchesPlayed || 0) + (season?.matchesPlayed || 0),
    nationalGoals: p?.nationalTeam?.goals || 0,
  };
}

export function compareRealRecords(state: GameState): RecordComparison[] {
  const stats = userRecordStats(state);
  const isGoalkeeper = state.playerProfile?.position === 'GOL';
  return REAL_RECORDS
    .filter((def) => !def.goalkeeperOnly || isGoalkeeper || state.mode === 'manager')
    .map((def) => {
      const userValue = stats[def.statKey] || 0;
      const pct = def.target > 0 ? Math.round((userValue / def.target) * 100) : 0;
      return {
        def,
        userValue,
        pct,
        missing: Math.max(0, def.target - userValue),
        status: userValue >= def.target ? 'quebrado' : pct >= 80 ? 'aproximando' : 'longe',
      } as RecordComparison;
    })
    .sort((a, b) => b.pct - a.pct);
}

export function brokenRealRecords(state: GameState): RecordComparison[] {
  return compareRealRecords(state).filter((c) => c.status === 'quebrado');
}

/**
 * Notícias de recorde: aproximando (>=80%, uma vez) e quebrado (uma vez).
 * Retorna notícias novas + chaves atualizadas p/ persistir no save.
 */
export function checkRecordNews(
  state: GameState,
  seenKeys: string[] = state.recordNewsSeen || [],
): { news: NewsItem[]; seenKeys: string[] } {
  const news: NewsItem[] = [];
  const seen = new Set(seenKeys);
  const playerName =
    state.mode === 'player'
      ? state.playerProfile?.nickname || state.playerProfile?.name
      : state.managerProfile?.name;
  if (!playerName) return { news, seenKeys };

  for (const c of compareRealRecords(state)) {
    if (c.def.displayOnly) continue; // vitrine sem contador: nunca vira notícia
    if (c.status === 'quebrado') {
      const key = `recorde-quebrado-${c.def.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      seen.add(`recorde-perto-${c.def.id}`);
      news.push({
        id: `news-${key}-${state.seasonYear}-${state.currentWeek}`,
        week: state.currentWeek,
        seasonYear: state.seasonYear,
        category: 'recorde',
        headline: `RECORDE QUEBRADO! ${playerName} supera a marca de ${c.def.holder}: ${c.userValue} ${c.def.unit}!`,
        body: `${c.def.label}: a marca real era ${c.def.target} ${c.def.unit} (${c.def.holder}). ${c.def.context} Agora o nome no topo é ${playerName}, com ${c.userValue}. A conquista entrou pra vitrine de troféus.`,
        portalName: 'Diário da Bola',
        authorName: 'Redação Recordes',
        likesCount: 25000,
        commentsCount: 4200,
      });
    } else if (c.status === 'aproximando') {
      const key = `recorde-perto-${c.def.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      news.push({
        id: `news-${key}-${state.seasonYear}-${state.currentWeek}`,
        week: state.currentWeek,
        seasonYear: state.seasonYear,
        category: 'recorde',
        headline: `DE OLHO NO RECORDE: ${playerName} está a ${c.missing} ${c.def.unit} da marca de ${c.def.holder}!`,
        body: `${c.def.label}: ${playerName} soma ${c.userValue} ${c.def.unit}, ${c.pct}% da marca real de ${c.def.target} (${c.def.holder}). ${c.def.context} Faltam ${c.missing} pra entrar pra história.`,
        portalName: 'Diário da Bola',
        authorName: 'Redação Recordes',
        likesCount: 12000,
        commentsCount: 1800,
      });
    }
  }

  // Quebrado primeiro, no máximo 3 por semana p/ não inundar o feed.
  news.sort((a) => (a.headline.startsWith('RECORDE') ? -1 : 1));
  return { news: news.slice(0, 3), seenKeys: [...seen] };
}
