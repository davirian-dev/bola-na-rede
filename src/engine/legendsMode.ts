// ==============================================================================
// BOLA NA REDE: MODO LENDAS (src/engine/legendsMode.ts)
// Separado da carreira: o time dos sonhos é montado com as cartas de lenda
// já desbloqueadas pelo legado e joga um torneio curto contra os maiores
// times/seleções da história. Nada aqui toca save, semana ou tabela da
// carreira — é vitrine jogável das lendas, sem virar cheat no modo principal.
// ==============================================================================

import type { TacticalFormation } from '@/types/game';
import { LEGEND_CARDS, getLegendCard, positionGroup, type LegendCard } from './achievements';
import { formationMatchup } from './formationEngine';
import { getFormationRoles, positionPenaltyValue } from './positionEngine';
import { expectedGoals, poissonSample } from './quickSim';

export interface LegendCoach {
  name: string;
  rating: number;
  style: string;
}

export interface LegendTeamDef {
  id: string;
  name: string;
  era: string;
  coach: LegendCoach;
  formation: TacticalFormation;
  /** 11 nomes do catálogo de cartas (ordem livre: o motor encaixa nas vagas). */
  playerNames: string[];
  /** Lote 3A: jogadoras de clube que não são carta da coleção. Viram carta
   * sintética só dentro da partida — não entram na coleção/desbloqueio. */
  inlinePlayers?: { name: string; position: string; rating: number }[];
  /** Grupo p/ sorteio do torneio garantir presença feminina/mista. */
  group?: 'historico' | 'feminino' | 'lendas-fem-misto';
}

/**
 * Maiores times/seleções da história, montados só com nomes do catálogo de
 * cartas (núcleo reconhecível de cada era + craques da mesma escola).
 * Técnico e formação são os da era; o confronto usa a pedra-papel-tesoura
 * de formações que já existe no jogo.
 */
