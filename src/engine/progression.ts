// ==============================================================================
// BOLA NA REDE: CARREIRA - ATTRIBUTE PROGRESSION & PROMOTION (src/engine/progression.ts)
// Onda B: acumulador fracionário — ganho de 0,35/semana NÃO arredonda p/ +0
// eterno; a fração fica guardada em trainingProgress e vira +1 quando fecha.
// Potencial é teto do OVERALL: atributo do foco pode passar dele (especialização),
// atributo fora do foco para antes — nem tudo chega ao mesmo teto.
// ==============================================================================

import { PlayerAttributes, PlayerCareerProfile, TrainingFocus } from '@/types/game';
import { calculateOverall } from '@/lib/calculations';
import { packFor, trainingFocusMultiplier } from '@/engine/positionPacks';
import { rollInjuryKind, weeklyRecoveryStep, type InjuryDetail } from '@/engine/injuryDiscipline';
import { trainingAttributeCap } from '@/engine/economyRules';

export type AttributeKey = keyof PlayerAttributes;

/** Atributos treinados por foco, em ordem de prioridade (1º = principal). */
export const TRAINING_FOCUS_ATTRIBUTES: Record<Exclude<TrainingFocus, 'rest'>, AttributeKey[]> = {
  finishing: ['finishing', 'shooting', 'attacking'],
  pace: ['pace', 'dribbling'],
  passing: ['passing', 'playmaker', 'crossing'],
  defending: ['defending', 'tackling', 'heading'],
  physical: ['jumping', 'heading', 'pace'],
};

const FOCUS_WEIGHTS = [1.2, 1.0, 0.7];

/** Chance de lesão por partida jogada (simulada ou não): sobe com a idade. */
export function matchInjuryChance(age: number): number {
  return Math.min(0.06, 0.02 + Math.max(0, age - 30) * 0.004);
}

/**
 * Rola lesão da partida com tipo/gravidade: null = saiu inteiro.
 * Catálogo ponderado (contusão comum, ligamento raro e longo) em
 * injuryDiscipline — antes era uniforme 1–6 semanas sem nome.
 */
export function rollMatchInjuryDetail(
  age: number, roll: number, kindRoll: number, durationRoll: number,
): InjuryDetail | null {
  if (roll >= matchInjuryChance(age)) return null;
  return rollInjuryKind(age, kindRoll, durationRoll);
}

/** Compat: só as semanas de DM. */
export function rollMatchInjury(age: number, roll: number, severityRoll: number): number | null {
  return rollMatchInjuryDetail(age, roll, severityRoll, severityRoll)?.weeks ?? null;
}

/** Curva por idade: jovem evolui rápido, auge mantém, veterano quase para. */
export function baseGrowthForAge(age: number): number {
  // Calibrado no harness de carreiras longas (careerBalance, 160 carreiras
  // 17→36): com desenvolvimento amplo + nota por nível, a curva antiga
  // levava todo mundo a pico 89–90 e Europa aos 23. Jovem titular sobe
  // ~+5–6 OVR/temporada, auge ~+1–2, veterano mantém e depois cai.
  if (age <= 18) return 0.17;
  if (age <= 21) return 0.15;
  if (age <= 25) return 0.105;
  if (age <= 28) return 0.07;
  if (age <= 31) return 0.035;
  if (age <= 34) return 0.012;
  return 0;
}

/**
 * Teto de um atributo: principal do foco pode ir a potencial+8 (especialista),
 * secundário a +3, fora do foco para em potencial-4. Nunca passa de 99.
 */
export function attributeCap(potential: number, focus: TrainingFocus, attr: AttributeKey, isGoalkeeper = false): number {
  const focusAttrs = focus === 'rest'
    ? []
    : isGoalkeeper && focus === 'defending'
      ? (['elasticity', 'positioning', 'defending'] as AttributeKey[])
      : TRAINING_FOCUS_ATTRIBUTES[focus];
  const idx = focusAttrs.indexOf(attr);
  const bonus = idx === 0 ? 4 : idx > 0 ? 2 : -4;
  return Math.max(30, Math.min(99, potential + bonus));
}

