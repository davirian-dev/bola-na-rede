// ==============================================================================
// BOLA NA REDE: CARREIRA - QUICK MATCH SIMULATION ENGINE (src/engine/quickSim.ts)
// ==============================================================================

import { isUserPlayerEvent } from '@/lib/userIdentity';
import { 
  Club, 
  Player, 
  PlayerCareerProfile,
  Fixture, 
  GoalEvent, 
  CardEvent,
  OffsideEvent,
  GameState, 
  LeagueStanding, 
  TopScorer, 
  CompetitionType,
  Division,
  CustomUserMatchResult,
  OnFireStreak,
  SpecialMatchEvent
} from '@/types/game';
import {
  competitionChampion,
  countsForStandings,
  isSlotId,
  KNOCKOUT_STAGES,
  resolveKnockoutSlots,
} from './calendar';
import { ManagerMatchContext, selectLineup, teamStrength } from './managerEngine';
import { BRAZIL_NATIONAL_TEAM_ID, isUserNationalFixture, nationalTeamChemistry, syncNationalSquad } from './nationalTeam';
import { coachComebackChance } from './coachImpact';
import { formationMatchup, formationOfClub } from './formationEngine';
import { deriveRelationships, relationshipGameplayEffects } from './careerStory';
import { DIRECT_RED_REASONS, SECOND_YELLOW_REASONS, YELLOW_REASONS, pickReason } from './injuryDiscipline';
import { earnedSignatureLevel, signatureEffect, withSignatureLevel } from './starPower';
import { clutchMultiplier, signatureMomentFor } from './signatureMoment';
import { trimLeaders } from './competitionLeaders';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Amostra de Poisson (gols são contagem: 0x0 existe, goleada é rara). */
export function poissonSample(lambda: number, rng: () => number = Math.random): number {
  const limit = Math.exp(-clamp(lambda, 0.02, 6));
  let k = 0;
  let prob = 1;
  do {
    k++;
    prob *= rng();
  } while (prob > limit && k < 12);
  return Math.min(8, k - 1);
}

/**
 * Gols esperados calibrados (Onda B, Monte Carlo):
 * iguais -> mandante ~45% / empate ~27% / visitante ~29%, ~2,5 gols, 0x0 ~8%;
 * +10 OVR -> ~70% de vitória (antes 87%: tabela era hierarquia determinística).
 * A diferença de força é comprimida (expoente 0,9) p/ zebra continuar possível.
 */
export function expectedGoals(homeAttack: number, homeDefense: number, awayAttack: number, awayDefense: number) {
  const compress = (diff: number) => Math.sign(diff) * Math.pow(Math.abs(diff), 0.9);
  const homeLambda = clamp(1.42 * Math.exp(0.05 * compress(homeAttack - awayDefense)), 0.18, 3.6);
  const awayLambda = clamp(1.08 * Math.exp(0.05 * compress(awayAttack - homeDefense)), 0.14, 3.2);
  return { homeLambda, awayLambda };
}

/**
 * Nota base da partida simulada: OVR do jogador vs nível do adversário.
 * Antes era 5,8–6,4 uniforme p/ todo mundo — craque dominando a Série D
 * tirava a mesma nota de reserva fora de nível, a progressão lia nota
 * <6,5 (×0,7) quase toda semana no caminho silencioso e a carreira
 * estacionava; nos momentos a base é 6,5+bônus. Agora dominar a divisão
 * rende nota 7+, jogar acima do nível cobra nota <6, e no nível fica
 * ~6,3 (titular normal), com gol/assistência/clean sheet por cima.
 */
export function simulatedBaseRating(overall: number, opponentOverall: number, noise: number): number {
  const edge = clamp((overall - opponentOverall) * 0.05, -0.75, 0.95);
  return Number((6.05 + edge + clamp(noise, 0, 1) * 0.5).toFixed(1));
}

export interface SimulatedRatingInput {
  overall: number;
  opponentOverall: number;
  position: string;
  goals: number;
  assists: number;
  cleanSheet: boolean;
  won: boolean;
  lost: boolean;
  yellowCard?: boolean;
  noise: number;
}

/** Nota final simulada (mesmos bônus do simulateMatch) p/ harness/teste. */
export function simulatedMatchRating(input: SimulatedRatingInput): number {
  let rating = simulatedBaseRating(input.overall, input.opponentOverall, input.noise);
  rating += input.goals * 1.2 + input.assists * 0.7;
  if (input.cleanSheet && ['GOL', 'ZAG', 'LD', 'LE'].includes(input.position)) rating += 0.8;
  if (input.yellowCard) rating -= 0.3;
  rating += input.won ? 0.25 : input.lost ? -0.25 : 0;
  return Number(clamp(rating, 3.5, 10).toFixed(1));
}

export const SCORER_WEIGHT: Record<string, number> = {
  // Menos concentrado (auditoria estrutural 24/12): ATA 10 fazia artilheiro
  // da Série A de 42–49 gols/temporada; prior realista é 20–32.
  ATA: 7, PE: 5.5, PD: 5.5, MEI: 4.5, MC: 3, VOL: 1.4, LD: 1.1, LE: 1.1, ZAG: 0.8,
  // Goleiro: gol raríssimo especial (falta cobrada / cabeça no escanteio
  // do último lance) — ~0,025% dos gols, ~1 a cada 4 temporadas de liga.
  // Batedor oficial goleiro (estilo Rogério Ceni) já marcava pelo caminho
  // de bola parada acima; isto é o lance improvável de quem não bate.
  GOL: 0.008,
};