export const LEGEND_TEAMS: LegendTeamDef[] = [
  {
    id: 'brasil-1970',
    name: 'Brasil 1970',
    era: 'A seleção do tri, o futebol arte',
    coach: { name: 'Zagallo', rating: 92, style: 'Equilíbrio e espírito de grupo' },
    formation: '4-3-3',
    playerNames: ['Gilmar', 'Carlos Alberto Torres', 'Domingos da Guia', 'Aldair', 'Nilton Santos', 'Clodoaldo', 'Gérson', 'Pelé', 'Jairzinho', 'Tostão', 'Rivelino'],
  },
  {
    id: 'santos-pele',
    name: 'Santos de Pelé',
    era: 'O time que parou guerra, anos 60',
    coach: { name: 'Lula', rating: 90, style: 'Ataque total e talento livre' },
    formation: '4-3-3',
    playerNames: ['Gilmar', 'Djalma Santos', 'Domingos da Guia', 'Aldair', 'Nilton Santos', 'Clodoaldo', 'Didi', 'Zizinho', 'Garrincha', 'Pelé', 'Pepe'],
  },
  {
    id: 'barcelona-guardiola',
    name: 'Barcelona de Guardiola',
    era: 'O tiki-taka de 2009–2011',
    coach: { name: 'Pep Guardiola', rating: 94, style: 'Posse e pressão sufocante' },
    formation: '4-3-3',
    playerNames: ['Edwin van der Sar', 'Daniel Alves', 'Carles Puyol', 'Sergio Ramos', 'Marcelo', 'Sergio Busquets', 'Xavi Hernández', 'Andrés Iniesta', 'Lionel Messi', 'Samuel Eto\'o', 'Thierry Henry'],
  },
  {
    id: 'real-galacticos',
    name: 'Real Madrid Galácticos',
    era: 'Zidane, Ronaldo, Figo e Cristiano',
    coach: { name: 'Vicente del Bosque', rating: 91, style: 'Gestão de craques e calma' },
    formation: '4-3-3',
    playerNames: ['Iker Casillas', 'Daniel Alves', 'Sergio Ramos', 'Fabio Cannavaro', 'Roberto Carlos', 'Fernando Redondo', 'Toni Kroos', 'Zinédine Zidane', 'Luís Figo', 'Ronaldo', 'Cristiano Ronaldo'],
  },
  {
    id: 'argentina-maradona',
    name: 'Argentina de Maradona',
    era: 'A Copa de 1986 e a mão de Deus',
    coach: { name: 'Carlos Bilardo', rating: 88, style: 'Pragmatismo e estudo do rival' },
    formation: '3-5-2',
    playerNames: ['José Luis Chilavert', 'Daniel Passarella', 'Aldair', 'Javier Zanetti', 'Fernando Redondo', 'Juan Román Riquelme', 'Diego Maradona', 'Omar Sívori', 'Alfredo Di Stéfano', 'Mario Kempes', 'Gabriel Batistuta'],
  },
  {
    id: 'holanda-1974',
    name: 'Holanda 1974',
    era: 'A Laranja Mecânica de Cruyff',
    coach: { name: 'Rinus Michels', rating: 94, style: 'Futebol total e pressão' },
    formation: '4-3-3',
    playerNames: ['Edwin van der Sar', 'Philipp Lahm', 'Virgil van Dijk', 'Frank Rijkaard', 'Ashley Cole', 'Johan Neeskens', 'Clarence Seedorf', 'Michael Laudrup', 'Arjen Robben', 'Johan Cruyff', 'Ruud Gullit'],
  },
  {
    id: 'milan-sacchi',
    name: 'Milan de Sacchi',
    era: 'Pressão alta e linha adiantada',
    coach: { name: 'Arrigo Sacchi', rating: 93, style: 'Pressão alta e bloco compacto' },
    formation: '4-4-2',
    playerNames: ['Dino Zoff', 'Cafu', 'Alessandro Nesta', 'Franco Baresi', 'Paolo Maldini', 'Clarence Seedorf', 'Andrea Pirlo', 'Kaká', 'Ronaldinho', 'Andriy Shevchenko', 'Marco van Basten'],
  },
  {
    id: 'alemanha-lendas',
    name: 'Alemanha de Lendas',
    era: 'Beckenbauer a Neuer, máquina de copas',
    coach: { name: 'Jupp Heynckes', rating: 90, style: 'Pressão alta e transição perfeita' },
    formation: '4-3-3',
    playerNames: ['Manuel Neuer', 'Philipp Lahm', 'Franz Beckenbauer', 'Virgil van Dijk', 'Ashley Cole', 'Bastian Schweinsteiger', 'Toni Kroos', 'Jürgen Klinsmann', 'Lothar Matthäus', 'Robert Lewandowski', 'Gerd Müller'],
  },
  // ---- Lote 3A: melhores times femininos + lendas feminino/misto ----
  {
    id: 'corinthians-feminino', name: 'Corinthians Feminino', era: 'As Brabas, hegemonia brasileira',
    coach: { name: 'Arthur Elias', rating: 90, style: 'Intensidade e bola no chão' }, formation: '4-3-3', group: 'feminino',
    playerNames: ['Andressa Alves'],
    inlinePlayers: [
      { name: 'Lelê', position: 'GOL', rating: 87 }, { name: 'Leticia Santos', position: 'LD', rating: 87 },
      { name: 'Érika', position: 'ZAG', rating: 88 }, { name: 'Tarciane', position: 'ZAG', rating: 88 },
      { name: 'Tamires', position: 'LE', rating: 89 }, { name: 'Duda Sampaio', position: 'MC', rating: 89 },
      { name: 'Gabi Zanotti', position: 'MEI', rating: 90 }, { name: 'Vic Albuquerque', position: 'MEI', rating: 88 },
      { name: 'Gabi Portilho', position: 'PD', rating: 89 }, { name: 'Jheniffer', position: 'ATA', rating: 88 },
    ],
  },
  {
    id: 'barcelona-feminino', name: 'Barcelona Feminino', era: 'A máquina catalã das Champions',
    coach: { name: 'Jonatan Giráldez', rating: 92, style: 'Posse e pressão sufocante' }, formation: '4-3-3', group: 'feminino',
    playerNames: ['Mapi León', 'Patri Guijarro', 'Aitana Bonmatí', 'Alexia Putellas', 'Caroline Graham Hansen'],
    inlinePlayers: [
      { name: 'Cata Coll', position: 'GOL', rating: 90 }, { name: 'Ona Batlle', position: 'LD', rating: 90 },
      { name: 'Irene Paredes', position: 'ZAG', rating: 90 }, { name: 'Fridolina Rolfö', position: 'LE', rating: 91 },
      { name: 'Ewa Pajor', position: 'ATA', rating: 92 }, { name: 'Salma Paralluelo', position: 'PE', rating: 90 },
    ],
  },
  {
    id: 'lyon-feminino', name: 'Lyon Feminino', era: 'As rainhas da Europa',
    coach: { name: 'Sonia Bompastor', rating: 91, style: 'Domínio físico e técnico' }, formation: '4-3-3', group: 'feminino',
    playerNames: ['Wendie Renard', 'Dzsenifer Marozsán', 'Ada Hegerberg'],
    inlinePlayers: [
      { name: 'Christiane Endler', position: 'GOL', rating: 92 }, { name: 'Ellie Carpenter', position: 'LD', rating: 90 },
      { name: 'Vanessa Gilles', position: 'ZAG', rating: 89 }, { name: 'Selma Bacha', position: 'LE', rating: 90 },
      { name: 'Lindsey Horan', position: 'MC', rating: 91 }, { name: 'Melchie Dumornay', position: 'MEI', rating: 91 },
      { name: 'Kadidiatou Diani', position: 'PD', rating: 91 }, { name: 'Eugénie Le Sommer', position: 'PE', rating: 90 },
    ],
  },
  {
    id: 'chelsea-feminino', name: 'Chelsea Feminino', era: 'A era Emma Hayes em Londres',
    coach: { name: 'Emma Hayes', rating: 93, style: 'Gestão de elenco e jogo posicional' }, formation: '4-3-3', group: 'feminino',
    playerNames: ['Lucy Bronze', 'Keira Walsh', 'Sam Kerr'],
    inlinePlayers: [
      { name: 'Hannah Hampton', position: 'GOL', rating: 90 }, { name: 'Millie Bright', position: 'ZAG', rating: 90 },
      { name: 'Nathalie Björn', position: 'ZAG', rating: 89 }, { name: 'Niamh Charles', position: 'LE', rating: 88 },
      { name: 'Erin Cuthbert', position: 'MC', rating: 89 }, { name: 'Sjoeke Nüsken', position: 'MC', rating: 88 },
      { name: 'Lauren James', position: 'PD', rating: 92 }, { name: 'Guro Reiten', position: 'PE', rating: 90 },
    ],
  },
  {
    id: 'lendas-feminino', name: 'Lendas do Futebol Feminino', era: 'O XI histórico delas',
    coach: { name: 'Sarina Wiegman', rating: 93, style: 'Organização e coragem' }, formation: '4-3-3', group: 'lendas-fem-misto',
    playerNames: ['Hope Solo', 'Lucy Bronze', 'Wendie Renard', 'Mapi León', 'Sakina Karchaoui', 'Formiga', 'Aitana Bonmatí', 'Alexia Putellas', 'Caroline Graham Hansen', 'Sam Kerr', 'Marta'],
  },
  {
    id: 'lendas-misto', name: 'Lendas Misto', era: 'Elas e eles no mesmo XI, estilo FIFA',
    coach: { name: 'Sarina Wiegman', rating: 93, style: 'Organização e coragem' }, formation: '4-3-3', group: 'lendas-fem-misto',
    playerNames: ['Manuel Neuer', 'Lucy Bronze', 'Franz Beckenbauer', 'Wendie Renard', 'Roberto Carlos', 'Formiga', 'Aitana Bonmatí', 'Lionel Messi', 'Sam Kerr', 'Pelé', 'Marta'],
  },
];

