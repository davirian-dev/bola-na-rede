// ==============================================================================
// BOLA NA REDE: CARREIRA - REGRAS DE ECONOMIA (src/engine/economyRules.ts)
// Lógica pura e testável que fecha os exploits de economia:
// - Patrocínio: 1 contrato por categoria + requisito de reputação/OVR.
// - Sondagem de transferência: janela, cooldown e interesse por OVR do clube.
// - Treino em minigame: limite semanal de ganhos, sem gol/assistência de carreira.
// - Mercado do treinador: janela, recusa por valor, teto de elenco/salário.
// - Gate free/pro: clube inicial free só na Série D (validado na store).
// ==============================================================================

import type { Club, Division, Player, SponsorContract } from '@/types/game';

// ------------------------------------------------------------------------------
// Janela de transferências (mesma regra já usada no advanceWeek/dilemmaEngine)
// ------------------------------------------------------------------------------

/** Janelas: semanas 1–6 (início) e 22–26 (meio da temporada). */
export function isTransferWindowOpen(week: number): boolean {
  return (week >= 1 && week <= 6) || (week >= 22 && week <= 26);
}

/** Semana absoluta para cooldown atravessando a virada de temporada. */
export function absoluteWeek(seasonYear: number, week: number): number {
  return seasonYear * 48 + week;
}

// ------------------------------------------------------------------------------
// Patrocínios
// ------------------------------------------------------------------------------

export interface SponsorEligibility {
  ok: boolean;
  message: string;
}

/**
 * Um patrocinador por categoria (exclusividade) e requisito mínimo de
 * reputação + overall. `contract` deve ser a oferta canônica do catálogo,
 * nunca valores vindos da UI.
 */
export function checkSponsorEligibility(
  contract: SponsorContract,
  player: { reputation: number; overall: number; sponsors?: SponsorContract[] }
): SponsorEligibility {
  const active = player.sponsors || [];
  if (active.some((s) => s.id === contract.id)) {
    return { ok: false, message: 'Você já possui contrato ativo com esta marca!' };
  }
  const category = contract.category || 'lifestyle';
  const conflicting = active.find((s) => (s.category || 'lifestyle') === category);
  if (conflicting) {
    return {
      ok: false,
      message: `Exclusividade de categoria: você já tem ${conflicting.brandName} (${category}). Aguarde o contrato vencer para trocar de marca.`,
    };
  }
  const minReputation = contract.minReputation ?? 0;
  const minOverall = contract.minOverall ?? 0;
  if (player.reputation < minReputation || player.overall < minOverall) {
    return {
      ok: false,
      message: `${contract.brandName} exige reputação ${minReputation} e OVR ${minOverall} (você tem reputação ${player.reputation} e OVR ${player.overall}).`,
    };
  }
  return { ok: true, message: 'Elegível.' };
}

/**
 * Renda semanal de patrocínio. Saves antigos podem ter vários contratos da
 * mesma categoria (exploit antigo): só o maior de cada categoria paga, sem
 * apagar nenhum contrato do save.
 */
export function sponsorWeeklyIncome(sponsors: SponsorContract[] | undefined, goalsThisWeek: number): number {
  const bestByCategory = new Map<string, SponsorContract>();
  for (const sponsor of sponsors || []) {
    const category = sponsor.category || 'lifestyle';
    const current = bestByCategory.get(category);
    if (!current || sponsor.weeklyPay > current.weeklyPay) {
      bestByCategory.set(category, sponsor);
    }
  }
  let total = 0;
  for (const sponsor of bestByCategory.values()) {
    total += sponsor.weeklyPay + sponsor.goalBonus * Math.max(0, goalsThisWeek);
  }
  return total;
}

// ------------------------------------------------------------------------------
// Sondagem de transferência (modo jogador/treinador)
// ------------------------------------------------------------------------------

/** Semanas de espera entre uma sondagem e outra (aceita, recusada ou vazia). */
export const TRANSFER_PROBE_COOLDOWN_WEEKS = 6;

