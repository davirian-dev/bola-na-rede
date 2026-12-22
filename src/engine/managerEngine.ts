// ==============================================================================
// BOLA NA REDE: CARREIRA - MODO TREINADOR QUE IMPORTA (src/engine/managerEngine.ts)
// Onda B: escalação/tática/moral/energia entram na força do time; treino
// individual aplica XP fracionário de verdade; finanças semanais reais
// (bilheteria/TV/patrocínio × salários/comissão/operação); diretoria com
// objetivo, aviso e demissão. Lógica pura e testável.
// ==============================================================================

import {
  Club,
  ManagerCareerProfile,
  ManagerFinanceLedger,
  Player,
  PlayerAttributes,
} from '@/types/game';
import { calculateOverall } from '@/lib/calculations';
import { applyFractionalGain, AttributeKey, baseGrowthForAge } from './progression';
import { signatureEffect } from './starPower';
import { coachAttributes, coachImpact, coachStyleFitBonus } from './coachImpact';
import { chemistryEffectiveBonus, formBonus, macroAttributes } from '@/lib/ovrModel';
import { assignLineupToFormation, formationOfClub } from './formationEngine';
import { getFormationRoles, positionPenaltyValue } from './positionEngine';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Formação padrão dos titulares: melhor de cada posição (4-3-3). */
export const STARTER_FORMATION = ['GOL','LD','ZAG','ZAG','LE','VOL','MC','MEI','PD','ATA','PE'] as const;


/**
 * 11 titulares de verdade, por posição: seleção/clube entra com o melhor
 * goleiro, zaga, laterais, meio e ataque que tem — nunca 5 atacantes e
 * nenhum zagueiro só porque o OVR deles é maior. Lineup escolhido pelo
 * treinador (11 válidos com goleiro) é respeitado; lesionado/suspenso sai
 * e o reserva da posição entra.
 */