/**
 * Fatia de autoria do usuário: overall manda, não um multiplicador fixo.
 * Antes 1,7× (2,4× com especialidade) fazia ATA de 18 anos/OVR ~65 levar
 * ~45% dos gols do time (29 gols no ano 1, 66 no auge, Melhor do Mundo
 * todo ano desde a estreia). Agora: OVR 65 ≈ 0,92×, 75 ≈ 1,08×,
 * 85 ≈ 1,25×, 95 ≈ 1,42×; especialidade +15%. Craque decide mais,
 * promessa não nasce artilheira do país.
 */
export function userAuthorshipBoost(overall: number, hasSpecialty: boolean): number {
  return clamp(0.82 + (overall - 60) * 0.017, 0.75, 1.5) * (hasSpecialty ? 1.15 : 1);
}
const ASSIST_WEIGHT: Record<string, number> = {
  MEI: 8, PE: 7, PD: 7, MC: 6, LD: 4, LE: 4, ATA: 3.5, VOL: 2.5, ZAG: 0.7, GOL: 0.15,
};

/** Sorteio ponderado por posição/OVR (goleiro só no lance raríssimo). */
export function pickWeightedPlayer(
  lineup: Player[],
  weights: Record<string, number>,
  rng: () => number = Math.random,
  boost?: (player: Player) => number,
): Player | undefined {
  const scored = lineup
    .map((player) => ({
      player,
      weight: (weights[player.position] ?? 1) * (0.55 + player.overall / 75) * (boost ? boost(player) : 1),
    }))
    .filter((entry) => entry.weight > 0);
  if (!scored.length) return undefined;
  const total = scored.reduce((acc, entry) => acc + entry.weight, 0);
  let roll = rng() * total;
  for (const entry of scored) {
    roll -= entry.weight;
    if (roll <= 0) return entry.player;
  }
  return scored[scored.length - 1].player;
}

export interface ChanceCreatedEvent {
  playerId: string;
  playerName: string;
  clubId: string;
  count: number;
}

interface MatchSimResult {
  /** Pedra-papel-tesoura das formações aplicado nesta partida. */
  formationMatchup?: { homeFormation: string; awayFormation: string; bonus: number; label: string };
  homeGoals: number;
  awayGoals: number;
  scorers: GoalEvent[];
  chancesCreated: ChanceCreatedEvent[];
  cards: CardEvent[];
  offsides: OffsideEvent[];
  playerRatings: Record<string, number>;
  mvpPlayerId: string;
}

/**
 * Simula uma partida isolada de forma matemática, realista e determinística
 */