export interface LegendSquadPlayer {
  card: LegendCard;
  role: string;
  penalty: number;
  effectiveRating: number;
  /** Convidado: carta ainda bloqueada completando o XI de quem começou agora. */
  guest: boolean;
}

export interface LegendSquad {
  id: string;
  name: string;
  era: string;
  coach: LegendCoach;
  formation: TacticalFormation;
  players: LegendSquadPlayer[];
  /** Média do OVR efetivo do XI. */
  strength: number;
  attack: number;
  defense: number;
}

function cardByName(name: string): LegendCard | undefined {
  return LEGEND_CARDS.find((c) => c.name === name);
}

/** Encaixa 11 cartas nas vagas da formação pelo melhor OVR efetivo total.
 * Atribuição ótima por DP sobre subconjuntos (11 vagas = 22 mil estados):
 * o encaixe guloso trocava defensor com atacante quando o XI vinha
 * desequilibrado (convidado de quem ainda não tem carta). */
export function assignLegendLineup(
  cards: { card: LegendCard; guest: boolean }[],
  formation: TacticalFormation,
  guestPenalty = 0,
): LegendSquadPlayer[] {
  const roles = getFormationRoles(formation);
  const n = Math.min(cards.length, roles.length);
  if (!n) return [];
  const score = (cardIndex: number, slotIndex: number) => {
    const entry = cards[cardIndex];
    const penalty = positionPenaltyValue(entry.card.position as never, roles[slotIndex]);
    const effective = entry.card.rating - penalty - (entry.guest ? guestPenalty : 0);
    return effective * 100 - penalty * 15;
  };
  // dp[mask] = melhor pontuação usando as cartas do mask nas primeiras
  // popcount(mask) vagas.
  const size = 1 << cards.length;
  const dp = new Float64Array(size).fill(-Infinity);
  const choice = new Int8Array(size).fill(-1);
  dp[0] = 0;
  for (let mask = 0; mask < size; mask++) {
    if (dp[mask] === -Infinity) continue;
    const slot = [...Array(cards.length)].reduce((acc, _, i) => acc + ((mask >> i) & 1), 0);
    if (slot >= n) continue;
    for (let i = 0; i < cards.length; i++) {
      if (mask & (1 << i)) continue;
      const next = mask | (1 << i);
      const value = dp[mask] + score(i, slot);
      if (value > dp[next]) {
        dp[next] = value;
        choice[next] = i;
      }
    }
  }
  let bestMask = 0;
  for (let mask = 0; mask < size; mask++) {
    const used = [...Array(cards.length)].reduce((acc, _, i) => acc + ((mask >> i) & 1), 0);
    if (used === n && dp[mask] > dp[bestMask]) bestMask = mask;
  }
  const assigned: number[] = new Array(n).fill(-1);
  let mask = bestMask;
  for (let slot = n - 1; slot >= 0; slot--) {
    const cardIndex = choice[mask];
    assigned[slot] = cardIndex;
    mask &= ~(1 << cardIndex);
  }
  return assigned.map((cardIndex, slotIndex) => {
    const entry = cards[cardIndex];
    const penalty = positionPenaltyValue(entry.card.position as never, roles[slotIndex]);
    return {
      card: entry.card,
      role: roles[slotIndex],
      penalty,
      effectiveRating: Math.max(35, entry.card.rating - penalty - (entry.guest ? guestPenalty : 0)),
      guest: entry.guest,
    };
  });
}