/**
 * Aplica ganho fracionário a um atributo usando o acumulador.
 * Retorna quantos pontos inteiros subiram (pode ser 0 — a fração fica guardada).
 */
export function applyFractionalGain(
  attrs: PlayerAttributes,
  progress: Record<string, number>,
  attr: AttributeKey,
  amount: number,
  cap: number,
): number {
  const current = (attrs[attr] as number) || 50;
  if (current >= cap || amount <= 0) {
    progress[attr] = 0;
    return 0;
  }
  const total = (progress[attr] || 0) + amount;
  const whole = Math.floor(total + 1e-9);
  const applied = Math.min(whole, cap - current);
  (attrs as unknown as Record<string, number | undefined>)[attr] = current + applied;
  progress[attr] = current + applied >= cap ? 0 : Number((total - whole).toFixed(4));
  return applied;
}

/** Média de nota sã: estreia = a própria nota (nunca 13+); sempre 0–10. */
export function nextAverageRating(
  previousAverage: number,
  previousMatches: number,
  matchRating: number | undefined,
): number {
  if (matchRating === undefined || !Number.isFinite(matchRating)) {
    return Math.max(0, Math.min(10, Number((previousAverage || 0).toFixed(1))));
  }
  const rating = Math.max(0, Math.min(10, matchRating));
  if (previousMatches <= 0) return Number(rating.toFixed(1));
  const avg = (previousAverage * previousMatches + rating) / (previousMatches + 1);
  return Number(Math.max(0, Math.min(10, avg)).toFixed(1));
}

/**
 * XP de missão vira progresso de treino no atributo principal do foco
 * (100 XP ≈ 0,35 de atributo — bônus real, sem farm).
 */
export function applyMissionXp(
  profile: PlayerCareerProfile,
  xp: number,
): PlayerCareerProfile {
  if (!xp || xp <= 0) return profile;
  const focus = profile.trainingFocus || 'finishing';
  if (focus === 'rest') return profile;
  const attrs = { ...profile.attributes };
  const progress = { ...(profile.trainingProgress || {}) };
  const focusAttrs = profile.position === 'GOL' && focus === 'defending'
    ? (['elasticity', 'positioning'] as AttributeKey[])
    : TRAINING_FOCUS_ATTRIBUTES[focus];
  const amount = Math.min(0.6, (xp / 100) * 0.35);
  applyFractionalGain(attrs, progress, focusAttrs[0], amount, attributeCap(profile.potential, focus, focusAttrs[0], profile.position === 'GOL'));
  return {
    ...profile,
    attributes: attrs,
    trainingProgress: progress,
    overall: calculateOverall(profile.position, attrs, profile.reputation),
  };
}

/**
 * Ganho de um treino de minigame: fração de atributo, não +1 inteiro.
 * Antes 3 ganhos/semana × +1 = +144 pontos/temporada farmando o minigame
 * (OVR 52→82 aos 20 no harness) enquanto o caminho silencioso estacionava.
 * Agora o teto semanal continua 3, mas cada ganho rende ~0,07 de atributo
 * (menos com idade e perto do teto; técnico de elite pode dobrar a fração):
 * farm perfeito (144 minigames/temporada, rotacionando o atributo mais
 * fraco) vale ~+1,5 OVR/temporada: recompensa sem quebrar a escada
 * (0,24 dava pico mediano 88 e 0,13 ainda 88 vs 83 do silencioso,
 * porque os 5 atributos treináveis cobrem os 5 macros do OVR e a nota
 * maior realimenta a progressão).
 */
