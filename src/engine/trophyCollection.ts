// ==============================================================================
// BOLA NA REDE: CARREIRA - COLEÇÃO DE TROFÉUS / VITRINE COMPLETA
// Títulos, prêmios individuais (nomes genéricos, sem marca oficial), Time do
// Ano, freestyle/X1, por ano e clube — com critério transparente de cada
// premiação. A sala de troféus da casa lê a mesma coleção (sincronizado).
// ==============================================================================

import { GameState } from '@/types/game';
import { packFor } from '@/engine/positionPacks';
import { brokenRealRecords } from '@/engine/realRecords';

export type TrophyCategory =
  | 'titulo'        // título de competição / acesso
  | 'premio'        // prêmio individual
  | 'time_do_ano'
  | 'freestyle'
  | 'recorde'
  | 'x1';

export interface CollectionItem {
  id: string;
  name: string;
  icon: string;
  category: TrophyCategory;
  year?: number;
  clubName?: string;
  detail?: string;
  count: number;
}

export interface AwardDef {
  id: string;
  name: string;
  icon: string;
  /** Critério transparente exibido na vitrine. */
  criteria: string;
}

/** Premiações com nomes genéricos (sem marca oficial de premiação real). */
export const AWARD_CATALOG: AwardDef[] = [
  { id: 'melhor_mundo', name: 'Melhor Jogador do Mundo', icon: '🌍', criteria: 'Bola de Ouro: sênior com 10+ jogos e média 6,8+; métrica da posição + nota + OVR + fama, bônus por título grande e Copa. Vencer sobe fama/moral, paga bônus, multiplica salário e dá pontos de assinatura.' },
  { id: 'melhor_brasil', name: 'Melhor Jogador do Brasil', icon: '🇧🇷', criteria: 'Melhor desempenho entre jogadores de clubes brasileiros na temporada.' },
  { id: 'chuteira_ouro', name: 'Chuteira de Ouro', icon: '👟', criteria: 'Mais gols de clube sênior na temporada (liga, copas e continental somadas; seleção/Sub-20 fora). Desempate: assistências. Vencer sobe fama/moral, paga bônus, multiplica salário e dá pontos de assinatura.' },
  { id: 'luva_ouro', name: 'Luva de Ouro', icon: '🧤', criteria: 'Goleiro com mais defesas + jogos sem sofrer gol na temporada.' },
  { id: 'revelacao', name: 'Revelação do Ano', icon: '🌱', criteria: 'Jogador da base/Sub-20 com melhor desempenho e evolução.' },
  { id: 'craque_liga', name: 'Craque da Liga', icon: '⭐', criteria: 'Maior nota média da liga com participação mínima em jogos.' },
  { id: 'gol_bonito', name: 'Gol Mais Bonito', icon: '🎨', criteria: 'Gol de maior dificuldade/beleza registrado na temporada (bicicleta, voleio, trivela valem mais).' },
  { id: 'melhor_treinador', name: 'Melhor Treinador', icon: '👔', criteria: 'Campanha, títulos e evolução do clube na temporada.' },
  { id: 'time_do_ano', name: 'Time do Ano', icon: '🏆', criteria: '11 melhores por posição pelo desempenho da temporada (+ banco e técnico).' },
  { id: 'artilharia_competicao', name: 'Artilharia da Competição', icon: '⚽', criteria: 'Mais gols numa competição específica (liga, copa, continental).' },
  { id: 'assistencia_competicao', name: 'Rei das Assistências da Competição', icon: '👟', criteria: 'Mais assistências numa competição específica.' },
  { id: 'acesso', name: 'Acesso de Divisão', icon: '⬆️', criteria: 'Subir de divisão com o clube (D→C→B→A ou equivalente).' },
  { id: 'titulo', name: 'Título de Competição', icon: '🥇', criteria: 'Campeão de liga, copa, continental, mundial ou base.' },
  { id: 'premio_posicao', name: 'Prêmio da Posição', icon: '🎖️', criteria: 'Melhor da tua posição pela métrica do pacote (ex.: Luva de Ouro, Artilheiro do Ano).' },
  { id: 'freestyle_campeonato', name: 'Campeonato de Freestyle', icon: '🔥', criteria: 'Vencer o chaveamento de batalhas de estilo (oitavas à final).' },
  { id: 'x1', name: 'Rei do X1', icon: '⚔️', criteria: 'Vitórias no X1 contra a CPU (primeiro a 3 gols).' },
  { id: 'gol_longe', name: 'Prêmio Gol de Longe', icon: '🚀', criteria: 'Marcar gol de 25 metros ou mais num lance decisivo.' },
];

export const CATEGORY_LABEL: Record<TrophyCategory, string> = {
  titulo: 'Títulos e acessos',
  premio: 'Prêmios individuais',
  time_do_ano: 'Time do Ano',
  freestyle: 'Freestyle',
  recorde: 'Recordes reais quebrados',
  x1: 'X1 / X2 / Panna / Rua',
};