export function simulateMatch(
  homeClub: Club,
  awayClub: Club,
  isYouth: boolean = false,
  userPlayerId?: string,
  userState?: {
    playerSpecialties?: string[];
    managerClubId?: string;
    managerArchetype?: string;
    playerProfile?: PlayerCareerProfile;
    onFireStreak?: OnFireStreak;
    specialMatchEvent?: SpecialMatchEvent;
    /** Contexto completo do treinador (tática/moral/entrosamento). */
    managerContext?: ManagerMatchContext;
    /** Clube onde o usuário joga esta partida (ex.: seleção convocada). */
    userClubOverrideId?: string;
    /** Onda C: bônus de relação elenco/torcida na força (OVR, ±1,2). */
    relationshipBonus?: number;
    /** Semente da partida p/ seta de forma determinística. */
    matchSeed?: string | number;
    /** Entrosamento (seleção ~70, clube 85 neutro). */
    homeChemistry?: number;
    awayChemistry?: number;
    rng?: () => number;
  }
): MatchSimResult {
  const rng = userState?.rng ?? Math.random;
  // 11 titulares de verdade: escalação escolhida, sem lesionado/suspenso
  // (antes era roster.slice(0,11) ignorando lineup, lesão, energia e moral).
  const homeLineup = selectLineup(homeClub, isYouth);
  const awayLineup = selectLineup(awayClub, isYouth);

  // Garante que o atleta do usuário esteja no time titular do seu clube se for sua partida
  const userProfile = userState?.playerProfile;
  const userClubId = userState?.userClubOverrideId || userProfile?.clubId;
  // Lesionado/suspenso NÃO é forçado na escalação (antes entrava mesmo no DM).
  const userUnavailable = !!userProfile?.isInjured || (userProfile?.suspensionMatches ?? 0) > 0 || !!userProfile?.isFreeAgent;
  const userEligibleForFixture = !userUnavailable
    && (!!userState?.userClubOverrideId || Boolean(userProfile?.isYouthTeam) === isYouth);
  if (userPlayerId && userProfile && userEligibleForFixture && (userClubId === homeClub.id || userClubId === awayClub.id)) {
    const isUserHome = userClubId === homeClub.id;
    const targetLineup = isUserHome ? homeLineup : awayLineup;

    // Bônus do estado "Em Chamas 🔥" (+2 Overall e Atributos em campo)
    let calculatedOvr = userProfile.overall;
    if (userState?.onFireStreak?.isOnFire) {
      calculatedOvr = Math.min(99, calculatedOvr + 2);
    }
    // Onda C: ambiente (elenco/torcida) mexe no rendimento efetivo.
    calculatedOvr = clamp(calculatedOvr + (userState?.relationshipBonus ?? 0), 30, 99);
    // Moral/energia com custo de verdade no OVR efetivo (teto ±2):
    // exausto ou cabisbaixo rende menos; voando de moral, um empurrão.
    const energyFx = userProfile.energy < 35 ? -2 : userProfile.energy < 55 ? -1 : 0;
    const moraleFx = userProfile.morale < 35 ? -1 : userProfile.morale >= 85 ? 1 : 0;
    calculatedOvr = clamp(calculatedOvr + energyFx + moraleFx, 30, 99);
    // Assinatura do usuário em 3 níveis CONQUISTADOS em campo (produção,
    // nota, fama, OVR): não nasce roubado, vira roubado.
    const earnedTraits = withSignatureLevel(
      userProfile.signatureTraits,
      earnedSignatureLevel({ overall: calculatedOvr, reputation: userProfile.reputation, awardPoints: userProfile.awardSignaturePoints, stats: userProfile.careerStats ?? userProfile.stats }),
    );
    const existingIdx = targetLineup.findIndex((p) => p.id === userPlayerId);
    if (existingIdx >= 0) {
      targetLineup[existingIdx] = { ...targetLineup[existingIdx], overall: calculatedOvr, signatureTraits: earnedTraits };
    }

    if (!targetLineup.some((p) => p.id === userPlayerId)) {
      const userPlayer: Player = {
        id: userProfile.id,
        name: userProfile.name,
        nickname: userProfile.nickname,
        age: userProfile.age,
        position: userProfile.position,
        attributes: userProfile.attributes,
        overall: calculatedOvr,
        potential: userProfile.potential,
        energy: userProfile.energy,
        morale: userProfile.morale,
        marketValue: 1500000,
        wage: userProfile.weeklyWage,
        contractWeeks: 52,
        isYouth: userProfile.isYouthTeam,
        jerseyNumber: userProfile.jerseyNumber,
        signatureTraits: earnedTraits,
        stats: {
          goals: userProfile.stats?.goals || 0,
          assists: userProfile.stats?.assists || 0,
          matches: userProfile.stats?.matchesPlayed || 0,
          averageRating: userProfile.stats?.averageRating || 6.0,
        },
      };

      const replaceIdx = userPlayer.position === 'GOL'
        ? targetLineup.findIndex((p) => p.position === 'GOL')
        : targetLineup.findIndex((p) => p.position !== 'GOL');

      if (replaceIdx >= 0) {
        targetLineup[replaceIdx] = userPlayer;
      } else {
        targetLineup.push(userPlayer);
      }
    }
  }

  // Força ataque/defesa: escalação real × energia/moral + contexto do
  // treinador (filosofia, pressão alta, entrosamento, familiaridade).
  const managerContext: ManagerMatchContext | undefined = userState?.managerContext
    || (userState?.managerClubId
      ? { clubId: userState.managerClubId, archetype: userState.managerArchetype }
      : undefined);
  const matchSeed = userState?.matchSeed ?? `${homeClub.id}x${awayClub.id}`;
  const homeStrength = teamStrength(homeClub, homeLineup, managerContext, {
    matchSeed, chemistry: userState?.homeChemistry,
  });
  const awayStrength = teamStrength(awayClub, awayLineup, managerContext, {
    matchSeed, chemistry: userState?.awayChemistry,
  });

  // Pedra-papel-tesoura: formação que encaixa ganha +0,8 de força no
  // confronto (ataque e defesa), a outra perde — teto p/ não decidir sozinho.
  const homeFormation = formationOfClub(homeClub, managerContext);
  const awayFormation = formationOfClub(awayClub, managerContext);
  const matchup = formationMatchup(homeFormation, awayFormation);
  const { homeLambda, awayLambda } = expectedGoals(
    homeStrength.attack + matchup.bonus, homeStrength.defense + matchup.bonus * 0.6,
    awayStrength.attack - matchup.bonus, awayStrength.defense - matchup.bonus * 0.6,
  );
  let homeGoals = poissonSample(homeLambda, rng);
  let awayGoals = poissonSample(awayLambda, rng);

  // Leitura de jogo do técnico: perdendo por 1, banco bom reage no 2º tempo.
  if (homeGoals + 1 === awayGoals && rng() < coachComebackChance(homeClub.coachRating, homeClub.coachStyle, homeClub.coachName)) homeGoals += 1;
  else if (awayGoals + 1 === homeGoals && rng() < coachComebackChance(awayClub.coachRating, awayClub.coachStyle, awayClub.coachName)) awayGoals += 1;

  // Motivador: reação ocasional quando atrás/empatado (efeito menor que antes).
  if (managerContext?.archetype === 'motivator') {
    if (managerContext.clubId === homeClub.id && homeGoals <= awayGoals && rng() < 0.16) homeGoals += 1;
    if (managerContext.clubId === awayClub.id && awayGoals <= homeGoals && rng() < 0.16) awayGoals += 1;
  }

  const scorers: GoalEvent[] = [];
  const playerRatings: Record<string, number> = {};

  // Notas base dos titulares: OVR vs nível do adversário (ver
  // simulatedBaseRating) — não mais uniforme 5,8–6,4 p/ todo mundo.
  const avgOverall = (lineup: Player[]) =>
    lineup.length ? lineup.reduce((acc, p) => acc + p.overall, 0) / lineup.length : 65;
  const homeAvg = avgOverall(homeLineup);
  const awayAvg = avgOverall(awayLineup);
  homeLineup.forEach((p) => {
    let baseRating = simulatedBaseRating(p.overall, awayAvg, Math.random());
    if (userPlayerId && p.id === userPlayerId && userState?.playerSpecialties?.includes('speed')) {
      baseRating += 0.3;
    }
    playerRatings[p.id] = Number(baseRating.toFixed(1));
  });
  awayLineup.forEach((p) => {
    let baseRating = simulatedBaseRating(p.overall, homeAvg, Math.random());
    if (userPlayerId && p.id === userPlayerId && userState?.playerSpecialties?.includes('speed')) {
      baseRating += 0.3;
    }
    playerRatings[p.id] = Number(baseRating.toFixed(1));
  });

  // Autor/assistente ponderados por posição e OVR (antes uniforme no pool
  // ofensivo, com o usuário levando 22–45% dos gols de graça).
  const assignGoals = (teamLineup: Player[], count: number, clubId: string, club?: Club) => {
    // Clutch: reta final de jogo apertado (ou clássico) — craque/lenda pesa
    // mais na autoria/assistência e o gol sai carimbado pra tela mostrar.
    const bigMatch = userState?.specialMatchEvent?.type === 'high_stakes_derby';
    const goalDiff = Math.abs(homeGoals - awayGoals);
    const userBoost = (kind: 'scorer' | 'assist', minute: number) => (player: Player) => {
      const clutch = clutchMultiplier(player, { minute, goalDiff, bigMatch });
      if (player.id !== userPlayerId) return (kind==='scorer'?signatureEffect(player).scorerBoost:signatureEffect(player).assistBoost) * clutch;
      const specialties = userState?.playerSpecialties || [];
      if (kind === 'scorer') {
        return userAuthorshipBoost(player.overall, specialties.some((s) => ['finishing', 'attacking', 'heading'].includes(s))) * signatureEffect(player).scorerBoost * clutch;
      }
      return userAuthorshipBoost(player.overall, specialties.some((s) => ['passing', 'playmaker', 'crossing'].includes(s))) * signatureEffect(player).assistBoost * clutch;
    };
    // Batedores oficiais em campo: gol de bola parada vai pra quem bate
    // de verdade (pênalti ~11% dos gols, falta direta ~6%, escanteio
    // ~14% com assistência do cobrador). Fora de campo, sorteio normal.
    const inLineup = (id?: string) => teamLineup.find((pl) => pl.id === id);
    const penaltyTaker = inLineup(club?.penaltyTakerPlayerId);
    const freeKickTaker = inLineup(club?.freeKickTakerPlayerId);
    const cornerTaker = inLineup(club?.cornerTakerPlayerId);
    for (let g = 0; g < count; g++) {
      const minute = Math.floor(rng() * 90) + 1;
      const setPieceRoll = rng();
      let scorer: Player | undefined;
      let assist: Player | undefined;
      let isPenalty = false;
      if (penaltyTaker && setPieceRoll < 0.11) {
        scorer = penaltyTaker;
        isPenalty = true;
      } else if (freeKickTaker && setPieceRoll < 0.17) {
        scorer = freeKickTaker;
      } else {
        scorer = pickWeightedPlayer(teamLineup, SCORER_WEIGHT, rng, userBoost('scorer', minute))
          || teamLineup.find((pl) => pl.position !== 'GOL')
          || teamLineup[0];
        if (scorer && cornerTaker && cornerTaker.id !== scorer.id && setPieceRoll < 0.31) {
          assist = cornerTaker;
        } else if (scorer && rng() < 0.72) {
          assist = pickWeightedPlayer(
            teamLineup.filter((pl) => pl.id !== scorer!.id),
            ASSIST_WEIGHT, rng, userBoost('assist', minute),
          );
        }
      }
      if (!scorer) continue;
      const moment = signatureMomentFor(scorer, { minute, goalDiff, bigMatch });
      const assistMoment = assist ? signatureMomentFor(assist, { minute, goalDiff, bigMatch }) : undefined;
      scorers.push({
        playerId: scorer.id,
        playerName: scorer.nickname || scorer.name,
        clubId,
        minute,
        isPenalty: isPenalty || undefined,
        assistPlayerId: assist?.id,
        assistPlayerName: assist ? (assist.nickname || assist.name) : undefined,
        signatureLabel: moment?.label,
        assistSignatureLabel: assistMoment?.label,
        clutch: moment?.clutch || assistMoment?.clutch || undefined,
      });
      playerRatings[scorer.id] = Math.min(10.0, Number(((playerRatings[scorer.id] || 6.0) + 1.2).toFixed(1)));
      if (assist) {
        playerRatings[assist.id] = Math.min(10.0, Number(((playerRatings[assist.id] || 6.0) + 0.7).toFixed(1)));
      }
    }
  };

  assignGoals(homeLineup, homeGoals, homeClub.id, homeClub);
  assignGoals(awayLineup, awayGoals, awayClub.id, awayClub);

  // Chances criadas (passes pra chance): volume segue o ataque esperado do
  // time; autoria ponderada por posição + passe. Assistência sempre conta
  // como chance do autor (top-up), pra ranking nunca ter assist > chances.
  const chancesCreated: ChanceCreatedEvent[] = [];
  const assignChances = (lineup: Player[], lambda: number, clubId: string) => {
    const teamAssists = scorers.filter((s) => s.clubId === clubId && s.assistPlayerId);
    const total = Math.max(teamAssists.length, poissonSample(lambda * 2.4 + 1.2, rng));
    const counts = new Map<string, ChanceCreatedEvent>();
    const add = (p: Player, n: number) => {
      const cur = counts.get(p.id) || {
        playerId: p.id, playerName: p.nickname || p.name, clubId, count: 0,
      };
      cur.count += n;
      counts.set(p.id, cur);
    };
    for (let i = 0; i < total; i++) {
      const creator = pickWeightedPlayer(lineup, ASSIST_WEIGHT, rng, (p) =>
        (0.5 + (p.attributes?.passing ?? p.overall) / 80)
        * signatureEffect(p).assistBoost
        * (p.id === userPlayerId ? userAuthorshipBoost(p.overall, false) : 1));
      if (creator) add(creator, 1);
    }
    const assistsByPlayer = new Map<string, number>();
    teamAssists.forEach((s) => assistsByPlayer.set(s.assistPlayerId!, (assistsByPlayer.get(s.assistPlayerId!) || 0) + 1));
    assistsByPlayer.forEach((n, playerId) => {
      const player = lineup.find((p) => p.id === playerId);
      const have = counts.get(playerId)?.count || 0;
      if (player && have < n) add(player, n - have);
    });
    chancesCreated.push(...counts.values());
  };
  assignChances(homeLineup, homeLambda, homeClub.id);
  assignChances(awayLineup, awayLambda, awayClub.id);

  // Geração Realista de Cartões Amarelos e Vermelhos
  const cards: CardEvent[] = [];
  const assignCards = (teamLineup: Player[], clubId: string) => {
    teamLineup.forEach((p) => {
      const isDefensive = ['ZAG', 'VOL', 'LD', 'LE'].includes(p.position);
      const yellowChance = isDefensive ? 0.15 : 0.07;

      if (Math.random() < yellowChance) {
        const minute = Math.floor(Math.random() * 85) + 5;
        cards.push({
          playerId: p.id,
          playerName: p.nickname || p.name,
          clubId,
          minute,
          type: 'yellow',
          reason: pickReason(YELLOW_REASONS, Math.random()),
        });
        playerRatings[p.id] = Math.max(4.0, Number(((playerRatings[p.id] || 6.0) - 0.3).toFixed(1)));

        // Chance de 2º cartão amarelo (expulsão)
        if (Math.random() < 0.10) {
          const secondMin = Math.min(90, minute + Math.floor(Math.random() * 25) + 5);
          cards.push({
            playerId: p.id,
            playerName: p.nickname || p.name,
            clubId,
            minute: secondMin,
            type: 'red',
            reason: pickReason(SECOND_YELLOW_REASONS, Math.random()),
          });
          playerRatings[p.id] = Math.max(3.5, Number(((playerRatings[p.id] || 6.0) - 1.2).toFixed(1)));
        }
      } else if (Math.random() < 0.012) {
        // Vermelho direto por agressão ou corte como último homem
        const redMin = Math.floor(Math.random() * 80) + 10;
        cards.push({
          playerId: p.id,
          playerName: p.nickname || p.name,
          clubId,
          minute: redMin,
          type: 'red',
          reason: pickReason(DIRECT_RED_REASONS, Math.random()),
        });
        playerRatings[p.id] = Math.max(3.0, Number(((playerRatings[p.id] || 6.0) - 1.8).toFixed(1)));
      }
    });
  };

  assignCards(homeLineup, homeClub.id);
  assignCards(awayLineup, awayClub.id);

  // Geração Realista de Impedimentos (Regra Oficial do Impedimento & Gols Anulados pelo VAR)
  const offsides: OffsideEvent[] = [];
  const assignOffsides = (attackingLineup: Player[], attackingClubId: string) => {
    const attackers = attackingLineup.filter(p => ['ATA', 'PD', 'PE', 'MEI'].includes(p.position));
    if (attackers.length === 0) return;

    // Número de impedimentos na partida para a equipe (normalmente 1 a 3)
    const offsidesCount = Math.floor(Math.random() * 3) + (Math.random() < 0.4 ? 1 : 0);

    for (let i = 0; i < offsidesCount; i++) {
      const p = attackers[Math.floor(Math.random() * attackers.length)];
      const minute = Math.floor(Math.random() * 88) + 2;
      
      // Chance de ser um gol anulado pelo VAR (10% dos lances de impedimento)
      const isDisallowedGoal = Math.random() < 0.10;

      offsides.push({
        playerId: p.id,
        playerName: p.nickname || p.name,
        clubId: attackingClubId,
        minute,
        disallowedGoal: isDisallowedGoal,
        varReviewed: isDisallowedGoal,
      });

      if (isDisallowedGoal) {
        // Leve queda na nota por precipitação
        playerRatings[p.id] = Math.max(5.0, Number(((playerRatings[p.id] || 6.0) - 0.2).toFixed(1)));
      }
    }
  };

  assignOffsides(homeLineup, homeClub.id);
  assignOffsides(awayLineup, awayClub.id);

  // Bônus para defesas e goleiros se não sofreram gols (Clean Sheet)
  if (awayGoals === 0) {
    homeLineup.filter((p) => ['GOL', 'ZAG', 'LD', 'LE'].includes(p.position)).forEach((p) => {
      playerRatings[p.id] = Math.min(10.0, Number(((playerRatings[p.id] || 6.0) + 0.8).toFixed(1)));
    });
  }
  if (homeGoals === 0) {
    awayLineup.filter((p) => ['GOL', 'ZAG', 'LD', 'LE'].includes(p.position)).forEach((p) => {
      playerRatings[p.id] = Math.min(10.0, Number(((playerRatings[p.id] || 6.0) + 0.8).toFixed(1)));
    });
  }

  // Resultado mexe na nota de quem entrou (vitória +0,25, derrota −0,25,
  // igual ao computeNpcRating dos momentos).
  if (homeGoals !== awayGoals) {
    const winners = homeGoals > awayGoals ? homeLineup : awayLineup;
    const losers = homeGoals > awayGoals ? awayLineup : homeLineup;
    winners.forEach((p) => {
      playerRatings[p.id] = Math.min(10, Number(((playerRatings[p.id] || 6) + 0.25).toFixed(1)));
    });
    losers.forEach((p) => {
      playerRatings[p.id] = Math.max(3.5, Number(((playerRatings[p.id] || 6) - 0.25).toFixed(1)));
    });
  }

  // Define MVP (jogador com maior nota da partida)
  let bestPlayerId = homeLineup[0]?.id || '';
  let bestRating = 0;
  Object.entries(playerRatings).forEach(([id, rating]) => {
    if (rating > bestRating) {
      bestRating = rating;
      bestPlayerId = id;
    }
  });

  return {
    formationMatchup: {
      homeFormation, awayFormation, bonus: matchup.bonus, label: matchup.label,
    },
    homeGoals,
    awayGoals,
    scorers,
    chancesCreated,
    cards,
    offsides,
    playerRatings,
    mvpPlayerId: bestPlayerId,
  };
}

