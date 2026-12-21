// ==============================================================================
// BOLA NA REDE: HARNESS DE CARREIRAS LONGAS (distribuição, não média solta)
// Simula carreiras inteiras (17→36) nos caminhos reais de progressão
// (progressPlayerAttributes), nota (quickSim/liveMatchRules), proposta
// (checkClubInterest/offeredWageFor/decideSimulatedTransfer) e salário
// (renegotiateWage), com RNG semeado. Premissas do harness (documentadas):
// 48 semanas/temporada, jogo em ~75% das semanas, adversário médio por
// divisão, gol/assistência por posição escalados pelo OVR vs adversário.
// Serve de regressão: platô de OVR, parede de proposta ou farm de treino
// quebram as faixas de mediana/p10/p90 por idade do teste.
// ==============================================================================

import { applyTrainingGain, progressPlayerAttributes, rollMatchInjuryDetail, type AttributeKey } from '@/engine/progression';
import { packFor } from '@/engine/positionPacks';
import { computeUserRating } from '@/engine/liveMatchRules';
import {
  checkClubInterest, divisionRank, isTransferWindowOpen, offeredWageFor,
  pickTransferCandidate, renegotiateWage, TRANSFER_PROBE_COOLDOWN_WEEKS,
} from '@/engine/economyRules';
import { decideSimulatedTransfer } from '@/engine/transferDecision';
import { simulatedMatchRating } from '@/engine/quickSim';
import { calculateOverall } from '@/lib/calculations';
import type { Club, Division, PlayerCareerProfile, Position } from '@/types/game';

export type CareerPath = 'silent' | 'moments' | 'trainingFarm';

export interface CareerSnapshot {
  age: number;
  overall: number;
  weeklyWage: number;
  divisionRank: number;
  proposals: number;
  proposalsAccepted: number;
  peakOverall: number;
}

export interface CareerRun {
  position: Position;
  snapshots: CareerSnapshot[];
  peakOverall: number;
  peakAge: number;
  finalOverall: number;
  totalProposals: number;
  reachedRank4Age?: number;
  reachedRank5Age?: number;
}

const DIVISIONS: Division[] = ['D', 'C', 'B', 'A', 'EUROPA'];
/** OVR médio do adversário titular por rank de divisão (D→Europa). */
const OPPONENT_OVR: Record<number, number> = { 1: 58, 2: 64, 3: 70, 4: 76, 5: 82 };
const GOAL_RATE: Record<Position, number> = {
  GOL: 0, ZAG: 0.05, LE: 0.05, LD: 0.05, VOL: 0.07,
  MC: 0.13, MEI: 0.23, PE: 0.26, PD: 0.26, ATA: 0.4,
};
const POSITIONS: Position[] = ['ATA', 'MEI', 'PE', 'MC', 'VOL', 'ZAG', 'LE', 'GOL'];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rng: () => number, mean: number, sd: number): number {
  const u = Math.max(1e-9, rng());
  const v = rng();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Atributos de criação aos 17 (base da store + ruído de talento por carreira). */
function startingProfile(position: Position, rng: () => number): PlayerCareerProfile {
  const noise = () => Math.round(normal(rng, 0, 2.5));
  const attrs = {
    pace: 55 + noise(), dribbling: 53 + noise(), tackling: 45 + noise(),
    defending: 45 + noise(), attacking: 51 + noise(), finishing: 51 + noise(),
    passing: 51 + noise(), positioning: 49 + noise(), heading: 47 + noise(),
    crossing: 49 + noise(), shooting: 51 + noise(), jumping: 49 + noise(),
    playmaker: 50 + noise(),
    elasticity: position === 'GOL' ? 59 + noise() : 45 + noise(),
    physical: 49 + noise(), vision: 50 + noise(), composure: 49 + noise(),
  };
  // Especialidade/estilo da criação mexem nos atributos da posição.
  for (const key of packFor(position).keyAttributes.slice(0, 2)) {
    (attrs as Record<string, number>)[key] += 5;
  }
  const overall = calculateOverall(position, attrs);
  return {
    id: 'harness', name: 'Harness', nickname: 'H', age: 17, position,
    style: 'equilibrado', clubId: 'harness-club', isYouthTeam: true,
    trainingFocus: packFor(position).recommendedFocus, trainingProgress: {},
    attributes: attrs, overall, potential: 94, // store: 96-(17-16)*2
    energy: 95, morale: 80, weeklyWage: 1200, bankBalance: 5000, reputation: 15,
    stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 6 },
  } as unknown as PlayerCareerProfile;
}

function syntheticClub(rank: number, variant: number): Club {
  return {
    id: `club-r${rank}-${variant}`, name: `Clube R${rank}.${variant}`,
    division: DIVISIONS[rank - 1], reputation: 42 + rank * 9 + variant * 3,
  } as unknown as Club;
}