const COMPETITION_LABEL: Record<string, string> = {
  serie_a: 'Brasileirão Série A', serie_b: 'Brasileirão Série B',
  serie_c: 'Brasileirão Série C', serie_d: 'Brasileirão Série D',
  sub_20: 'Sub-20 / Copinha', copa_brasil: 'Copa do Brasil', estadual: 'Estadual',
  champions_league: 'Liga dos Campeões (Europa)', libertadores: 'Copa Continental da América',
  selecoes: 'Mundial de Seleções',
};

/**
 * Monta a coleção completa a partir do estado salvo (save antigo sem campos
 * novos simplesmente rende menos itens — nada quebra).
 */
export function buildTrophyCollection(state: GameState): CollectionItem[] {
  const items: CollectionItem[] = [];
  const userClubId = state.mode === 'player' ? state.playerProfile?.clubId : state.managerProfile?.clubId;
  const userClubName = userClubId ? state.clubs[userClubId]?.name : undefined;

  // 1. Títulos registrados (com ano)
  for (const trophy of state.trophies || []) {
    items.push({
      id: `trophy-${trophy.id}`,
      name: trophy.title,
      icon: trophy.category === 'individual' ? '🎖️' : '🥇',
      category: trophy.category === 'individual' ? 'premio' : 'titulo',
      year: trophy.seasonYear,
      clubName: userClubName,
      count: 1,
    });
  }

  // 2. Contagem de títulos do perfil (anos sem registro detalhado)
  const titlesCount = (state.mode === 'player'
    ? state.playerProfile?.titles
    : state.managerProfile?.titles) || {};
  const countedNames = new Set(items.map((i) => i.name.toLowerCase()));
  for (const [id, count] of Object.entries(titlesCount)) {
    if (!count) continue;
    const label = id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    if ([...countedNames].some((n) => n.includes(label.toLowerCase().split(' ')[0]))) continue;
    items.push({
      id: `titles-${id}`, name: label, icon: '🏆', category: 'titulo',
      clubName: userClubName, count,
    });
  }

  // 3. Premiações de fim de temporada + Time do Ano (histórico por ano)
  for (const awards of state.seasonAwardsHistory || []) {
    if (awards.worldBest[0]?.isUser) {
      items.push({
        id: `melhor-mundo-${awards.year}`, name: 'Melhor Jogador do Mundo', icon: '🌍',
        category: 'premio', year: awards.year, clubName: awards.worldBest[0].clubName,
        detail: awards.worldBest[0].statsLabel, count: 1,
      });
    }
    if (awards.goldenBoot?.[0]?.isUser) {
      items.push({
        id: `chuteira-ouro-${awards.year}`, name: 'Chuteira de Ouro', icon: '👟',
        category: 'premio', year: awards.year, clubName: awards.goldenBoot[0].clubName,
        detail: awards.goldenBoot[0].statsLabel, count: 1,
      });
    }
    if (awards.bestManager[0]?.isUser) {
      items.push({
        id: `melhor-treinador-${awards.year}`, name: 'Melhor Treinador', icon: '👔',
        category: 'premio', year: awards.year, clubName: awards.bestManager[0].clubName,
        detail: awards.bestManager[0].statsLabel, count: 1,
      });
    }
    if (awards.bestYouth?.[0]?.isUser) {
      items.push({
        id: `revelacao-${awards.year}`, name: 'Revelação do Ano', icon: '🌱',
        category: 'premio', year: awards.year, clubName: awards.bestYouth[0].clubName,
        detail: awards.bestYouth[0].statsLabel, count: 1,
      });
    }
    const toty = awards.teamOfYear;
    if (toty?.userInXi) {
      const slot = toty.xi.find((s) => s.isUser);
      items.push({
        id: `toty-${toty.year}`, name: `Time do Ano ${toty.year}`, icon: '🏆',
        category: 'time_do_ano', year: toty.year, clubName: slot?.clubName,
        detail: slot ? `Titular como ${slot.slot}` : 'Titular', count: 1,
      });
    } else if (toty?.userInBench) {
      items.push({
        id: `toty-banco-${toty.year}`, name: `Banco do Time do Ano ${toty.year}`, icon: '🪑',
        category: 'time_do_ano', year: toty.year, detail: 'Entre os 18 melhores da temporada', count: 1,
      });
    }
    if (toty?.coach.isUser) {
      items.push({
        id: `toty-tecnico-${toty.year}`, name: `Técnico do Time do Ano ${toty.year}`, icon: '👔',
        category: 'time_do_ano', year: toty.year, clubName: toty.coach.clubName, count: 1,
      });
    }
  }

  // 4. Artilharia/assistências por competição (temporada atual, usuário líder)
  const userId = state.playerProfile?.id;
  if (userId && state.topScorers) {
    for (const [competition, scorers] of Object.entries(state.topScorers)) {
      const label = COMPETITION_LABEL[competition] || competition;
      const byGoals = [...(scorers || [])].sort((a, b) => b.goals - a.goals)[0];
      if (byGoals?.playerId === userId && byGoals.goals > 0) {
        items.push({
          id: `artilharia-${competition}`, name: `Artilharia — ${label}`, icon: '⚽',
          category: 'premio', year: state.seasonYear, clubName: byGoals.clubName,
          detail: `${byGoals.goals} gols (liderando)`, count: 1,
        });
      }
      const byAssists = [...(scorers || [])].sort((a, b) => b.assists - a.assists)[0];
      if (byAssists?.playerId === userId && byAssists.assists > 0) {
        items.push({
          id: `assistencias-${competition}`, name: `Rei das Assistências — ${label}`, icon: '👟',
          category: 'premio', year: state.seasonYear, clubName: byAssists.clubName,
          detail: `${byAssists.assists} assistências (liderando)`, count: 1,
        });
      }
    }
  }

  // 5. Prêmio da posição (marco atual do pacote)
  if (state.mode === 'player' && state.playerProfile) {
    const pack = packFor(state.playerProfile.position);
    const stats = state.playerProfile.positionStats;
    if (stats && stats.matches >= 10) {
      items.push({
        id: 'premio-posicao-atual', name: `${pack.award.name} (disputando)`, icon: pack.icon,
        category: 'premio', year: state.seasonYear, clubName: userClubName,
        detail: `Critério: ${pack.award.metricLabel}`, count: 1,
      });
    }
  }

  // 5b. Recorde de distância
  const records = state.playerProfile?.momentRecords;
  if (records && records.distanceGoals > 0) {
    items.push({
      id: 'gol-longe', name: 'Prêmio Gol de Longe', icon: '🚀', category: 'premio',
      detail: `Gol mais longe: ${records.longestGoalM}m · chute mais forte: ${records.hardestShotKmh} km/h`,
      count: records.distanceGoals,
    });
  }

  // 6. Freestyle / X1
  const fs = state.playerProfile?.freestyle;
  if (fs) {
    if ((fs.tournamentTitles || 0) > 0) {
      items.push({
        id: 'freestyle-campeonato', name: 'Campeonato de Freestyle', icon: '🔥',
        category: 'freestyle', detail: 'Troféu Rei/Rainha da Pelada', count: fs.tournamentTitles || 0,
      });
    }
    if ((fs.battleWins || 0) > 0) {
      items.push({
        id: 'freestyle-batalhas', name: 'Batalhas de Freestyle vencidas', icon: '🎤',
        category: 'freestyle', count: fs.battleWins || 0,
      });
    }
    const duels: [string, string, string, number][] = [
      ['x1', 'Vitórias no X1', '⚔️', fs.x1Wins || 0],
      ['x2', 'Vitórias no X2', '👥', fs.x2Wins || 0],
      ['panna', 'Vitórias no Panna (caneta é KO)', '🕳️', fs.pannaWins || 0],
      ['rua', 'Vitórias na Rua 4x4', '🏙️', fs.ruaWins || 0],
    ];
    for (const [id, name, icon, count] of duels) {
      if (count > 0) items.push({ id: `duel-${id}`, name, icon, category: 'x1', count });
    }
    if ((fs.bestScore || 0) > 0) {
      items.push({
        id: 'freestyle-recorde', name: 'Recorde de estilo', icon: '📈',
        category: 'freestyle', detail: `${fs.bestScore} pts · sequência x${fs.bestChain}`, count: 1,
      });
    }
  }

  // 7. Recordes reais do futebol quebrados pelo jogador
  for (const c of brokenRealRecords(state)) {
    items.push({
      id: `recorde-real-${c.def.id}`,
      name: `Recorde quebrado: ${c.def.label}`,
      icon: c.def.icon, category: 'recorde',
      detail: `${c.userValue} ${c.def.unit} — superou ${c.def.holder} (${c.def.target})`,
      count: 1,
    });
  }

  return items.sort((a, b) => (b.year || 0) - (a.year || 0) || a.name.localeCompare(b.name));
}

export function collectionTotal(items: CollectionItem[]): number {
  return items.reduce((sum, i) => sum + i.count, 0);
}

/** Texto pronto pra compartilhar a vitrine (WhatsApp/Web Share). */
export function trophyCollectionShareText(
  items: CollectionItem[],
  ownerName: string,
  gameUrl: string,
): string {
  const lines = [`🏆 Vitrine de troféus de ${ownerName} no Bola na Rede — ${collectionTotal(items)} conquista(s)`];
  for (const category of Object.keys(CATEGORY_LABEL) as TrophyCategory[]) {
    const inCategory = items.filter((i) => i.category === category);
    if (inCategory.length === 0) continue;
    lines.push(`\n${CATEGORY_LABEL[category]}:`);
    for (const item of inCategory.slice(0, 8)) {
      lines.push(`${item.icon} ${item.name}${item.count > 1 ? ` x${item.count}` : ''}${item.year ? ` (${item.year})` : ''}${item.clubName ? ` — ${item.clubName}` : ''}`);
    }
  }
  lines.push(`\nComeça a tua carreira, sem cadastro: ${gameUrl}`);
  return lines.join('\n');
}