/**
 * Simula todas as partidas agendadas da semana e atualiza as tabelas de classificação
 */
export function simulateWeekMatches(
  state: GameState,
  customUserMatchResult?: CustomUserMatchResult
): {
  updatedFixtures: Fixture[];
  updatedLeagues: typeof state.leagues;
  updatedSub20: typeof state.sub20Tournament;
  updatedCopa: typeof state.copaDoBrasil;
  updatedTopScorers: typeof state.topScorers;
  simulatedMatchesCount: number;
} {
  const currentWeek = state.currentWeek;
  // Onda C: relação elenco/torcida entra na força do time do usuário.
  const relationshipBonus = relationshipGameplayEffects(deriveRelationships(state)).teamStrengthBonus;
  let updatedFixtures = [...state.allFixtures];
  const updatedLeagues = { ...state.leagues };
  const updatedSub20 = { ...state.sub20Tournament };
  const updatedCopa = { ...state.copaDoBrasil };

  // Inicializa mapa de artilharia se necessário
  const topScorersMap: Record<CompetitionType, Record<string, TopScorer>> = {
    serie_a: {},
    serie_b: {},
    serie_c: {},
    serie_d: {},
    sub_20: {},
    copa_brasil: {},
    estadual: {},
    champions_league: {},
    premier_league: {},
    championship: {},
    la_liga: {},
    segunda_division: {},
    serie_a_ita: {},
    serie_b_ita: {},
    bundesliga: {},
    bundesliga_2: {},
    ligue_1: {},
    ligue_2: {},
    mls: {},
    saudi_pro: {},
    primeira_liga_pt: {},
    eredivisie_nl: {},
    argentina_primera: {},
    liga_mx: {},
    selecoes: {},
    libertadores: {},
    mundo: {},
  };

  // Carrega artilharia existente
  if (state.topScorers) {
    (Object.keys(topScorersMap) as CompetitionType[]).forEach((comp) => {
      (state.topScorers[comp] || []).forEach((item) => {
        topScorersMap[comp][item.playerId] = { ...item };
      });
    });
  }

  let simulatedMatchesCount = 0;

  // Atualiza uma linha da tabela de pontos corridos
  const updateStanding = (
    standings: LeagueStanding[],
    clubId: string,
    goalsFor: number,
    goalsAgainst: number
  ) => {
    const idx = standings.findIndex((s) => s.clubId === clubId);
    if (idx === -1) return;

    const row = { ...standings[idx] };
    row.played += 1;
    row.goalsFor += goalsFor;
    row.goalsAgainst += goalsAgainst;
    row.goalDifference = row.goalsFor - row.goalsAgainst;

    if (goalsFor > goalsAgainst) {
      row.wins += 1;
      row.points += 3;
    } else if (goalsFor === goalsAgainst) {
      row.draws += 1;
      row.points += 1;
    } else {
      row.losses += 1;
    }

    standings[idx] = row;
  };

  // Simula cada jogo agendado para esta semana
  updatedFixtures.forEach((fixture, index) => {
    if (fixture.week !== currentWeek || fixture.isPlayed) return;

    const homeClub = state.clubs[fixture.homeClubId];
    const awayClub = state.clubs[fixture.awayClubId];
    if (!homeClub || !awayClub) return;

    const userClubId = state.playerProfile?.clubId || state.managerProfile?.clubId;
    const isUserMatch = !!userClubId && (
      (fixture.homeClubId === userClubId || fixture.awayClubId === userClubId) &&
      (state.playerProfile ? (state.playerProfile.isYouthTeam ? (fixture.isYouth || fixture.competition === 'sub_20') : !fixture.isYouth) : true)
    );

    let result: MatchSimResult;

    if (isUserMatch && customUserMatchResult && (!customUserMatchResult.fixtureId || customUserMatchResult.fixtureId === fixture.id)) {
      const isHome = fixture.homeClubId === userClubId;
      const myClub = isHome ? homeClub : awayClub;
      const oppClub = isHome ? awayClub : homeClub;

      const formattedScorers: GoalEvent[] = (customUserMatchResult.scorers || []).map((s) => {
        const isUserScorer = isUserPlayerEvent(state.mode, state.playerProfile?.id, s.playerId);
        const isTeammateScorer = s.playerId === 'teammate-scorer';
        const isMyTeammateInRoster =
          myClub.roster?.some((p) => p.id === s.playerId) ||
          myClub.youthRoster?.some((p) => p.id === s.playerId);
        const isOppScorer = !isUserScorer && !isTeammateScorer && !isMyTeammateInRoster;
        const scorerClubId = isOppScorer ? oppClub.id : myClub.id;
        const scorerName: string = s.playerName || (isUserScorer ? (state.playerProfile?.nickname || state.playerProfile?.name || 'Craque') : 'Atacante');
        const isUserAssist = isUserPlayerEvent(state.mode, state.playerProfile?.id, s.assistPlayerId);
        const assistName: string | undefined = isUserAssist 
          ? (state.playerProfile?.nickname || state.playerProfile?.name) 
          : s.assistPlayerName;

        return {
          playerId: s.playerId,
          playerName: scorerName,
          clubId: scorerClubId,
          minute: s.minute,
          assistPlayerId: s.assistPlayerId,
          assistPlayerName: assistName,
        };
      });

      // Partida jogada: chance criada mínima honesta = assistência dada.
      const customChances = new Map<string, ChanceCreatedEvent>();
      formattedScorers.forEach((s) => {
        if (!s.assistPlayerId) return;
        const cur = customChances.get(s.assistPlayerId) || {
          playerId: s.assistPlayerId,
          playerName: s.assistPlayerName || 'Jogador',
          clubId: s.clubId,
          count: 0,
        };
        cur.count += 1;
        customChances.set(s.assistPlayerId, cur);
      });
      result = {
        homeGoals: customUserMatchResult.homeScore,
        awayGoals: customUserMatchResult.awayScore,
        scorers: formattedScorers,
        chancesCreated: [...customChances.values()],
        cards: [],
        offsides: [],
        mvpPlayerId: customUserMatchResult.mvpPlayerId || (state.playerProfile?.id || 'mvp'),
        playerRatings: customUserMatchResult.ratings || {},
      };
    } else {
      // Seleção dinâmica: convocado é a mesma pessoa do clube (evolução
      // acompanha) e entrosamento de seleção é menor que de clube.
      const isNationalFixture = fixture.competition === 'selecoes';
      const homeSynced = isNationalFixture ? syncNationalSquad(homeClub, state.clubs) : undefined;
      const awaySynced = isNationalFixture ? syncNationalSquad(awayClub, state.clubs) : undefined;
      result = simulateMatch(
        homeSynced?.club ?? homeClub,
        awaySynced?.club ?? awayClub,
        fixture.isYouth || fixture.competition === 'sub_20',
        state.playerProfile?.id,
        {
          playerSpecialties: state.playerProfile?.specialties,
          managerClubId: state.managerProfile?.clubId,
          managerArchetype: state.managerProfile?.archetype,
          playerProfile: state.playerProfile,
          onFireStreak: state.onFireStreak,
          specialMatchEvent: state.specialMatchEvent,
          managerContext: state.managerProfile
            ? {
                clubId: state.managerProfile.clubId,
                philosophy: state.managerProfile.philosophy,
                formation: state.managerProfile.formation,
                highPressure: state.managerProfile.highPressure,
                squadMorale: state.managerProfile.squadMorale,
                entrosamento: state.managerProfile.entrosamento,
                tacticalFamiliarity: state.managerProfile.tacticalFamiliarity,
                goldPlayStyle: state.managerProfile.goldPlayStyle,
                archetype: state.managerProfile.archetype,
                relationshipBonus,
              }
            : undefined,
          relationshipBonus,
          // Seleção jogável: convocado entra em campo pela seleção.
          userClubOverrideId: isUserNationalFixture(fixture, state.playerProfile)
            ? BRAZIL_NATIONAL_TEAM_ID
            : undefined,
          matchSeed: fixture.id,
          homeChemistry: homeSynced
            ? nationalTeamChemistry(selectLineup(homeSynced.club), homeSynced.originClubIdByPlayerId)
            : undefined,
          awayChemistry: awaySynced
            ? nationalTeamChemistry(selectLineup(awaySynced.club), awaySynced.originClubIdByPlayerId)
            : undefined,
        }
      );
    }

    // Marca como jogado e guarda estatísticas
    updatedFixtures[index] = {
      ...fixture,
      homeGoals: result.homeGoals,
      awayGoals: result.awayGoals,
      isPlayed: true,
      scorers: result.scorers,
      cards: result.cards,
      offsides: result.offsides,
      mvpPlayerId: result.mvpPlayerId,
      ratings: result.playerRatings,
    };

    simulatedMatchesCount++;

    // Atualiza tabela da competição correspondente. Só pontos corridos e
    // fase de grupos contam para a tabela — mata-mata não polui a classificação.
    // Libertadores não tem objeto de liga (tabela derivada dos fixtures na UI).
    const isLeagueCompetition =
      fixture.competition !== 'sub_20' &&
      fixture.competition !== 'copa_brasil' &&
      fixture.competition !== 'libertadores' &&
      countsForStandings(fixture);
    if (isLeagueCompetition) {
      const div: Division = (fixture.division ||
        (fixture.competition === 'champions_league'
          ? 'EUROPA'
          : fixture.competition.startsWith('serie_') && fixture.competition.length === 7
          ? fixture.competition.split('_')[1].toUpperCase()
          : fixture.competition.toUpperCase())) as Division;
      if (updatedLeagues[div]) {
        const standingsCopy = [...updatedLeagues[div].standings];
        updateStanding(standingsCopy, homeClub.id, result.homeGoals, result.awayGoals);
        updateStanding(standingsCopy, awayClub.id, result.awayGoals, result.homeGoals);
        
        // Ordena tabela por Pontos > Vitórias > Saldo de Gols > Gols Pró
        standingsCopy.sort((a, b) => 
          b.points - a.points || 
          b.wins - a.wins || 
          b.goalDifference - a.goalDifference || 
          b.goalsFor - a.goalsFor
        );

        updatedLeagues[div] = {
          ...updatedLeagues[div],
          standings: standingsCopy,
        };
      }
    } else if (fixture.competition === 'sub_20' && updatedSub20) {
      const sub20StandingsCopy = [...updatedSub20.standings];
      updateStanding(sub20StandingsCopy, homeClub.id, result.homeGoals, result.awayGoals);
      updateStanding(sub20StandingsCopy, awayClub.id, result.awayGoals, result.homeGoals);
      
      sub20StandingsCopy.sort((a, b) => 
        b.points - a.points || 
        b.wins - a.wins || 
        b.goalDifference - a.goalDifference || 
        b.goalsFor - a.goalsFor
      );

      updatedSub20.standings = sub20StandingsCopy;
    }

    // Registra líderes da competição: gols, assistências e chances criadas.
    // Estadual guarda a UF (fixture.group) — Baiano não mistura com Paulistão.
    const compKey = fixture.competition;
    const group = compKey === 'estadual' ? fixture.group : undefined;
    const ensureRow = (playerId: string, playerName: string, clubId: string) => {
      if (!topScorersMap[compKey][playerId]) {
        const club = clubId === homeClub.id ? homeClub : awayClub;
        topScorersMap[compKey][playerId] = {
          playerId,
          playerName,
          clubId: club.id,
          clubName: club.name,
          goals: 0,
          assists: 0,
          chancesCreated: 0,
          matches: 0,
          competition: compKey,
          group,
        };
      }
      const row = topScorersMap[compKey][playerId];
      if (group && !row.group) row.group = group;
      if (row.chancesCreated === undefined) row.chancesCreated = 0;
      return row;
    };
    // Jogos: quem estava em campo (ratings = titulares) e já é líder soma 1.
    const playedIds = new Set(Object.keys(result.playerRatings || {}));
    result.scorers.forEach((scorer) => {
      ensureRow(scorer.playerId, scorer.playerName, scorer.clubId).goals += 1;
      if (scorer.assistPlayerId) {
        ensureRow(scorer.assistPlayerId, scorer.assistPlayerName || 'Jogador', scorer.clubId).assists += 1;
      }
    });
    (result.chancesCreated || []).forEach((chance) => {
      ensureRow(chance.playerId, chance.playerName, chance.clubId).chancesCreated! += chance.count;
    });
    Object.values(topScorersMap[compKey]).forEach((row) => {
      if (playedIds.has(row.playerId)
        && (row.clubId === homeClub.id || row.clubId === awayClub.id)) {
        row.matches += 1;
      }
    });
  });

  // Chaveamento vivo: preenche as vagas das próximas fases com os vencedores
  // reais (grupos encerrados, confrontos decididos) e grava o vencedor de
  // cada confronto no fixture decisivo.
  updatedFixtures = resolveKnockoutSlots(updatedFixtures);

  // Sincroniza as cópias de fixtures (ligas, Sub-20 e Copa) com a lista
  // principal — sem isso a UI da Copa e o campeão da temporada liam placares
  // velhos e o título caía no fallback.
  const fixtureById = new Map(updatedFixtures.map((f) => [f.id, f]));
  const syncFixtures = (fixtures: Fixture[]) =>
    fixtures.map((f) => fixtureById.get(f.id) || f);
  (Object.keys(updatedLeagues) as Division[]).forEach((div) => {
    if (updatedLeagues[div]) {
      updatedLeagues[div] = {
        ...updatedLeagues[div],
        fixtures: syncFixtures(updatedLeagues[div].fixtures),
      };
    }
  });
  if (updatedSub20) updatedSub20.fixtures = syncFixtures(updatedSub20.fixtures);
  if (updatedCopa) {
    updatedCopa.fixtures = syncFixtures(updatedCopa.fixtures);
    const copaChampion = competitionChampion(updatedFixtures, 'copa_brasil');
    if (copaChampion && !isSlotId(copaChampion.winnerId)) {
      updatedCopa.championClubId = copaChampion.winnerId;
      updatedCopa.currentStage = 'encerrado';
    } else {
      const nextStage = KNOCKOUT_STAGES.find((stage) =>
        updatedCopa.fixtures.some((f) => f.stage === stage && !f.isPlayed),
      );
      if (nextStage && nextStage !== '16avos') {
        updatedCopa.currentStage = nextStage;
      }
    }
  }

  // Corte = união dos tops de gols/assists/chances (líder de assistência ou
  // de chances não some por ter poucos gols).
  const updatedTopScorers = {} as Record<CompetitionType, TopScorer[]>;
  (Object.keys(topScorersMap) as CompetitionType[]).forEach((comp) => {
    updatedTopScorers[comp] = trimLeaders(Object.values(topScorersMap[comp]), 20);
  });

  return {
    updatedFixtures,
    updatedLeagues,
    updatedSub20,
    updatedCopa,
    updatedTopScorers,
    simulatedMatchesCount,
  };
}