export function trainingGainAmount(profile: PlayerCareerProfile, attr: AttributeKey, coachBonus = false): number {
  const cap = trainingAttributeCap(profile.potential || 90);
  const current = (profile.attributes[attr] as number) || 50;
  const ageFactor = profile.age <= 21 ? 1 : profile.age <= 25 ? 0.85
    : profile.age <= 28 ? 0.7 : profile.age <= 31 ? 0.5 : 0.3;
  const headroomFactor = Math.max(0.3, Math.min(1, (cap - current) / 30));
  return 0.07 * ageFactor * headroomFactor * (coachBonus ? 1.8 : 1);
}

export function applyTrainingGain(
  profile: PlayerCareerProfile,
  attr: AttributeKey,
  coachBonus = false,
): { updatedProfile: PlayerCareerProfile; applied: number; progress: number; amount: number; cap: number } {
  const cap = trainingAttributeCap(profile.potential || 90);
  const attrs = { ...profile.attributes };
  const progress = { ...(profile.trainingProgress || {}) };
  const amount = trainingGainAmount(profile, attr, coachBonus);
  const applied = applyFractionalGain(attrs, progress, attr, amount, cap);
  return {
    updatedProfile: {
      ...profile,
      attributes: attrs,
      trainingProgress: progress,
      overall: calculateOverall(profile.position, attrs, profile.reputation),
    },
    applied,
    progress: progress[attr] || 0,
    amount,
    cap,
  };
}

/**
 * Evolui ou ajusta os atributos do atleta baseado na idade, foco de treino e desempenho.
 * `legendCardBonus` (carta de lenda equipada): +0–15% no ganho semanal.
 */