const DIVISION_RANK: Record<Division, number> = {
  D: 1, C: 2, B: 3, A: 4,
  CHAMPIONSHIP: 4, SEGUNDA_ESP: 4, SERIE_B_ITA: 4, BUNDESLIGA_2: 4, LIGUE_2: 4,
  HOLANDA: 4, ARGENTINA: 4, MEXICO: 4, MLS: 4, MUNDO: 4,
  EUROPA: 5, PL: 5, LALIGA: 5, SERIE_A_ITA: 5, BUNDESLIGA: 5, LIGUE_1: 5,
  SAUDI_PRO: 5, PORTUGAL: 5, SELECOES: 5,
};

export function divisionRank(division: Division): number {
  return DIVISION_RANK[division] || 1;
}

/** OVR mínimo para um clube se interessar pelo atleta. */
export function clubMinOverallForInterest(club: Pick<Club, 'division' | 'reputation'>): number {
  const byRank: Record<number, number> = { 1: 48, 2: 56, 3: 64, 4: 72, 5: 80 };
  const base = byRank[divisionRank(club.division)] ?? 72;
  // Clube mais reputado dentro da divisão exige um pouco mais.
  const reputationAdj = Math.round(((club.reputation ?? 50) - 60) / 10);
  return base + Math.max(-3, Math.min(4, reputationAdj));
}

/** Teto salarial semanal plausível por nível de clube. */
export function clubWageCap(club: Pick<Club, 'division'>): number {
  const byRank: Record<number, number> = { 1: 9000, 2: 22000, 3: 65000, 4: 280000, 5: 700000 };
  return byRank[divisionRank(club.division)] ?? 65000;
}

export interface TransferInterest {
  interested: boolean;
  reason: string;
}

/**
 * Interesse real do clube: sem seleção nacional, sem clube atual, OVR do
 * atleta compatível e salário atual abaixo do teto do clube (senão não há
 * proposta melhor a fazer).
 */
export function checkClubInterest(
  club: Club,
  athlete: { overall: number; weeklyWage: number; currentClubId?: string; reputation?: number; age?: number }
): TransferInterest {
  if (club.isNationalTeam || club.division === 'SELECOES') {
    return { interested: false, reason: 'Seleção nacional não contrata por sondagem.' };
  }
  if (athlete.currentClubId && club.id === athlete.currentClubId) {
    return { interested: false, reason: 'Clube atual.' };
  }
  // Late game: veterano famoso ainda recebe proposta (experiência/vestiário
  // valem), mesmo com OVR caindo — sem isso carreira morre sem mercado aos 34+.
  const veteranBonus = (athlete.age ?? 0) >= 34 ? 4 : (athlete.age ?? 0) >= 32 ? 2 : 0;
  const minOverall = clubMinOverallForInterest(club) - veteranBonus
    - Math.min(6, Math.floor(Math.max(0, (athlete.reputation ?? 0) - 40) / 10)); // fama/legado abre portas
  if (athlete.overall < minOverall) {
    return {
      interested: false,
      reason: `${club.name} só sonda atletas de OVR ${minOverall}+ (seu OVR é ${athlete.overall}).`,
    };
  }
  if (athlete.weeklyWage >= clubWageCap(club) * ((athlete.age ?? 0) >= 34 ? 1.3 : 1)) {
    return {
      interested: false,
      reason: `${club.name} não consegue cobrir seu salário atual.`,
    };
  }
  return { interested: true, reason: 'Interesse confirmado.' };
}

/**
 * Salário oferecido: melhora moderada (15–45%) limitada ao teto do clube,
 * em vez do multiplicador composto antigo de 1,6–2,4x a cada sondagem.
 * Com o atleta informado, a oferta também ancora no salário justo da
 * divisão alvo (85–100% do justo): antes quem ganhava R$ 3 mil na Série D
 * recebia ~R$ 4 mil de clube da Série A cujo justo p/ o OVR dele era
 * R$ 60 mil — o salário estacionava junto com o OVR e a proposta de salto
 * não pagava o salto. Sem atleta (legado/harness), vale só a melhora %.
 */
