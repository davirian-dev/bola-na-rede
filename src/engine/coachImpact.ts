// ==============================================================================
// BOLA NA REDE: OVR DO TÉCNICO QUE PESA (src/engine/coachImpact.ts)
// Antes o rating do técnico real (Pep 94, Abel 89, Mano 80...) era descartado
// na integração: só nome e formação entravam no clube, e todo banco pesava
// igual na simulação. Agora o OVR vira força de time com teto, inclinação
// pelo estilo (pressão/posse ataca, solidez/contra-ataque defende), chance de
// treino render dobrado com técnico de elite e atratividade de oferta.
// Lógica pura e testável; o treinador-usuário não soma com o NPC que ele
// substituiu (teamStrength só aplica sem contexto de manager do clube).
// ==============================================================================

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** OVR genérico p/ clube sem técnico real mapeado: reputação + variação fixa. */
export function genericCoachRating(clubId: string, reputation: number): number {
  let h = 0;
  for (let i = 0; i < clubId.length; i++) h = (h * 31 + clubId.charCodeAt(i)) >>> 0;
  const variance = (h % 7) - 3; // -3..+3, estável por clube
  return Math.round(clamp(50 + reputation * 0.38 + variance, 56, 86));
}

export interface CoachImpact {
  /** Bônus de força efetiva (OVR de time), teto ±1,2. */
  effective: number;
  attack: number;
  defense: number;
}

const ATTACK_STYLE = /press[aã]o|posse|ofensiv|(?<!contra-)ataque|protagonismo|associativo|vertical/i;
const DEFENSE_STYLE = /defes|solidez|compact|contra-ataque|organiza|pragmat|equil[ií]brio/i;

/** Assinatura do técnico em 3 níveis, igual jogador: I Craque · II Estrela · III Lenda. */
export type CoachSignatureLevel = 0 | 1 | 2 | 3;

export function coachSignatureLevel(rating?: number): CoachSignatureLevel {
  if (!rating || rating < 87) return 0;
  if (rating >= 93) return 3;
  if (rating >= 90) return 2;
  return 1;
}

const SIGNATURE_LABEL: Record<CoachSignatureLevel, string> = {
  0: '', 1: 'I · Craque do banco', 2: 'II · Estrela do banco', 3: 'III · Lenda do banco',
};

/** Arquétipo da assinatura pelo estilo (nome famoso tem leitura própria). */
export function coachArchetype(name?: string, style?: string): string {
  const n = (name || '').toLowerCase();
  if (n.includes('guardiola')) return 'Posse e pressão sufocante';
  if (n.includes('mourinho') || n.includes('simeone')) return 'Muralha e contra-ataque letal';
  if (n.includes('ferguson')) return 'Gestão de elenco e jogo grande';
  if (n.includes('ancelotti')) return 'Gestão de craques e adaptação';
  if (n.includes('klopp')) return 'Pressão heavy metal';
  if (n.includes('abel ferreira')) return 'Intensidade e bola parada';
  if (n.includes('telê') || n.includes('tele')) return 'Futebol ofensivo e técnico';
  if (n.includes('cruyff') || n.includes('michels')) return 'Futebol total';
  const s = style || '';
  if (/posse/i.test(s)) return 'Posse e controle';
  if (/press[aã]o/i.test(s)) return 'Pressão alta';
  if (/defes|solidez|compact/i.test(s)) return 'Muralha tática';
  if (/contra-ataque/i.test(s)) return 'Contra-ataque letal';
  if (/gest[aã]o|equil[ií]brio/i.test(s)) return 'Gestão de grupo';
  if (/intensidade/i.test(s)) return 'Intensidade competitiva';
  if (/bola parada/i.test(s)) return 'Bola parada decisiva';
  return 'Organização tática';
}

export function coachSignatureLabel(name?: string, rating?: number, style?: string): string {
  const level = coachSignatureLevel(rating);
  if (!level) return '';
  return `⭐ ${coachArchetype(name, style)} ${SIGNATURE_LABEL[level]}`;
}

/**
 * Base: Pep 94 ≈ +1,14 · Abel 89 ≈ +0,84 · técnico 80 ≈ +0,30 · genérico
 * 65 ≈ -0,60. Assinatura amplifica (I ×1,15 · II ×1,30 · III ×1,50) com
 * teto duro 1,4 — banco roubado decide jogo apertado sem virar hierarquia.
 */
const SIGNATURE_MULT: Record<CoachSignatureLevel, number> = { 0: 1, 1: 1.15, 2: 1.3, 3: 1.5 };

export function coachImpact(rating?: number, style?: string): CoachImpact {
  if (!rating) return { effective: 0, attack: 0, defense: 0 };
  const raw = clamp((rating - 75) * 0.06, -1.2, 1.2);
  const base = raw > 0 ? clamp(raw * SIGNATURE_MULT[coachSignatureLevel(rating)], 0, 1.4) : raw;
  let attack = base;
  let defense = base;
  if (style && ATTACK_STYLE.test(style) && !DEFENSE_STYLE.test(style)) {
    attack = base + Math.abs(base) * 0.35;
    defense = base - Math.abs(base) * 0.2;
  } else if (style && DEFENSE_STYLE.test(style) && !ATTACK_STYLE.test(style)) {
    defense = base + Math.abs(base) * 0.35;
    attack = base - Math.abs(base) * 0.2;
  }
  return {
    effective: Number(base.toFixed(2)),
    attack: Number(clamp(attack, -1.5, 1.7).toFixed(2)),
    defense: Number(clamp(defense, -1.5, 1.7).toFixed(2)),
  };
}

/** Treino com técnico de elite rende dobrado às vezes (88+); fraco, nunca. */
export function coachTrainingBonusChance(rating?: number): number {
  if (!rating || rating < 85) return 0;
  return clamp((rating - 84) * 0.04, 0, 0.4); // 85→4% · 89→20% · 94→40%
}

/** Técnico famoso atrai: oferta de clube com banco forte vale mais p/ aceitar. */
export function coachOfferAppeal(rating?: number): number {
  if (!rating) return 0;
  return Math.round(clamp((rating - 78) * 1.5, -10, 24)); // Pep +24 · 80 +3 · 65 -10
}
