// ==============================================================================
// BOLA NA REDE: CARREIRA - CONQUISTAS MAPEADAS CERTO + CARTAS DE LENDA
// (src/engine/achievements.ts) — Onda B
// Cada conquista lê a estatística do seu próprio enunciado: hat-trick só com
// 3 gols num jogo, clássico só em clássico, título só com troféu, promoção só
// ao subir da base. Cartas de lenda desbloqueiam JOGANDO (nunca vendidas),
// sem foto/escudo oficial — iniciais, posição, era e rating factual.
// ==============================================================================

import { TieredAchievement } from '@/types/game';
import { REAL_LEGENDS } from '@/data/realWorldSeed';

export interface AchievementStats {
  mode: 'player' | 'manager';
  goals: number;
  assists: number;
  wins: number;
  matchesPlayed: number;
  hatTricks: number;
  derbyPlayed: number;
  derbyWins: number;
  titles: number;
  promotedToSenior: boolean;
  bestStreak: number;
  bestInvincibleStreak: number;
  versatility: number; // 0–100 adaptação em posição secundária
}

/** Valor real de cada conquista, pelo id (não pela categoria genérica). */
export function achievementValue(id: string, stats: AchievementStats): number {
  const isPlayer = stats.mode === 'player';
  switch (id) {
    case 'ach-first-goal':
      return isPlayer ? stats.goals : stats.wins;
    case 'ach-debut-derby':
      return stats.derbyPlayed;
    case 'ach-pro-promotion':
      return isPlayer && stats.promotedToSenior ? 1 : 0;
    case 'ach-goalscorer-10':
      return isPlayer ? stats.goals : stats.wins;
    case 'ach-derby-destroyer':
      return stats.derbyWins;
    case 'ach-streak-fire':
      return stats.bestStreak;
    case 'ach-hat-trick-hero':
      // 3 gols NA MESMA partida — 1º gol da carreira não desbloqueia.
      return isPlayer ? stats.hatTricks : 0;
    case 'ach-championship-glory':
      return stats.titles;
    case 'ach-versatility-master':
      return isPlayer ? stats.versatility : 0;
    case 'ach-invincible-8':
      return stats.bestInvincibleStreak;
    case 'ach-legend-50':
      return isPlayer ? stats.goals + stats.assists : stats.wins;
    case 'ach-dynasty-triple':
      return stats.titles;
    default:
      return 0;
  }
}

export function evaluateAchievements(
  achievements: TieredAchievement[],
  stats: AchievementStats,
): TieredAchievement[] {
  return achievements.map((ach) => {
    const value = achievementValue(ach.id, stats);
    // Progresso nunca anda para trás num save antigo já adiantado, exceto
    // hat-trick/promoção/versatilidade que antes eram mapeados errado:
    // nesses, o valor real manda (desbloqueio falso é corrigido se não resgatado).
    const correctedIds = ['ach-hat-trick-hero', 'ach-pro-promotion', 'ach-versatility-master', 'ach-debut-derby', 'ach-derby-destroyer', 'ach-championship-glory', 'ach-dynasty-triple', 'ach-invincible-8'];
    const currentValue = correctedIds.includes(ach.id) && !ach.claimed
      ? value
      : Math.max(ach.currentValue, value);
    const unlocked = ach.claimed || currentValue >= ach.targetValue;
    return { ...ach, currentValue, unlocked };
  });
}

// ---------------------------------------------------------------------------
// Cartas de lenda jogáveis
// ---------------------------------------------------------------------------

export interface LegendCard {
  id: string;
  name: string;
  era: string;
  position: string;
  rating: number;
  initials: string;
  /** Marco de carreira que desbloqueia (pontos de legado). */
  legacyPointsRequired: number;
  /** Bônus de treino ao equipar (+2% a +15% conforme o rating). */
  trainingBonus: number;
}

function slugify(name: string): string {
  return name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function initialsOf(name: string): string {
  const parts = name.split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Catálogo das 100 lendas como cartas: as de rating menor desbloqueiam
 * cedo, as maiores (97–98) são o topo da carreira. Sem preço — só legado.
 */
export const LEGEND_CARDS: LegendCard[] = [...REAL_LEGENDS]
  .map(([name, era, position, rating]) => ({ name, era, position, rating }))
  .sort((a, b) => a.rating - b.rating || a.name.localeCompare(b.name))
  .map((legend, index) => ({
    id: `legend-${slugify(legend.name)}`,
    name: legend.name,
    era: legend.era,
    position: legend.position,
    rating: legend.rating,
    initials: initialsOf(legend.name),
    // Curva: 1ª carta com 10 pts, última (rating 98) com ~1.400 pts.
    legacyPointsRequired: Math.round(10 + Math.pow(index / Math.max(1, REAL_LEGENDS.length - 1), 1.7) * 1390),
    trainingBonus: Number(Math.min(0.15, Math.max(0.02, (legend.rating - 84) * 0.011)).toFixed(3)),
  }));

export function getLegendCard(id: string | undefined): LegendCard | undefined {
  if (!id) return undefined;
  return LEGEND_CARDS.find((c) => c.id === id);
}

/** Pontos de legado da carreira: gols, assistências, vitórias, títulos, jogos. */
export function legacyPoints(stats: AchievementStats & { trophies?: number }): number {
  const titles = stats.trophies ?? stats.titles;
  if (stats.mode === 'player') {
    return Math.round(
      stats.goals * 6 + stats.assists * 4 + stats.matchesPlayed * 1.5
      + titles * 120 + stats.hatTricks * 25 + stats.derbyWins * 15,
    );
  }
  return Math.round(
    stats.wins * 5 + stats.matchesPlayed * 1.5 + titles * 150 + stats.derbyWins * 15,
  );
}

/** Cartas que o legado atual desbloqueia (união com as já desbloqueadas). */
export function unlockedLegendCards(points: number, alreadyUnlocked: string[] = []): string[] {
  const set = new Set(alreadyUnlocked);
  for (const card of LEGEND_CARDS) {
    if (points >= card.legacyPointsRequired) set.add(card.id);
  }
  return [...set];
}

export function nextLegendCard(points: number, unlocked: string[]): LegendCard | undefined {
  const set = new Set(unlocked);
  return LEGEND_CARDS.find((c) => !set.has(c.id) && c.legacyPointsRequired > points)
    || LEGEND_CARDS.find((c) => !set.has(c.id));
}