export function offeredWageFor(
  club: Pick<Club, 'division'>,
  currentWage: number,
  rng: () => number = Math.random,
  athlete?: { overall: number; reputation?: number },
): number {
  const cap = clubWageCap(club);
  const multiplier = 1.15 + rng() * 0.3;
  let offered = Math.max(currentWage * multiplier, currentWage + 500);
  if (athlete) {
    const fair = fairWeeklyWage({
      overall: athlete.overall, division: club.division, reputation: athlete.reputation,
    });
    offered = Math.max(offered, fair * (0.85 + rng() * 0.15));
  }
  return Math.min(cap, Math.round(offered));
}

/**
 * Escolhe quem sonda entre os clubes interessados: salto de divisão pesa
 * muito mais que troca lateral. Antes era sorteio uniforme entre todos os
 * interessados — a maioria era clube da mesma divisão, a decisão automática
 * recusava a lateral e a janela/cooldown queimava sem proposta de salto
 * (carreira simulada estacionava na Série B/C com OVR p/ subir).
 */
export function pickTransferCandidate<T extends Pick<Club, 'division' | 'reputation'>>(
  candidates: T[],
  currentRank: number,
  rng: () => number = Math.random,
): T | undefined {
  if (!candidates.length) return undefined;
  const weighted = candidates.map((club) => {
    const jump = divisionRank(club.division) - currentRank;
    const weight = jump > 0 ? 1 + jump * 6 : 1;
    return { club, weight: weight * (0.7 + (club.reputation ?? 50) / 100) };
  });
  const total = weighted.reduce((acc, w) => acc + w.weight, 0);
  let roll = rng() * total;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) return entry.club;
  }
  return weighted[weighted.length - 1].club;
}

/** Luvas proporcionais ao salário oferecido (4–8 semanas). */
export function signingBonusFor(offeredWage: number, rng: () => number = Math.random): number {
  return Math.round(offeredWage * (4 + rng() * 4));
}

// ------------------------------------------------------------------------------
// Treino em minigame
// ------------------------------------------------------------------------------

/** Ganhos de atributo por semana via minigame de treino. */
export const TRAINING_WEEKLY_GAIN_LIMIT = 3;
/** Freestyle: limiar p/ recompensa semanal (atributo via pool de treino). */
export const FREESTYLE_REWARD_SCORE = 6000;
export const FREESTYLE_REWARD_CHAIN = 6;
/** Meta do freestyle sobe com a divisão: estrela da elite não farma recompensa
 *  com score de pelada; jogador da Série D não precisa de score de craque. */
export function freestyleRewardScoreForDivision(division?: Division | string): number {
  const rank = divisionRank((division || 'D') as Division);
  return Math.round(FREESTYLE_REWARD_SCORE * [0, 0.8, 0.9, 1, 1.15, 1.3][rank] / 100) * 100;
}

export const TRAINING_SKILL_TO_ATTRIBUTE: Record<string, string> = {
  shooting: 'finishing',
  passing: 'passing',
  dribbling: 'dribbling',
  pace: 'pace',
  physical: 'defending',
  // Desempenho→carreira: altinha/embaixadinha treinam controle (drible);
  // equilíbrio treina posicionamento/postura.
  controle: 'dribbling',
  equilibrio: 'positioning',
};

/** Teto de atributo alcançável só farmando minigame de treino. */
export function trainingAttributeCap(potential: number): number {
  return Math.min(99, Math.max(60, potential + 5));
}

// ------------------------------------------------------------------------------
// Mercado do treinador
// ------------------------------------------------------------------------------

/** Teto de elenco profissional. */
export const MAX_SQUAD_SIZE = 30;
/** Elenco mínimo para poder vender. */
export const MIN_SQUAD_SIZE = 15;
/** Proposta mínima aceita pelo clube vendedor (% do valor de mercado). */
export const MIN_FEE_RATIO = 0.8;
/** Venda não pode render mais que isto (% do valor de mercado). */
export const MAX_SALE_RATIO = 1.1;