export function simulateCareer(seed: number, path: CareerPath): CareerRun {
  const rng = mulberry32(seed);
  const position = POSITIONS[seed % POSITIONS.length];
  let profile = startingProfile(position, rng);
  // Habilidade do jogador nos momentos (constante da carreira): quem joga
  // bem os lances ganha nota; quem joga mal, perde — sem virar outro jogo.
  const momentSkill = normal(rng, 0, 0.22);
  let rank = 1;
  let proposals = 0;
  let proposalsAccepted = 0;
  let peakOverall = profile.overall;
  let peakAge = profile.age;
  let reachedRank4Age: number | undefined;
  let reachedRank5Age: number | undefined;
  let lastProbeAbsWeek = -999;
  const snapshots: CareerSnapshot[] = [];
  const snapshotAges = new Set([17, 20, 23, 26, 29, 32, 35]);

  for (let season = 0; season < 20; season++) {
    if (snapshotAges.has(profile.age)) {
      snapshots.push({
        age: profile.age, overall: profile.overall, weeklyWage: profile.weeklyWage,
        divisionRank: rank, proposals, proposalsAccepted, peakOverall,
      });
    }
    if (rank >= 4 && reachedRank4Age === undefined) reachedRank4Age = profile.age;
    if (rank >= 5 && reachedRank5Age === undefined) reachedRank5Age = profile.age;

    for (let week = 1; week <= 48; week++) {
      const absWeek = season * 48 + week;
      const injured = !!profile.isInjured;
      const played = !injured && rng() < 0.75;
      let rating: number | undefined;
      if (played) {
        const opp = OPPONENT_OVR[rank] + normal(rng, 0, 2);
        const edge = Math.exp((profile.overall - opp) / 26);
        const goals = rng() < clamp(GOAL_RATE[position] * edge, 0, 0.8) ? 1 : 0;
        const assists = rng() < clamp(GOAL_RATE[position] * 0.75 * edge, 0, 0.65) ? 1 : 0;
        const cleanSheet = rng() < clamp(0.27 + (profile.overall - opp) * 0.008, 0.1, 0.48);
        const won = rng() < clamp(0.38 + (profile.overall - opp) * 0.012, 0.15, 0.65);
        if (path === 'moments') {
          rating = computeUserRating({
            goals, assists,
            ratingBonus: clamp(normal(rng, 0.95 + momentSkill, 0.42), 0, 1.6),
            ratingPenalty: clamp(normal(rng, 0.3, 0.25), 0, 1.4),
            cleanSheet, goalsConceded: cleanSheet ? 0 : 1 + Math.floor(rng() * 2),
            position, sentOff: false, injured: false,
          });
        } else {
          rating = simulatedMatchRating({
            overall: profile.overall, opponentOverall: opp, position,
            goals, assists, cleanSheet, won, lost: !won && rng() < 0.55,
            yellowCard: rng() < 0.1, noise: rng(),
          });
        }
        profile = {
          ...profile,
          stats: {
            ...profile.stats,
            matchesPlayed: profile.stats.matchesPlayed + 1,
            goals: profile.stats.goals + goals,
            assists: profile.stats.assists + assists,
          },
        };
        const injury = rollMatchInjuryDetail(profile.age, rng(), rng(), rng());
        if (injury) {
          profile = { ...profile, isInjured: true, injuryWeeks: injury.weeks };
        }
      }

      // Farm de treino: 3 ganhos/semana no atributo treinável mais fraco
      // (caminho do minigame, via função pura compartilhada com a store).
      if (path === 'trainingFarm') {
        const trainable: AttributeKey[] = ['finishing', 'passing', 'dribbling', 'pace', 'defending'];
        for (let gain = 0; gain < 3; gain++) {
          const weakest = [...trainable].sort(
            (a, b) => ((profile.attributes[a] as number) || 50) - ((profile.attributes[b] as number) || 50),
          )[0];
          profile = applyTrainingGain(profile, weakest).updatedProfile;
        }
      }

      const prog = progressPlayerAttributes(profile, rating, { playedMatch: played });
      profile = prog.updatedProfile;
      // Reputação deriva p/ o nível da divisão/OVR (prêmios/seleção fora do harness).
      const repTarget = clamp(18 + rank * 13 + Math.max(0, profile.overall - 68), 10, 96);
      profile = {
        ...profile,
        reputation: clamp(profile.reputation + (repTarget - profile.reputation) * 0.012
          + (rating !== undefined ? (rating - 6.6) * 0.05 : 0), 0, 100),
      };
      if (profile.overall > peakOverall) {
        peakOverall = profile.overall;
        peakAge = profile.age;
      }

      // Sondagem no caminho silencioso (mesmas regras da store).
      if (isTransferWindowOpen(week) && absWeek - lastProbeAbsWeek >= TRANSFER_PROBE_COOLDOWN_WEEKS
        && rng() < 0.35) {
        lastProbeAbsWeek = absWeek;
        const candidates: Club[] = [];
        for (let r = rank; r <= 5; r++) {
          for (let variant = 0; variant < 3; variant++) {
            const club = syntheticClub(r, variant);
            if (checkClubInterest(club, {
              overall: profile.overall, weeklyWage: profile.weeklyWage,
              currentClubId: 'harness-club', reputation: profile.reputation, age: profile.age,
            }).interested) candidates.push(club);
          }
        }
        const target = pickTransferCandidate(candidates, rank, rng);
        if (target) {
          proposals += 1;
          const targetRank = divisionRank(target.division);
          const wageOffer = offeredWageFor(target, profile.weeklyWage, rng, {
            overall: profile.overall, reputation: profile.reputation,
          });
          const decision = decideSimulatedTransfer({
            mode: 'player', currentDivision: DIVISIONS[rank - 1],
            currentReputation: 42 + rank * 9, targetDivision: target.division,
            targetReputation: target.reputation, currentWage: profile.weeklyWage,
            wageOffer, isYouthTeam: profile.isYouthTeam,
          });
          if (decision.accept) {
            proposalsAccepted += 1;
            rank = targetRank;
            profile = { ...profile, weeklyWage: wageOffer, isYouthTeam: false };
          }
        }
      }
    }

    // Virada: idade + renegociação salarial rumo ao justo da divisão.
    const ren = renegotiateWage(profile.weeklyWage, {
      overall: profile.overall, division: DIVISIONS[rank - 1],
      reputation: profile.reputation, isYouthTeam: profile.isYouthTeam,
    });
    profile = { ...profile, age: profile.age + 1, weeklyWage: ren.wage };
  }

  return {
    position, snapshots, peakOverall, peakAge,
    finalOverall: profile.overall, totalProposals: proposals,
    reachedRank4Age, reachedRank5Age,
  };
}