export function progressPlayerAttributes(
  profile: PlayerCareerProfile,
  lastMatchRating?: number,
  options?: { legendCardBonus?: number; playedMatch?: boolean },
): {
  updatedProfile: PlayerCareerProfile;
  attributeChanges: Record<string, number>;
  promotedToSenior: boolean;
  promotionReason?: string;
} {
  const attrs = { ...profile.attributes };
  const progress = { ...(profile.trainingProgress || {}) };
  const changes: Record<string, number> = {};
  const focus = profile.trainingFocus || 'finishing';
  const isGoalkeeper = profile.position === 'GOL';

  let baseGrowth = baseGrowthForAge(profile.age);
  // Performance manda: nota alta acelera, nota baixa trava a evolução.
  if (lastMatchRating !== undefined && lastMatchRating >= 8.5) baseGrowth += 0.28;
  else if (lastMatchRating !== undefined && lastMatchRating >= 7.5) baseGrowth += 0.16;
  else if (lastMatchRating !== undefined && lastMatchRating >= 6.5) baseGrowth += 0.06;
  else if (lastMatchRating !== undefined && lastMatchRating < 5.5) baseGrowth *= 0.35;
  else if (lastMatchRating !== undefined && lastMatchRating < 6.5) baseGrowth *= 0.7;
  // Veterano não volta a evoluir como jovem nem com nota alta.
  if (profile.age >= 35) baseGrowth *= 0.08;
  else if (profile.age >= 32) baseGrowth *= 0.22;
  else if (profile.age >= 30) baseGrowth *= 0.55;
  baseGrowth *= 1 + Math.max(0, Math.min(0.15, options?.legendCardBonus || 0));
  // Pacote da posição: treinar no foco recomendado rende 15% a mais.
  baseGrowth *= trainingFocusMultiplier(profile.position, focus);
  // MC/VOL: OVR espalhado por todos os macros (def/fis pesam e o foco não
  // cobre) — sem compensação o pico mediano ficava 77-78 contra 83-87 das
  // outras posições no harness. Compensação só nessas duas, sem inflar geral.
  if (profile.position === 'MC' || profile.position === 'VOL') baseGrowth *= 1.22;
  // Retorno decrescente perto do potencial: carreira não satura aos 19.
  const headroom = Math.max(0, profile.potential - profile.overall);
  baseGrowth *= Math.max(0.1, Math.min(1, headroom / 30));
  // Semana morta/lesionado treina bem menos que semana com jogo.
  if (profile.isInjured) baseGrowth *= 0.2;
  else if (options?.playedMatch === false) baseGrowth *= 0.45;

  const focusAttrs = focus === 'rest' ? [] : isGoalkeeper && focus === 'defending'
      ? (['elasticity', 'positioning', 'defending'] as AttributeKey[])
      : TRAINING_FOCUS_ATTRIBUTES[focus];
  if (focus !== 'rest') {
    focusAttrs.forEach((attr, i) => {
      const amount = baseGrowth * (FOCUS_WEIGHTS[i] ?? 0.8);
      const applied = applyFractionalGain(
        attrs, progress, attr, amount,
        attributeCap(profile.potential, focus, attr, isGoalkeeper),
      );
      // Reporta o inteiro que subiu; se ainda é fração, reporta a fração
      // acumulada (a UI não mostra mais "+0" como se nada tivesse acontecido).
      changes[attr] = applied > 0 ? applied : Number((progress[attr] || 0).toFixed(2));
    });
  }

  // Desenvolvimento amplo: jogar/treinar evolui o jogador inteiro, o foco
  // só acelera a especialidade. Antes só os 2–3 atributos do foco subiam e
  // o resto congelava no valor de criação — o OVR ponderado batia num teto
  // determinístico por posição (harness 160 carreiras: MC 62, ATA 68,
  // MEI 65, GOL 84) e a carreira estacionava ~68–73 mesmo jogando bem.
  // Chave da posição fora do foco rende 0,42×, demais 0,26× do ganho base,
  // sempre abaixo do foco (0,7–1,2×) e com teto potencial−4 fora do foco.
  if (focus !== 'rest') {
    const keyAttrs = packFor(profile.position).keyAttributes;
    const broadAttrs: AttributeKey[] = [
      'pace', 'dribbling', 'tackling', 'defending', 'attacking', 'finishing',
      'passing', 'positioning', 'heading', 'crossing', 'shooting', 'jumping',
      'playmaker', 'physical',
      ...(isGoalkeeper ? ['elasticity'] as AttributeKey[] : []),
    ];
    for (const attr of broadAttrs) {
      if (focusAttrs.includes(attr)) continue;
      if ((attrs[attr] as number | undefined) === undefined) continue;
      const isKey = keyAttrs.includes(attr);
      const rate = isKey ? 0.55 : 0.26;
      // Atributo-chave da posição fora do foco não para em potencial-4:
      // MC/VOL espalham o OVR por macros que o foco não cobre e batiam
      // teto ~77-78 enquanto PE/GOL iam a 86-87 (harness 128 carreiras).
      const cap = attributeCap(profile.potential, focus, attr, isGoalkeeper) + (isKey ? 4 : 0);
      applyFractionalGain(attrs, progress, attr, baseGrowth * rate, Math.min(99, cap));
    }
  }

  // Declínio do veterano também fracionário e determinístico (sem sorteio):
  // ritmo/físico perdem ~1 ponto a cada 12 semanas depois dos 32 (antes
  // 0,24–0,38/semana derrubava o OVR mediano de 66 p/ 56 entre 32 e 35).
  if (profile.age >= 30) {
    // Declínio veterano de verdade: físico primeiro, técnica depois.
    const decline = profile.age >= 35 ? 0.13 : profile.age >= 32 ? 0.08 : 0.04;
    const declineAttrs: AttributeKey[] = profile.age >= 32
      ? ['pace', 'physical', 'dribbling', 'attacking', 'defending']
      : ['pace', 'physical'];
    for (const attr of declineAttrs) {
      const rate = attr === 'pace' || attr === 'physical' ? decline : decline * 0.7;
      if (attrs[attr] === undefined) continue;
      const key = `${attr}Decline`;
      const total = (progress[key] || 0) + rate;
      const whole = Math.floor(total + 1e-9);
      if (whole > 0) {
        (attrs as unknown as Record<string, number | undefined>)[attr] = Math.max(30, (attrs[attr] as number) - whole);
        changes[`${attr}_decline`] = -whole;
      }
      progress[key] = Number((total - whole).toFixed(4));
    }
  }

  const newOverall = calculateOverall(profile.position, attrs, profile.reputation);

  // Energia tem custo de verdade (antes só subia e travava em 100:
  // energético/descanso eram inúteis). Treino+ jogo cansa; descanso recupera.
  let newEnergy = profile.energy;
  // Recuperação natural da semana (+18) entra aqui; o custo do esforço da
  // partida (-12/-25/-45) é cobrado no fim do jogo. Saldo: cadenciado +2,
  // normal -11, sangue no olho -31 — descanso/energético viram escolha,
  // não obrigação a cada 3 semanas.
  const energyDelta = focus === 'rest' ? 35 : options?.playedMatch ? 14 : 17;
  newEnergy = Math.max(5, Math.min(100, newEnergy + energyDelta));

  // Lesão conta semanas de verdade; fisio contratado acelera lesão longa.
  const injuryWeeks = profile.isInjured
    ? weeklyRecoveryStep(profile.injuryWeeks ?? 1, !!profile.staff?.physio)
    : profile.injuryWeeks;

  let promotedToSenior = false;
  let promotionReason: string | undefined = undefined;
  if (profile.isYouthTeam) {
    const matches = profile.stats.matchesPlayed;
    const avgRating = profile.stats.averageRating;
    if (matches >= 4 && newOverall >= 60) {
      promotedToSenior = true;
      promotionReason = `Seu nível técnico impressionou a comissão técnica (Overall atingiu ${newOverall})!`;
    } else if (matches >= 6 && avgRating >= 7.2) {
      promotedToSenior = true;
      promotionReason = `Desempenho espetacular na base: média de ${avgRating.toFixed(1)} após ${matches} jogos!`;
    } else if (matches >= 12) {
      promotedToSenior = true;
      promotionReason = `Fim da temporada da Copinha: você concluiu o período de formação na base e foi promovido ao elenco principal!`;
    }
  }

  const updatedProfile: PlayerCareerProfile = {
    ...profile,
    attributes: attrs,
    trainingProgress: progress,
    overall: newOverall,
    energy: newEnergy,
    // Moral deriva p/ 65 e reage à nota (antes começava 95 e só subia).
    morale: Math.max(0, Math.min(100,
      profile.morale
      + Math.sign(65 - profile.morale) * Math.min(3, Math.abs(65 - profile.morale))
      + (lastMatchRating === undefined ? 0 : lastMatchRating >= 7.5 ? 4 : lastMatchRating >= 6.5 ? 1 : lastMatchRating < 5.5 ? -5 : -1),
    )),
    isInjured: injuryWeeks !== undefined && injuryWeeks > 0 ? profile.isInjured : false,
    injuryWeeks,
    injuryType: injuryWeeks !== undefined && injuryWeeks > 0 ? profile.injuryType : undefined,
    injurySeverity: injuryWeeks !== undefined && injuryWeeks > 0 ? profile.injurySeverity : undefined,
    isYouthTeam: promotedToSenior ? false : profile.isYouthTeam,
    weeklyWage: promotedToSenior ? Math.max(3500, profile.weeklyWage * 3) : profile.weeklyWage,
    reputation: promotedToSenior ? Math.min(100, profile.reputation + 15) : profile.reputation,
    careerRecords: promotedToSenior
      ? {
          hatTricks: profile.careerRecords?.hatTricks ?? 0,
          derbyPlayed: profile.careerRecords?.derbyPlayed ?? 0,
          derbyWins: profile.careerRecords?.derbyWins ?? 0,
          invincibleStreak: profile.careerRecords?.invincibleStreak ?? 0,
          bestInvincibleStreak: profile.careerRecords?.bestInvincibleStreak ?? 0,
          promotedToSenior: true,
        }
      : profile.careerRecords,
  };

  return { updatedProfile, attributeChanges: changes, promotedToSenior, promotionReason };
}