export function selectLineup(club: Club, isYouth = false): Player[] {
  const roster = (isYouth ? club.youthRoster : club.roster) || [];
  const available = roster.filter((p) => !p.isInjured && !p.isSuspended && !(p.injuryWeeks && p.injuryWeeks > 0));
  const pool = available.length >= 11 ? available : roster;
  const byId = new Map(pool.map((p) => [p.id, p]));

  const chosenLineup = (club.lineup || [])
    .map((id) => byId.get(id))
    .filter((p): p is Player => !!p)
    .filter((p, i, arr) => arr.findIndex((q) => q.id === p.id) === i);
  const formation = formationOfClub(club);
  if (chosenLineup.length >= 11 && chosenLineup.slice(0, 11).some((p) => p.position === 'GOL')) {
    // Escalação escolhida é respeitada, ordenada pelas vagas da formação
    // (prancheta e partida enxergam o mesmo encaixe/fora de posição).
    return assignLineupToFormation(chosenLineup.slice(0, 11), formation).map((a) => a.player);
  }

  // Sem escalação fechada: melhor XI p/ as vagas da formação do clube
  // (antes era 4-3-3 fixo p/ todo mundo, formação não mandava em nada).
  // Guloso por vaga com penalidade leve — caminho quente da simulação.
  const roles = getFormationRoles(formation);
  const remaining = [...pool];
  const chosen: Player[] = [];
  for (const role of roles) {
    let bestIdx = -1;
    let bestScore = -Infinity;
    remaining.forEach((player, idx) => {
      const penalty = positionPenaltyValue(player.position, role);
      if (role !== 'GOL' && player.position === 'GOL' && remaining.some((c) => c.position !== 'GOL')) return;
      const score = (player.overall - penalty) * 100 - penalty * 15
        + (chosenLineup.some((c) => c.id === player.id) ? 50 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    if (bestIdx < 0) break;
    chosen.push(remaining.splice(bestIdx, 1)[0]);
  }
  return chosen.slice(0, 11);
}

export interface ManagerMatchContext {
  clubId: string;
  philosophy?: string;
  formation?: string;
  highPressure?: boolean;
  squadMorale?: number;
  entrosamento?: number;
  tacticalFamiliarity?: number;
  goldPlayStyle?: string;
  archetype?: string;
  /** Onda C: bônus de relação elenco/torcida (OVR, teto ±1,2). */
  relationshipBonus?: number;
}

export interface TeamStrength {
  /** Força efetiva (OVR médio ajustado) usada na simulação. */
  effective: number;
  attack: number;
  defense: number;
  baseAverage: number;
}

export interface TeamStrengthOptions {
  /** Semente da partida p/ seta de forma (sem ela, forma neutra — ranking). */
  matchSeed?: string | number;
  /** Entrosamento 0-100 (seleção ~70, clube 85). Sem valor, neutro. */
  chemistry?: number;
}

/**
 * Força do time = escalação real × energia/moral individual, mais o contexto
 * do treinador (filosofia, pressão, entrosamento, familiaridade, moral do
 * elenco). Filosofia ofensiva ataca mais e defende menos — trade-off real.
 */
export function teamStrength(
  club: Club,
  lineup: Player[],
  manager?: ManagerMatchContext,
  options?: TeamStrengthOptions,
): TeamStrength {
  const players = lineup.length ? lineup : selectLineup(club);
  // Seta de forma estilo PES: fase do dia por jogador/partida, gestão de
  // elenco do técnico desloca a sorte. Efeito escalado (0,6) p/ não virar
  // loteria — excelente +1,8 efetivo, péssima -2,4.
  const gestao = coachAttributes(club.coachRating, club.coachStyle, club.coachName).gestaoElenco;
  // Fora de posição perde OVR efetivo de verdade (antes era só desenho na
  // prancheta): encaixe nas vagas da formação vigente do clube/treinador.
  const penaltyByPlayerId = new Map(
    assignLineupToFormation(players, formationOfClub(club, manager))
      .map((a) => [a.player.id, a.penalty]),
  );
  const adjusted = players.map((p) => {
    const energyFactor = 0.92 + 0.08 * clamp(p.energy ?? 80, 0, 100) / 100;
    const moraleFactor = 0.97 + 0.03 * clamp(p.morale ?? 70, 0, 100) / 100;
    const form = options?.matchSeed !== undefined
      ? formBonus(p.id, options.matchSeed, gestao) * 0.6
      : 0;
    return (p.overall - (penaltyByPlayerId.get(p.id) || 0) + form) * energyFactor * moraleFactor;
  });
  const baseAverage = adjusted.reduce((a, b) => a + b, 0) / (adjusted.length || 1);

  // Assinatura de craque ROUBADA, mas com retorno decrescente no time:
  // a maior pesa inteira, as outras 35%, teto 1.5 — um elenco de lendas
  // destaca sem transformar a tabela em hierarquia determinística.
  const sigTotal = (kind:'attack'|'defense') => {
    const values = players.map((p)=>signatureEffect(p)[kind]).sort((a,b)=>b-a);
    return Math.min(1.5, values.reduce((a,v,i)=>a + v * (i===0 ? 1 : 0.35), 0));
  };
  const sigAttack = sigTotal('attack');
  const sigDefense = sigTotal('defense');
  let attack = baseAverage + sigAttack;
  let defense = baseAverage + sigDefense;
  let effective = baseAverage + (sigAttack+sigDefense)/2;

  // Capitão em campo: liderança (idade + OVR) segura o time — bônus
  // pequeno e com teto, some se o capitão estiver fora da escalação.
  const captain = players.find((p) => p.id === club.captainPlayerId);
  if (captain) {
    const leadership = Math.min(0.35, Math.max(0, (captain.age - 26) * 0.02 + (captain.overall - 72) * 0.01));
    defense += leadership;
    effective += leadership * 0.7;
  }

  // OVR do técnico NPC pesa de verdade (Pep 94 ≈ +1,14, genérico 65 ≈ -0,60,
  // estilo inclina ataque/defesa). Se o usuário é o treinador do clube, o
  // contexto dele substitui o NPC — sem somar os dois.
  if (!(manager && manager.clubId === club.id)) {
    const coach = coachImpact(club.coachRating, club.coachStyle);
    effective += coach.effective;
    attack += coach.attack;
    defense += coach.defense;
    // Encaixe estilo × elenco (proficiência): posse sem passe cobra,
    // pressão com time rápido/forte rende. Teto ±1,0 anti-hierarquia.
    let rit = 0; let pas = 0; let def = 0; let fis = 0;
    for (const p of players) {
      const macro = macroAttributes(p.attributes);
      rit += macro.rit; pas += macro.pas; def += macro.def; fis += macro.fis;
    }
    const n = players.length || 1;
    const fit = coachStyleFitBonus(club.coachRating, club.coachStyle, club.coachName, {
      rit: rit / n, pas: pas / n, def: def / n, fis: fis / n,
    });
    effective += fit;
    attack += fit;
    defense += fit;
  }

  // Entrosamento: seleção treina pouco (base 70 ≈ -0,9), clube é neutro (85).
  if (options?.chemistry !== undefined) {
    const chemistryBonus = chemistryEffectiveBonus(options.chemistry);
    effective += chemistryBonus;
    attack += chemistryBonus;
    defense += chemistryBonus;
  }

  if (manager && manager.clubId === club.id) {
    const morale = clamp(manager.squadMorale ?? 65, 0, 100);
    const entrosamento = clamp(manager.entrosamento ?? 65, 0, 100);
    const familiarity = clamp(manager.tacticalFamiliarity ?? 55, 0, 100);
    // Moral/entrosamento/familiaridade: ±~1,5 OVR no total.
    effective += (morale - 65) * 0.02 + (entrosamento - 65) * 0.015 + (familiarity - 55) * 0.012;
    attack += (morale - 65) * 0.02;
    defense += (entrosamento - 65) * 0.015;

    switch (manager.philosophy) {
      case 'attacking':
        attack += 1.6; defense -= 1.1; effective += 0.3;
        break;
      case 'defensive':
        defense += 1.6; attack -= 1.1; effective += 0.3;
        break;
      case 'possession':
        attack += 0.7; defense += 0.7; effective += 0.6;
        break;
      default:
        effective += 0.2;
    }
    if (manager.highPressure) {
      attack += 0.9; defense -= 0.5; effective += 0.2;
    }
    if (manager.archetype === 'strategist') effective += 0.8;
    if (manager.archetype === 'pragmatic') { defense += 0.9; effective += 0.3; }
    if (manager.archetype === 'motivator') { attack += 0.5; effective += 0.3; }
    if (manager.goldPlayStyle === 'mastermind_gold') effective += 0.5;
    if (manager.goldPlayStyle === 'iron_wall_gold') defense += 0.7;
    if (manager.goldPlayStyle === 'heavy_press_gold') attack += 0.6;
    if (manager.goldPlayStyle === 'inspire_gold') effective += 0.3;
    const relBonus = clamp(manager.relationshipBonus ?? 0, -1.2, 1.2);
    effective += relBonus;
    attack += relBonus * 0.6;
    defense += relBonus * 0.4;
  }

  return {
    effective: Number(effective.toFixed(2)),
    attack: Number(attack.toFixed(2)),
    defense: Number(defense.toFixed(2)),
    baseAverage: Number(baseAverage.toFixed(2)),
  };
}

// ---------------------------------------------------------------------------
// Treino individual do treinador: foco escolhido vira XP fracionário real.
// ---------------------------------------------------------------------------

const MANAGER_FOCUS_ATTRIBUTES: Record<string, AttributeKey[]> = {
  defense: ['defending', 'tackling'],
  positioning: ['positioning', 'defending'],
  physical: ['jumping', 'heading'],
  passing: ['passing', 'playmaker'],
  heading: ['heading', 'jumping'],
  pace: ['pace', 'dribbling'],
  crossing: ['crossing', 'passing'],
  vision: ['playmaker', 'passing'],
  dribbling: ['dribbling', 'pace'],
  shooting: ['finishing', 'shooting'],
};

/**
 * Aplica uma semana de treino individual ao elenco (titulares, reservas e
 * base). CT melhor = ganho maior; formador de talentos acelera jovens.
 * Retorna o clube atualizado e quantos pontos inteiros subiram no total.
 */
export function applyManagerTraining(
  club: Club,
  playerFocus: Record<string, string>,
  options?: { ctLevel?: number; archetype?: string; goldPlayStyle?: string },
): { club: Club; pointsGained: number; playersTrained: number } {
  const ctLevel = clamp(options?.ctLevel ?? 1, 1, 5);
  const ctFactor = 0.75 + ctLevel * 0.18; // CT1 ≈0,93 · CT5 ≈1,65
  let pointsGained = 0;
  let playersTrained = 0;

  const trainList = (list: Player[]): Player[] => list.map((player) => {
    const focus = playerFocus[player.id];
    if (!focus || !MANAGER_FOCUS_ATTRIBUTES[focus]) return player;
    playersTrained++;
    const attrs: PlayerAttributes = { ...player.attributes };
    const progress = { ...(player.trainingProgress || {}) };
    let ageFactor = baseGrowthForAge(player.age) * 1.6;
    if (options?.archetype === 'talent_developer' && player.age <= 23) ageFactor *= 1.5;
    if (options?.goldPlayStyle === 'scout_gold' && player.isYouth) ageFactor *= 1.4;
    const cap = Math.min(99, player.potential + 5);
    MANAGER_FOCUS_ATTRIBUTES[focus].forEach((attr, i) => {
      pointsGained += applyFractionalGain(attrs, progress, attr, ageFactor * ctFactor * (i === 0 ? 1 : 0.6), cap);
    });
    return {
      ...player,
      attributes: attrs,
      trainingProgress: progress,
      overall: calculateOverall(player.position, attrs),
      energy: clamp((player.energy ?? 80) + 8, 0, 100),
    };
  });

  const roster = trainList(club.roster || []);
  const youthRoster = trainList(club.youthRoster || []);
  return { club: { ...club, roster, youthRoster }, pointsGained, playersTrained };
}

// ---------------------------------------------------------------------------
// Finanças semanais reais
// ---------------------------------------------------------------------------

export function emptyFinanceLedger(seasonYear: number): ManagerFinanceLedger {
  return {
    seasonYear, weeks: 0,
    ticketRevenue: 0, tvRevenue: 0, sponsorRevenue: 0, prizeRevenue: 0, playerSales: 0,
    wages: 0, staffCosts: 0, operatingCosts: 0, playerPurchases: 0,
    lastWeekNet: 0,
  };
}

const DIVISION_TV_WEEKLY: Record<string, number> = {
  A: 1_450_000, B: 520_000, C: 210_000, D: 70_000,
  PL: 3_200_000, LALIGA: 2_600_000, SERIE_A_ITA: 2_200_000, BUNDESLIGA: 2_400_000, LIGUE_1: 1_800_000,
};

export interface WeeklyFinanceInput {
  club: Club;
  manager: ManagerCareerProfile;
  seasonYear: number;
  /** Jogou em casa nesta semana (bilheteria só no mando). */
  playedHome: boolean;
  won?: boolean;
  drew?: boolean;
  /** Público estimado 0–1 da capacidade (moral da torcida/preço). */
  attendanceRate?: number;
}

export interface WeeklyFinanceResult {
  ledger: ManagerFinanceLedger;
  budgetDelta: number;
  breakdown: {
    ticketRevenue: number; tvRevenue: number; sponsorRevenue: number; prizeRevenue: number;
    wages: number; staffCosts: number; operatingCosts: number; net: number;
    attendance: number; fanDelta: number;
  };
}

/**
 * Uma semana de caixa: bilheteria (mando × preço × ocupação), TV e patrocínio
 * por divisão/reputação/marketing, bicho por resultado; salários reais do
 * elenco, comissão técnica e operação. Gestor financeiro rende +5% na receita.
 */
export function weeklyClubFinances(input: WeeklyFinanceInput): WeeklyFinanceResult {
  const { club, manager } = input;
  const stadium = manager.stadiumUpgrades || { comfortLevel: 1, vipLevel: 1, marketingLevel: 1, ticketPrice: 50 };
  const ticketPrice = clamp(stadium.ticketPrice || 50, 10, 400);
  const fanApproval = clamp(manager.fanApproval ?? manager.fansConfidence ?? 70, 0, 100);
  // Elasticidade de verdade: antes preço 400 rendia 2,4x o preço 50
  // (fator linear com piso) e o ótimo era sempre o teto. Curva de demanda:
  // ótimo de bilheteria perto de R$40-70; acima disso público cai mais
  // rápido que o preço sobe, e a torcida ainda cobra (fanDelta).
  const priceFactor = clamp(Math.pow(60 / ticketPrice, 1.3), 0.05, 1.3);
  const attendance = input.attendanceRate !== undefined
    ? clamp(input.attendanceRate, 0, 1)
    : clamp((0.42 + fanApproval / 160 + stadium.comfortLevel * 0.035) * priceFactor, 0.04, 0.98);
  const vipBonus = 1 + (stadium.vipLevel - 1) * 0.09;
  const ticketRevenue = input.playedHome
    ? Math.round((club.stadiumCapacity || 10000) * attendance * ticketPrice * vipBonus)
    : 0;

  const tvRevenue = Math.round((DIVISION_TV_WEEKLY[club.division] ?? 300_000) * (0.55 + club.reputation / 110));
  const sponsorRevenue = Math.round(
    (club.reputation * club.reputation * 15) * (0.7 + stadium.marketingLevel * 0.22),
  );
  const prizeRevenue = input.won ? Math.round(tvRevenue * 0.16) : input.drew ? Math.round(tvRevenue * 0.05) : 0;

  const revenueFactor = manager.archetype === 'financial_manager' ? 1.05 : 1;
  const totalRevenue = Math.round((ticketRevenue + tvRevenue + sponsorRevenue + prizeRevenue) * revenueFactor);

  const wages = (club.roster || []).reduce((acc, p) => acc + (p.wage || 0), 0)
    + (club.youthRoster || []).reduce((acc, p) => acc + Math.round((p.wage || 0) * 0.4), 0);
  const staffCosts = Math.round(38_000 + club.reputation * 900);
  const operatingCosts = Math.round(24_000 + (club.stadiumCapacity || 10000) * 1.1 + stadium.comfortLevel * 6_000);
  const net = totalRevenue - wages - staffCosts - operatingCosts;

  const prev = manager.financeLedger && manager.financeLedger.seasonYear === input.seasonYear
    ? manager.financeLedger
    : emptyFinanceLedger(input.seasonYear);
  const ledger: ManagerFinanceLedger = {
    ...prev,
    weeks: prev.weeks + 1,
    ticketRevenue: prev.ticketRevenue + Math.round(ticketRevenue * revenueFactor),
    tvRevenue: prev.tvRevenue + Math.round(tvRevenue * revenueFactor),
    sponsorRevenue: prev.sponsorRevenue + Math.round(sponsorRevenue * revenueFactor),
    prizeRevenue: prev.prizeRevenue + Math.round(prizeRevenue * revenueFactor),
    wages: prev.wages + wages,
    staffCosts: prev.staffCosts + staffCosts,
    operatingCosts: prev.operatingCosts + operatingCosts,
    lastWeekNet: net,
  };

  return {
    ledger,
    budgetDelta: net,
    breakdown: {
      ticketRevenue: Math.round(ticketRevenue * revenueFactor),
      tvRevenue: Math.round(tvRevenue * revenueFactor),
      sponsorRevenue: Math.round(sponsorRevenue * revenueFactor),
      prizeRevenue: Math.round(prizeRevenue * revenueFactor),
      wages, staffCosts, operatingCosts, net,
      attendance,
      // Ingresso caro corrói a torcida; preço popular aproxima.
      fanDelta: input.playedHome ? (ticketPrice > 160 ? -3 : ticketPrice > 110 ? -2 : ticketPrice > 80 ? -1 : ticketPrice <= 35 ? 1 : 0) : 0,
    },
  };
}

// ---------------------------------------------------------------------------
// Diretoria: objetivo, confiança, aviso e demissão
// ---------------------------------------------------------------------------

export function boardObjectiveFor(club: Club): { label: string; targetPosition: number } {
  const rep = club.reputation;
  if (club.division === 'A') {
    if (rep >= 88) return { label: 'Brigar pelo título da Série A (G4)', targetPosition: 4 };
    if (rep >= 78) return { label: 'Classificar para a Libertadores (G6)', targetPosition: 6 };
    if (rep >= 68) return { label: 'Terminar na primeira metade (G10)', targetPosition: 10 };
    return { label: 'Permanecer na Série A (fora do Z4)', targetPosition: 16 };
  }
  if (club.division === 'B' || club.division === 'C') {
    return rep >= 62
      ? { label: `Conquistar o acesso na Série ${club.division} (G4)`, targetPosition: 4 }
      : { label: `Terminar na primeira metade da Série ${club.division} (G10)`, targetPosition: 10 };
  }
  if (club.division === 'D') return { label: 'Chegar às semifinais da Série D (acesso)', targetPosition: 4 };
  return { label: 'Terminar na primeira metade da tabela', targetPosition: 10 };
}

export interface BoardEvaluation {
  boardConfidence: number;
  warning?: string;
  dismissed: boolean;
  dismissedReason?: string;
}

/**
 * Confiança da diretoria reage a resultado, posição × objetivo e caixa.
 * Abaixo de 25: ultimato. Abaixo de 10 (ou caixa muito negativo com
 * confiança baixa): demissão de verdade — o cargo acaba.
 */
export function evaluateBoard(input: {
  manager: ManagerCareerProfile;
  club: Club;
  position?: number;
  tableSize?: number;
  won: boolean;
  drew: boolean;
  week: number;
  budget: number;
}): BoardEvaluation {
  const { manager, club } = input;
  const objective = boardObjectiveFor(club);
  let confidence = manager.boardConfidence ?? 70;

  // Calibragem pós-simulação: gigante em 14º pressiona, mas não demite na
  // 1ª temporada com campanha mediana (11V/14E/10D caía pra 11 e demitia).
  // Resultado pesa, posição × objetivo só cobra depois da semana 8 e a
  // confiança regride devagar pra 55 (paciência, não memória infinita).
  if (input.won) confidence += 2.6;
  else if (input.drew) confidence += 0.4;
  else confidence -= 3.0;

  if (input.position !== undefined && input.tableSize && input.week >= 8) {
    const gap = input.position - objective.targetPosition;
    if (gap <= 0) confidence += 0.8;
    else if (gap >= 8) confidence -= 1.2;
    else if (gap >= 4) confidence -= 0.6;
    const relegationZone = input.position > input.tableSize - 4;
    if (relegationZone && input.week >= 16) confidence -= 1.2;
  }
  if (input.budget < 0) confidence -= 2;
  if (manager.archetype === 'pragmatic') confidence += 0.4; // diretoria paciente
  confidence += (55 - confidence) * 0.02;

  confidence = clamp(Math.round(confidence * 10) / 10, 0, 100);

  const dismissed = confidence < 10 || (confidence < 16 && input.budget < -5_000_000);
  const warning = !dismissed && confidence < 25
    ? `Ultimato da diretoria: confiança em ${Math.round(confidence)}%. Objetivo: ${objective.label}. Resultados ruins seguidos custam o cargo.`
    : undefined;

  return {
    boardConfidence: confidence,
    warning,
    dismissed,
    dismissedReason: dismissed
      ? `A diretoria do ${club.name} demitiu ${manager.name}: confiança em ${Math.round(confidence)}% e objetivo (${objective.label}) fora de alcance.`
      : undefined,
  };
}

/** Torcida reage a resultado e clássico, com regressão pra 60: gigante em
 *  14º não fica com 96% de aprovação só pelo legado do técnico. */
export function evaluateFans(input: {
  current: number; won: boolean; drew: boolean; isDerby?: boolean;
}): number {
  let fans = input.current;
  if (input.won) fans += input.isDerby ? 4.1 : 1.6;
  else if (input.drew) fans -= input.isDerby ? 1.2 : 0.4;
  else fans -= input.isDerby ? 4.4 : 2.4;
  fans += (60 - fans) * 0.015;
  return Math.max(10, Math.min(100, Math.round(fans * 10) / 10));
}


/**
 * Reputação do técnico (0-100): deriva devagar p/ a média de diretoria e
 * torcida e reage ao resultado — antes era número parado da criação.
 * Demissão derruba; sequência boa constrói nome p/ clubes maiores.
 */
export function nextManagerReputation(params: {
  current: number; boardConfidence: number; fanApproval: number;
  won: boolean; drew: boolean; dismissed?: boolean;
}): number {
  const target = (params.boardConfidence + params.fanApproval) / 2;
  const drift = Math.sign(target - params.current) * Math.min(1.5, Math.abs(target - params.current) * 0.08);
  const result = params.won ? 0.8 : params.drew ? 0.1 : -0.9;
  const dismissal = params.dismissed ? -12 : 0;
  return Math.max(5, Math.min(99, Math.round((params.current + drift + result + dismissal) * 10) / 10));
}