export interface DistributionRow {
  age: number;
  overall: { p10: number; median: number; p90: number };
  weeklyWage: { p10: number; median: number; p90: number };
  divisionRankMedian: number;
  proposalsMedian: number;
}

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0;
  const idx = clamp(Math.floor(q * sorted.length), 0, sorted.length - 1);
  return sorted[idx];
}

export function careerDistribution(path: CareerPath, careers = 160, seedBase = 1000): {
  rows: DistributionRow[];
  peak: { p10: number; median: number; p90: number };
  peakAgeMedian: number;
  reachedRank4Share: number;
  reachedRank5Share: number;
  proposalsMedian: number;
  runs: CareerRun[];
} {
  const runs = Array.from({ length: careers }, (_, i) => simulateCareer(seedBase + i * 17, path));
  const ages = [17, 20, 23, 26, 29, 32, 35];
  const rows = ages.map((age) => {
    const snaps = runs.map((r) => r.snapshots.find((s) => s.age === age)).filter(Boolean) as CareerSnapshot[];
    const ovrs = snaps.map((s) => s.overall).sort((a, b) => a - b);
    const wages = snaps.map((s) => s.weeklyWage).sort((a, b) => a - b);
    const ranks = snaps.map((s) => s.divisionRank).sort((a, b) => a - b);
    const props = snaps.map((s) => s.proposals).sort((a, b) => a - b);
    return {
      age,
      overall: { p10: quantile(ovrs, 0.1), median: quantile(ovrs, 0.5), p90: quantile(ovrs, 0.9) },
      weeklyWage: { p10: quantile(wages, 0.1), median: quantile(wages, 0.5), p90: quantile(wages, 0.9) },
      divisionRankMedian: quantile(ranks, 0.5),
      proposalsMedian: quantile(props, 0.5),
    };
  });
  const peaks = runs.map((r) => r.peakOverall).sort((a, b) => a - b);
  const peakAges = runs.map((r) => r.peakAge).sort((a, b) => a - b);
  const totalProps = runs.map((r) => r.totalProposals).sort((a, b) => a - b);
  return {
    rows,
    peak: { p10: quantile(peaks, 0.1), median: quantile(peaks, 0.5), p90: quantile(peaks, 0.9) },
    peakAgeMedian: quantile(peakAges, 0.5),
    reachedRank4Share: runs.filter((r) => r.reachedRank4Age !== undefined).length / runs.length,
    reachedRank5Share: runs.filter((r) => r.reachedRank5Age !== undefined).length / runs.length,
    proposalsMedian: quantile(totalProps, 0.5),
    runs,
  };
}

export function careerDistributionMarkdown(path: CareerPath, dist: ReturnType<typeof careerDistribution>): string {
  const lines = [
    `### Caminho: ${path}`,
    '| Idade | OVR p10/med/p90 | Salário/sem med | Divisão med | Propostas acum. med |',
    '|---|---|---|---|---|',
    ...dist.rows.map((r) =>
      `| ${r.age} | ${r.overall.p10}/${r.overall.median}/${r.overall.p90} | R$ ${r.weeklyWage.median.toLocaleString('pt-BR')} | rank ${r.divisionRankMedian} | ${r.proposalsMedian} |`),
    `Pico OVR p10/med/p90: ${dist.peak.p10}/${dist.peak.median}/${dist.peak.p90} (idade med. do pico ${dist.peakAgeMedian}) · `
      + `chegou rank4+ ${(dist.reachedRank4Share * 100).toFixed(0)}% · rank5 ${(dist.reachedRank5Share * 100).toFixed(0)}% · propostas/carreira med ${dist.proposalsMedian}`,
  ];
  return lines.join('\n');
}
