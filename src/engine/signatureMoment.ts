// Assinatura VISÍVEL + clutch: craque decide no fim de jogo apertado/grande
// e a tela mostra que foi a assinatura dele (não só o número escondido).
import type { Player } from '@/types/game';
import { parseSignatureTrait, signatureEffect, signatureLevelForOverall, SIGNATURE_LEVEL_LABEL, type SignatureLevel } from './starPower';

export interface ClutchContext {
  minute: number;
  /** Diferença de gols no placar (abs). */
  goalDiff: number;
  /** Clássico/final/jogo de 6 pontos. */
  bigMatch?: boolean;
}

export function signatureLevelOf(player: Pick<Player, 'signatureTraits' | 'overall'>): SignatureLevel | undefined {
  for (const raw of player.signatureTraits || []) {
    const { level } = parseSignatureTrait(raw);
    return level ?? signatureLevelForOverall(player.overall);
  }
  return undefined;
}

/** Momento clutch: reta final de jogo apertado, ou jogo grande na reta final. */
export function isClutchMoment(ctx: ClutchContext): boolean {
  if (ctx.minute < 75) return false;
  return ctx.goalDiff <= 1 || !!ctx.bigMatch;
}

/**
 * Multiplicador extra de autoria/assistência no clutch, por nível da
 * assinatura (I +18% · II +30% · III +45%; jogo grande soma +10pp).
 * Sem assinatura ou fora do clutch: 1 (jogo comum não muda).
 */
export function clutchMultiplier(player: Pick<Player, 'signatureTraits' | 'overall'>, ctx: ClutchContext): number {
  const level = signatureLevelOf(player);
  if (!level || !isClutchMoment(ctx)) return 1;
  const base = level === 3 ? 0.45 : level === 2 ? 0.3 : 0.18;
  return 1 + base + (ctx.bigMatch ? 0.1 : 0);
}

export interface SignatureMoment {
  /** Ex.: "Finalizador implacável III · Lenda" */
  label: string;
  level: SignatureLevel;
  clutch: boolean;
}

/** Carimbo pra tela: gol/assistência de quem tem assinatura ganha selo. */
export function signatureMomentFor(
  player: Pick<Player, 'signatureTraits' | 'overall'>,
  ctx: ClutchContext,
): SignatureMoment | undefined {
  const level = signatureLevelOf(player);
  const effect = signatureEffect(player);
  if (!level || !effect.label) return undefined;
  return { label: effect.label, level, clutch: isClutchMoment(ctx) };
}

export { SIGNATURE_LEVEL_LABEL };