export interface MarketCheck {
  ok: boolean;
  message: string;
  /** Valor mínimo que o vendedor aceita (quando aplicável). */
  minFee?: number;
}

/**
 * Validação de compra no mercado do treinador. `player` deve ser o registro
 * canônico (elenco do vendedor ou agente livre do catálogo), nunca o objeto
 * vindo da UI com valor adulterado.
 */
export function checkManagerBuy(params: {
  buyer: Club;
  seller: Club | null;
  player: Player;
  fee: number;
  week: number;
  alreadySignedFreeAgent?: boolean;
}): MarketCheck {
  const { buyer, seller, player, fee, week } = params;
  if (!isTransferWindowOpen(week)) {
    return { ok: false, message: 'Janela de transferências fechada. Janelas: semanas 1–6 e 22–26.' };
  }
  if (seller && seller.id === buyer.id) {
    return { ok: false, message: 'O jogador já pertence ao seu clube.' };
  }
  if ((buyer.roster || []).some((p) => p.id === player.id)) {
    return { ok: false, message: 'O jogador já está no seu elenco.' };
  }
  if (params.alreadySignedFreeAgent) {
    return { ok: false, message: 'Este agente livre já assinou com um clube e saiu do mercado.' };
  }
  if ((buyer.roster || []).length >= MAX_SQUAD_SIZE) {
    return { ok: false, message: `Elenco no teto de ${MAX_SQUAD_SIZE} atletas. Venda alguém antes de contratar.` };
  }
  const wageCap = Math.max(8000, Math.round((buyer.wageBudget || 0) * 0.3));
  // Folha total: a tela de finanças mostrava o teto, mas a compra ignorava.
  // Fair-play interno: folha projetada não passa de 115% do orçamento salarial.
  const currentWageBill = (buyer.roster || []).reduce((acc, p) => acc + (p.wage || 0), 0);
  const wageBillCap = Math.round((buyer.wageBudget || 0) * 1.15);
  if (wageBillCap > 0 && currentWageBill + player.wage > wageBillCap) {
    return {
      ok: false,
      message: `Folha salarial estourada: R$ ${(currentWageBill + player.wage).toLocaleString('pt-BR')}/semana passaria do teto de R$ ${wageBillCap.toLocaleString('pt-BR')} da diretoria. Venda ou empreste alguém antes.`,
    };
  }
  if (player.wage > wageCap) {
    return {
      ok: false,
      message: `Salário de R$ ${player.wage.toLocaleString('pt-BR')}/semana acima do teto salarial do clube (R$ ${wageCap.toLocaleString('pt-BR')}).`,
    };
  }
  if (!Number.isFinite(fee) || fee < 0) {
    return { ok: false, message: 'Valor de proposta inválido.' };
  }
  if (seller) {
    const minFee = Math.round((player.marketValue || 0) * MIN_FEE_RATIO);
    if (fee < minFee) {
      return {
        ok: false,
        minFee,
        message: `${seller.name} recusou: proposta abaixo do mínimo de R$ ${minFee.toLocaleString('pt-BR')} (80% do valor de mercado).`,
      };
    }
  } else {
    // Agente livre não tem passe, mas assina com luvas: R$ 0 não contrata craque.
    const minFee = player.wage * 2;
    if (fee < minFee) {
      return {
        ok: false,
        minFee,
        message: `O empresário recusou: agente livre exige luvas mínimas de R$ ${minFee.toLocaleString('pt-BR')}.`,
      };
    }
  }
  if (buyer.budget < fee) {
    return {
      ok: false,
      message: `Orçamento insuficiente! Você precisa de R$ ${fee.toLocaleString('pt-BR')} e o clube tem R$ ${buyer.budget.toLocaleString('pt-BR')}.`,
    };
  }
  return { ok: true, message: 'Proposta aceita.' };
}

