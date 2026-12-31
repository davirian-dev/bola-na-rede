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
import { EXISTING_FEMALE_LEGENDS, FEMALE_LEGENDS } from '@/data/femaleLegends';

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

export type LegendRarity = 'bronze' | 'prata' | 'ouro' | 'lendaria' | 'mitica';

export const LEGEND_RARITY_LABEL: Record<LegendRarity, string> = {
  bronze: 'Bronze',
  prata: 'Prata',
  ouro: 'Ouro',
  lendaria: 'Lendária',
  mitica: 'Mítica',
};

export function legendRarity(rating: number): LegendRarity {
  if (rating >= 96) return 'mitica';
  if (rating >= 93) return 'lendaria';
  if (rating >= 90) return 'ouro';
  if (rating >= 88) return 'prata';
  return 'bronze';
}

export interface LegendCard {
  id: string;
  name: string;
  era: string;
  position: string;
  rating: number;
  initials: string;
  rarity: LegendRarity;
  /** Marco de carreira que desbloqueia (pontos de legado). */
  legacyPointsRequired: number;
  /** Bônus de treino ao equipar (+2% a +15% conforme o rating). */
  trainingBonus: number;
  /** Lote 3A: carta feminina (filtro/vitrine). Ausência em save não importa. */
  gender: 'feminino' | 'masculino';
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
 * Catálogo das lendas como cartas (176 originais + 20 jogadoras do
 * Lote 3A = 196). Sem preço — só legado.
 * Curva por faixa de rating (auditoria 19/12/2026): a curva antiga por
 * índice liberava 26 cartas na 1ª temporada (~62 pts) e as 176 com
 * 1.400 pts, antes de aposentar. Agora a faixa manda: Bronze (87) sai
 * na base, Ouro (90–92) pede carreira sólida, Mítica (96+) é topo de
 * carreira grande e o 98 exige legado de lenda de verdade. Dentro da
 * faixa, as cartas espalham até 60% do caminho pra faixa seguinte.
 * Save antigo não perde carta: o desbloqueio é união com as já abertas.
 */
const LEGACY_BASE_BY_RATING: Record<number, number> = {
  87: 20, 88: 70, 89: 150, 90: 280, 91: 450, 92: 650,
  93: 900, 94: 1180, 95: 1500, 96: 1850, 97: 2250, 98: 2700,
};

export const LEGEND_CARDS: LegendCard[] = (() => {
  const sorted = [
    ...REAL_LEGENDS.map(([name, era, position, rating]) => ({
      name, era, position, rating,
      gender: (EXISTING_FEMALE_LEGENDS.has(name) ? 'feminino' : 'masculino') as 'feminino' | 'masculino',
    })),
    ...FEMALE_LEGENDS.map(([name, era, position, rating]) => ({
      name, era, position, rating, gender: 'feminino' as const,
    })),
  ]
    .sort((a, b) => a.rating - b.rating || a.name.localeCompare(b.name));
  const bandCount = new Map<number, number>();
  for (const l of sorted) bandCount.set(l.rating, (bandCount.get(l.rating) || 0) + 1);
  const bandSeen = new Map<number, number>();
  return sorted.map((legend) => {
    const base = LEGACY_BASE_BY_RATING[legend.rating] ?? 2700;
    const nextBase = LEGACY_BASE_BY_RATING[legend.rating + 1] ?? base;
    const seen = bandSeen.get(legend.rating) || 0;
    bandSeen.set(legend.rating, seen + 1);
    const total = bandCount.get(legend.rating) || 1;
    const spread = total > 1 ? (seen / (total - 1)) * (nextBase - base) * 0.6 : 0;
    return {
      id: `legend-${slugify(legend.name)}`,
      name: legend.name,
      era: legend.era,
      position: legend.position,
      rating: legend.rating,
      initials: initialsOf(legend.name),
      rarity: legendRarity(legend.rating),
      legacyPointsRequired: Math.round(base + spread),
      trainingBonus: Number(Math.min(0.15, Math.max(0.02, (legend.rating - 84) * 0.011)).toFixed(3)),
      gender: legend.gender,
    };
  });
})();

/** Grupo de posição p/ afinidade da carta com o jogador. */
export function positionGroup(position: string | undefined): 'GOL' | 'DEF' | 'MEI' | 'ATA' | undefined {
  if (!position) return undefined;
  if (position === 'GOL') return 'GOL';
  if (['ZAG', 'LE', 'LD', 'ALD', 'ALE'].includes(position)) return 'DEF';
  if (['VOL', 'MC', 'MEI', 'MD', 'ME'].includes(position)) return 'MEI';
  if (['PE', 'PD', 'ATA', 'CA'].includes(position)) return 'ATA';
  return undefined;
}

/**
 * Afinidade: carta do mesmo grupo de posição do jogador rende o bônus
 * cheio; fora do grupo rende metade. Sem posição (treinador), cheio.
 * É o que faz a escolha da carta importar além do maior rating.
 */
export function effectiveTrainingBonus(card: LegendCard, playerPosition?: string): number {
  const mine = positionGroup(playerPosition);
  if (!mine) return card.trainingBonus;
  return positionGroup(card.position) === mine
    ? card.trainingBonus
    : Number((card.trainingBonus / 2).toFixed(4));
}

export function getLegendCard(id: string | undefined): LegendCard | undefined {
  if (!id) return undefined;
  return LEGEND_CARDS.find((c) => c.id === id);
}

/** De onde vêm os pontos de legado (pra tela explicar, não ser caixa-preta). */
export function legacyPointsBreakdown(
  stats: AchievementStats & { trophies?: number },
): { label: string; points: number }[] {
  const titles = stats.trophies ?? stats.titles;
  const parts = stats.mode === 'player'
    ? [
        { label: `${stats.goals} gols`, points: stats.goals * 6 },
        { label: `${stats.assists} assistências`, points: stats.assists * 4 },
        { label: `${stats.matchesPlayed} jogos`, points: Math.round(stats.matchesPlayed * 1.5) },
        { label: `${titles} títulos`, points: titles * 120 },
        { label: `${stats.hatTricks} hat-tricks`, points: stats.hatTricks * 25 },
        { label: `${stats.derbyWins} clássicos vencidos`, points: stats.derbyWins * 15 },
      ]
    : [
        { label: `${stats.wins} vitórias`, points: stats.wins * 5 },
        { label: `${stats.matchesPlayed} jogos`, points: Math.round(stats.matchesPlayed * 1.5) },
        { label: `${titles} títulos`, points: titles * 150 },
        { label: `${stats.derbyWins} clássicos vencidos`, points: stats.derbyWins * 15 },
      ];
  return parts.filter((p) => p.points > 0);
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

/**
 * Stats de conquista/legado a partir dos perfis — fonte única pra store
 * (avanço de semana) e pra tela (mostrar o legado atual). Antes a tela
 * nem sabia quantos pontos o jogador tinha.
 */
export function achievementStatsFromProfiles(input: {
  mode: 'player' | 'manager';
  playerProfile?: {
    stats: { goals: number; assists: number; matchesPlayed: number };
    careerStats?: { goals: number; assists: number; matchesPlayed: number };
    careerRecords?: { hatTricks: number; derbyPlayed: number; derbyWins: number; bestInvincibleStreak: number; promotedToSenior: boolean };
    secondaryPositions?: string[];
    positionAdaptability?: Record<string, number | undefined>;
  } | null;
  managerProfile?: {
    stats: { wins: number; matchesPlayed: number };
    careerStats?: { wins: number; matchesPlayed: number };
    careerRecords?: { derbyPlayed: number; derbyWins: number; bestInvincibleStreak: number };
  } | null;
  trophiesCount: number;
  bestStreak?: number;
}): AchievementStats {
  const p = input.playerProfile;
  const m = input.managerProfile;
  const isPlayer = input.mode === 'player';
  return {
    mode: input.mode,
    goals: (p?.careerStats?.goals || 0) + (p?.stats.goals || 0),
    assists: (p?.careerStats?.assists || 0) + (p?.stats.assists || 0),
    wins: (m?.careerStats?.wins || 0) + (m?.stats.wins || 0),
    matchesPlayed: isPlayer
      ? ((p?.careerStats?.matchesPlayed || 0) + (p?.stats.matchesPlayed || 0))
      : ((m?.careerStats?.matchesPlayed || 0) + (m?.stats.matchesPlayed || 0)),
    hatTricks: p?.careerRecords?.hatTricks || 0,
    derbyPlayed: isPlayer ? (p?.careerRecords?.derbyPlayed || 0) : (m?.careerRecords?.derbyPlayed || 0),
    derbyWins: isPlayer ? (p?.careerRecords?.derbyWins || 0) : (m?.careerRecords?.derbyWins || 0),
    titles: input.trophiesCount,
    promotedToSenior: Boolean(p?.careerRecords?.promotedToSenior),
    bestStreak: input.bestStreak || 0,
    bestInvincibleStreak: isPlayer
      ? (p?.careerRecords?.bestInvincibleStreak || 0)
      : (m?.careerRecords?.bestInvincibleStreak || 0),
    versatility: (p?.secondaryPositions?.length || 0) > 0
      ? 100
      : Math.max(0, ...Object.values(p?.positionAdaptability || {}).map((v) => v || 0)),
  };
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