function squadFromCards(
  meta: { id: string; name: string; era: string; coach: LegendCoach; formation: TacticalFormation },
  cards: { card: LegendCard; guest: boolean }[],
  guestPenalty = 0,
): LegendSquad {
  const players = assignLegendLineup(cards, meta.formation, guestPenalty);
  const avg = (list: LegendSquadPlayer[]) =>
    list.length ? list.reduce((acc, p) => acc + p.effectiveRating, 0) / list.length : 0;
  const attack = players.filter((p) => ['ATA', 'MEI'].includes(positionGroup(p.role) || ''));
  const defense = players.filter((p) => ['DEF', 'GOL'].includes(positionGroup(p.role) || ''));
  return {
    ...meta,
    players,
    strength: Number(avg(players).toFixed(1)),
    attack: Number((attack.length ? avg(attack) : avg(players)).toFixed(1)),
    defense: Number((defense.length ? avg(defense) : avg(players)).toFixed(1)),
  };
}

/** Time lendário histórico pronto pra entrar em campo. */
export function legendTeamSquad(def: LegendTeamDef): LegendSquad {
  const cards = def.playerNames
    .map((name) => cardByName(name))
    .filter((c): c is LegendCard => Boolean(c))
    .map((card) => ({ card, guest: false }));
  for (const p of def.inlinePlayers ?? []) {
    cards.push({
      card: {
        id: `inline-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: p.name, era: def.era, position: p.position, rating: p.rating,
        initials: p.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase(),
        rarity: 'ouro', legacyPointsRequired: 0, trainingBonus: 0, gender: 'feminino',
      },
      guest: false,
    });
  }
  return squadFromCards(def, cards);
}

/**
 * Time dos sonhos do jogador: só cartas desbloqueadas entram como titulares
 * de verdade. Quem ainda não tem 11 cartas completa com convidados (as
 * cartas bloqueadas mais fracas, marcadas na tela) pra poder jogar desde o
 * primeiro dia — conforme o legado cresce, o convidado sai e a lenda entra.
 * `picks` (ids escolhidos na prancheta) manda quando válido.
 */
export function dreamTeamSquad(input: {
  unlockedIds: string[];
  formation: TacticalFormation;
  picks?: string[];
  name?: string;
}): LegendSquad {
  const unlocked = new Set(input.unlockedIds);
  const chosen: { card: LegendCard; guest: boolean }[] = [];
  const used = new Set<string>();
  for (const id of input.picks || []) {
    const card = getLegendCard(id);
    if (!card || used.has(card.id) || chosen.length >= 11) continue;
    chosen.push({ card, guest: !unlocked.has(card.id) });
    used.add(card.id);
  }
  if (chosen.length < 11) {
    // Melhor XI possível: melhor carta de cada grupo que a formação pede,
    // senão o auto-montar enche de atacante e a defesa nasce improvisada.
    const pool = LEGEND_CARDS
      .filter((c) => unlocked.has(c.id) && !used.has(c.id))
      .sort((a, b) => b.rating - a.rating);
    const neededGroups = getFormationRoles(input.formation)
      .map((role) => positionGroup(role))
      .filter((g): g is NonNullable<typeof g> => Boolean(g));
    for (const entry of chosen) {
      const group = positionGroup(entry.card.position);
      const idx = group ? neededGroups.indexOf(group) : -1;
      if (idx >= 0) neededGroups.splice(idx, 1);
    }
    for (const group of neededGroups) {
      if (chosen.length >= 11) break;
      const best = pool.find((c) => !used.has(c.id) && positionGroup(c.position) === group);
      if (best) {
        chosen.push({ card: best, guest: false });
        used.add(best.id);
      }
    }
    for (const card of pool) {
      if (chosen.length >= 11) break;
      if (used.has(card.id)) continue;
      chosen.push({ card, guest: false });
      used.add(card.id);
    }
  }
  if (chosen.length < 11) {
    // Convidado entra na posição certa: o mais fraco de cada grupo que falta,
    // pra defesa não nascer com atacante improvisado perdendo 15 de OVR.
    const guests = [...LEGEND_CARDS]
      .filter((c) => !used.has(c.id))
      .sort((a, b) => a.rating - b.rating || a.name.localeCompare(b.name));
    const neededGroups = getFormationRoles(input.formation)
      .map((role) => positionGroup(role))
      .filter((g): g is NonNullable<typeof g> => Boolean(g));
    for (const entry of chosen) {
      const group = positionGroup(entry.card.position);
      const idx = group ? neededGroups.indexOf(group) : -1;
      if (idx >= 0) neededGroups.splice(idx, 1);
    }
    for (const group of neededGroups) {
      if (chosen.length >= 11) break;
      const guest = guests.find((c) => !used.has(c.id) && positionGroup(c.position) === group);
      if (guest) {
        chosen.push({ card: guest, guest: true });
        used.add(guest.id);
      }
    }
    for (const card of guests) {
      if (chosen.length >= 11) break;
      if (used.has(card.id)) continue;
      chosen.push({ card, guest: true });
      used.add(card.id);
    }
  }
  return squadFromCards(
    {
      id: 'meu-time-dos-sonhos',
      name: input.name || 'Meu Time dos Sonhos',
      era: 'Montado com tuas cartas desbloqueadas',
      coach: { name: 'Você', rating: 88, style: 'Teu esquema, tuas lendas' },
      formation: input.formation,
    },
    chosen,
    // Convidado sem entrosamento: -4 de OVR efetivo até a carta ser tua.
    4,
  );
}

export interface LegendGoalEvent {
  minute: number;
  teamId: string;
  scorer: string;
  assist?: string;
}

export interface LegendMatchResult {
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  /** Mata-mata: empate decide nos pênaltis. */
  penalties?: { home: number; away: number };
  winnerId: string;
  goals: LegendGoalEvent[];
  matchupLabel: string;
}

const SCORER_WEIGHT: Record<string, number> = {
  ATA: 10, PE: 7, PD: 7, MEI: 5, MC: 3, VOL: 1.4, LD: 1.1, LE: 1.1, ZAG: 0.8, GOL: 0.008, // raríssimo
};
const ASSIST_WEIGHT: Record<string, number> = {
  MEI: 8, PE: 7, PD: 7, MC: 6, LD: 4, LE: 4, ATA: 3.5, VOL: 2.5, ZAG: 0.7, GOL: 0.15,
};

function pickByWeight(
  players: LegendSquadPlayer[],
  weights: Record<string, number>,
  rng: () => number,
  excludeId?: string,
): LegendSquadPlayer | undefined {
  const scored = players
    .filter((p) => p.card.id !== excludeId)
    .map((p) => ({
      p,
      weight: (weights[p.card.position] ?? 1) * Math.pow(Math.max(1, p.effectiveRating - 80), 1.6),
    }))
    .filter((e) => e.weight > 0);
  if (!scored.length) return undefined;
  const total = scored.reduce((acc, e) => acc + e.weight, 0);
  let roll = rng() * total;
  for (const entry of scored) {
    roll -= entry.weight;
    if (roll <= 0) return entry.p;
  }
  return scored[scored.length - 1].p;
}

/**
 * Partida do Modo Lendas: força por setor + confronto de formações + técnico,
 * gols por Poisson calibrado do quickSim. Craque pesa no gol (peso cresce
 * com o OVR efetivo), mas zebra continua possível.
 */
export function simulateLegendMatch(
  home: LegendSquad,
  away: LegendSquad,
  rng: () => number = Math.random,
): LegendMatchResult {
  const matchup = formationMatchup(home.formation, away.formation);
  const coachDiff = (home.coach.rating - away.coach.rating) * 0.06;
  const homeAttack = home.attack + matchup.bonus + coachDiff;
  const homeDefense = home.defense + matchup.bonus * 0.6 + coachDiff * 0.6;
  const awayAttack = away.attack - matchup.bonus - coachDiff;
  const awayDefense = away.defense - matchup.bonus * 0.6 - coachDiff * 0.6;
  const { homeLambda, awayLambda } = expectedGoals(homeAttack, homeDefense, awayAttack, awayDefense);
  const homeGoals = poissonSample(homeLambda, rng);
  const awayGoals = poissonSample(awayLambda, rng);

  const goals: LegendGoalEvent[] = [];
  const addGoals = (squad: LegendSquad, count: number) => {
    for (let i = 0; i < count; i++) {
      const scorer = pickByWeight(squad.players, SCORER_WEIGHT, rng);
      if (!scorer) continue;
      const assist = rng() < 0.72
        ? pickByWeight(squad.players, ASSIST_WEIGHT, rng, scorer.card.id)
        : undefined;
      goals.push({
        minute: 1 + Math.floor(rng() * 90),
        teamId: squad.id,
        scorer: scorer.card.name,
        assist: assist?.card.name,
      });
    }
  };
  addGoals(home, homeGoals);
  addGoals(away, awayGoals);
  goals.sort((a, b) => a.minute - b.minute);

  let penalties: LegendMatchResult['penalties'];
  let winnerId = homeGoals > awayGoals ? home.id : away.id;
  if (homeGoals === awayGoals) {
    // Pênaltis: leve vantagem pra quem tem mais força, sem determinismo.
    const homeEdge = 0.5 + (home.strength - away.strength) * 0.012;
    let h = 0;
    let a = 0;
    for (let i = 0; i < 5; i++) {
      if (rng() < 0.72 + (homeEdge - 0.5) * 0.4) h++;
      if (rng() < 0.72 - (homeEdge - 0.5) * 0.4) a++;
    }
    if (h === a) {
      if (rng() < homeEdge) h++; else a++;
    }
    penalties = { home: h, away: a };
    winnerId = h > a ? home.id : away.id;
  }

  return {
    homeId: home.id,
    awayId: away.id,
    homeGoals,
    awayGoals,
    penalties,
    winnerId,
    goals,
    matchupLabel: matchup.label,
  };
}

// ---------------------------------------------------------------------------
// Torneio curto: quartas → semi → final. O jogador entra com o time dos
// sonhos e os 7 lendários completam a chave (sorteio embaralha os rivais).
// ---------------------------------------------------------------------------

export interface LegendTournamentMatch {
  round: 'quartas' | 'semi' | 'final';
  homeId: string;
  awayId: string;
  result?: LegendMatchResult;
}

export interface LegendTournament {
  matches: LegendTournamentMatch[];
  championId?: string;
}

export function createLegendTournament(
  dreamId: string,
  rng: () => number = Math.random,
): LegendTournament {
  // Sorteio com presença garantida (Lote 3A): 4 históricos + 2 clubes
  // femininos + 1 entre Lendas Feminino/Misto. Sem isso o conteúdo novo
  // poderia não aparecer justamente pra quem foi ver ele.
  const shuffle = (list: LegendTeamDef[]) => [...list].sort(() => rng() - 0.5);
  const rivals = [
    ...shuffle(LEGEND_TEAMS.filter((t) => !t.group)).slice(0, 4),
    ...shuffle(LEGEND_TEAMS.filter((t) => t.group === 'feminino')).slice(0, 2),
    ...shuffle(LEGEND_TEAMS.filter((t) => t.group === 'lendas-fem-misto')).slice(0, 1),
  ].sort(() => rng() - 0.5);
  const ids = [dreamId, ...rivals.map((t) => t.id)];
  const matches: LegendTournamentMatch[] = [];
  for (let i = 0; i < 4; i++) {
    matches.push({ round: 'quartas', homeId: ids[i * 2], awayId: ids[i * 2 + 1] });
  }
  return { matches };
}

/** Joga a próxima partida pendente e monta a fase seguinte quando fecha. */
export function playNextLegendMatch(
  tournament: LegendTournament,
  squads: Map<string, LegendSquad>,
  rng: () => number = Math.random,
): LegendTournament {
  const matches = tournament.matches.map((m) => ({ ...m }));
  const pending = matches.find((m) => !m.result);
  if (!pending) return { matches, championId: tournament.championId };
  const home = squads.get(pending.homeId);
  const away = squads.get(pending.awayId);
  if (!home || !away) return { matches, championId: tournament.championId };
  pending.result = simulateLegendMatch(home, away, rng);

  const round = pending.round;
  const roundMatches = matches.filter((m) => m.round === round);
  let championId = tournament.championId;
  if (roundMatches.every((m) => m.result)) {
    if (round === 'final') {
      championId = roundMatches[0].result!.winnerId;
    } else {
      const nextRound = round === 'quartas' ? 'semi' : 'final';
      if (!matches.some((m) => m.round === nextRound)) {
        const winners = roundMatches.map((m) => m.result!.winnerId);
        for (let i = 0; i < winners.length; i += 2) {
          matches.push({ round: nextRound, homeId: winners[i], awayId: winners[i + 1] });
        }
      }
    }
  }
  return { matches, championId };
}