export function checkManagerSell(params: {
  club: Club;
  player: Player;
  fee: number;
  week: number;
}): MarketCheck {
  const { club, player, fee, week } = params;
  if (!isTransferWindowOpen(week)) {
    return { ok: false, message: 'Janela de transferências fechada. Janelas: semanas 1–6 e 22–26.' };
  }
  if ((club.roster || []).length <= MIN_SQUAD_SIZE) {
    return { ok: false, message: `Você não pode vender com elenco de ${MIN_SQUAD_SIZE} ou menos atletas.` };
  }
  if (!Number.isFinite(fee) || fee < 0) {
    return { ok: false, message: 'Valor de venda inválido.' };
  }
  const maxFee = Math.round((player.marketValue || 0) * MAX_SALE_RATIO);
  if (fee > maxFee) {
    return {
      ok: false,
      message: `Nenhum clube paga R$ ${fee.toLocaleString('pt-BR')} por ${player.name}: o teto de mercado é R$ ${maxFee.toLocaleString('pt-BR')}.`,
    };
  }
  return { ok: true, message: 'Venda aceita.' };
}

// ------------------------------------------------------------------------------
// Gate free/pro do clube inicial
// ------------------------------------------------------------------------------

/** Free começa na Série D; qualquer outra divisão/seleção é PRO. */
export function isClubAllowedForPlan(club: Pick<Club, 'division' | 'isNationalTeam'>, planTier: 'free' | 'pro'): boolean {
  if (planTier === 'pro') return true;
  return club.division === 'D' && !club.isNationalTeam;
}

/**
 * Resolve o clube inicial validando o plano na store (a busca da UI não é
 * a única barreira). Clube inválido/bloqueado cai para o primeiro clube
 * permitido, preservando a criação da carreira.
 */
export function resolveStartingClub(
  clubs: Record<string, Club>,
  clubId: string,
  planTier: 'free' | 'pro'
): Club | undefined {
  const requested = clubs[clubId];
  if (requested && isClubAllowedForPlan(requested, planTier)) return requested;
  const allowed = Object.values(clubs).filter((c) => isClubAllowedForPlan(c, planTier));
  return allowed.find((c) => c.division === 'D') || allowed[0] || requested;
}

// ------------------------------------------------------------------------------
// Salário justo, renegociação e custo de vida (simulação de carreira)
// ------------------------------------------------------------------------------
const DIVISION_BASE_WAGE: Record<number, number> = { 1: 2500, 2: 6000, 3: 18000, 4: 60000, 5: 150000 };
const DIVISION_BENCH_OVR: Record<number, number> = { 1: 62, 2: 68, 3: 74, 4: 80, 5: 86 };

/** Salário semanal justo por OVR + divisão + reputação (teto do clube). */
export function fairWeeklyWage(input: { overall: number; division: Division; reputation?: number; isYouthTeam?: boolean }): number {
  if (input.isYouthTeam) return 1200;
  const rank = divisionRank(input.division);
  const base = DIVISION_BASE_WAGE[rank] ?? 18000;
  const bench = DIVISION_BENCH_OVR[rank] ?? 74;
  const ovrFactor = Math.exp((input.overall - bench) / 12);
  const repFactor = 0.8 + Math.max(0, Math.min(100, input.reputation ?? 40)) / 250;
  return Math.max(800, Math.min(clubWageCap({ division: input.division }), Math.round(base * ovrFactor * repFactor)));
}

/** Renegociação na virada: anda 65% rumo ao justo se a diferença passa de 10%. */
export function renegotiateWage(current: number, input: Parameters<typeof fairWeeklyWage>[0]): { wage: number; changed: boolean } {
  const fair = fairWeeklyWage(input);
  if (Math.abs(fair - current) <= Math.max(300, current * 0.1)) return { wage: current, changed: false };
  const wage = Math.round(current + (fair - current) * 0.65);
  return { wage, changed: wage !== current };
}

/** Custo de vida semanal: base + 35% do salário (banco não só sobe). */
export function weeklyLivingCost(weeklyWage: number): number {
  return Math.round(600 + Math.max(0, weeklyWage) * 0.35);
}
