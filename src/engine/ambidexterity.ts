// Ambidestria no lance: vantagem real, com teto.
//
// Modelo balanceado (medido em teste):
// - Ambidestro: sem pé fraco. Chuta/passa/cruza dos dois lados com o mesmo
//   atributo, erro de mira menor e — o diferencial de verdade — o goleiro/
//   defensor lê menos o lance, porque não sabe de qual pé sai (imprevisível).
// - Um pé só: lado forte ganha um pouco; lado fraco perde atributo, espalha
//   a mira e fica previsível (defesa lê mais fácil).
// - Ângulo: ambidestro abre o ângulo dos dois lados (corta pra dentro ou vai
//   pra linha sem trocar de pé); um pé só só abre de verdade pro lado forte.
//
// Tetos duros pra não quebrar o equilíbrio: bônus de atributo ≤ +3,
// penalidade do pé fraco ≥ -6, leitura da defesa varia no máximo ±4pp.

export type Footedness = 'right' | 'left' | 'both';
export type FootAction = 'shot' | 'pass' | 'cross' | 'dribble';
/** Lado pra onde o lance sai: -1 esquerda, 0 centro, 1 direita. */
export type FootSide = -1 | 0 | 1;

export interface FootAdvantage {
  /** Somado ao atributo que manda no lance (teto +3 / piso -6). */
  attributeBonus: number;
  /** Multiplica o erro de mira (sigma): <1 mais preciso, >1 espalha. */
  sigmaFactor: number;
  /** Variação na chance de goleiro/defensor ler o lance (imprevisibilidade). */
  readDelta: number;
  /** true quando o lance sai do pé fraco de quem tem um pé só. */
  weakFoot: boolean;
  label: string;
}

const NEUTRAL: FootAdvantage = {
  attributeBonus: 0,
  sigmaFactor: 1,
  readDelta: 0,
  weakFoot: false,
  label: '',
};

/** Lado do lance a partir da mira lateral (-1..1). Centro não força pé. */
export function sideFromAim(aimX: number): FootSide {
  if (aimX <= -0.18) return -1;
  if (aimX >= 0.18) return 1;
  return 0;
}

export function footAdvantage(
  foot: Footedness | undefined,
  action: FootAction,
  side: FootSide,
): FootAdvantage {
  if (!foot) return NEUTRAL;

  if (foot === 'both') {
    // Sem pé fraco + imprevisível: bônus pequeno e igual dos dois lados.
    // Drible ganha um pouco mais de leitura (finta sai pra qualquer lado).
    return {
      attributeBonus: action === 'dribble' ? 2 : 3,
      sigmaFactor: 0.92,
      readDelta: action === 'dribble' ? -0.05 : -0.04,
      weakFoot: false,
      label: '⚡ Ambidestro: sem pé fraco, defesa não sabe de onde sai',
    };
  }

  const strongSide: FootSide = foot === 'right' ? 1 : -1;
  if (side === 0) {
    // Centro: pé forte resolve sem drama, bônus mínimo.
    return { ...NEUTRAL, attributeBonus: 1, sigmaFactor: 0.98 };
  }
  if (side === strongSide) {
    return {
      attributeBonus: 2,
      sigmaFactor: 0.96,
      readDelta: 0.01, // lado forte é o esperado: defesa lê um tico mais
      weakFoot: false,
      label: foot === 'right' ? '🦵 Pé direito forte' : '🦶 Pé esquerdo forte',
    };
  }
  // Pé fraco: perde atributo, espalha a mira e fica previsível.
  return {
    attributeBonus: action === 'cross' ? -6 : -5,
    sigmaFactor: 1.18,
    readDelta: 0.03,
    weakFoot: true,
    label: '⚠️ Pé fraco: menos precisão e defesa lê mais fácil',
  };
}

/** Janela de timing extra do drible (px): ambidestro finta pros dois lados. */
export function dribbleTimingBonusPx(foot: Footedness | undefined): number {
  return foot === 'both' ? 8 : 0;
}
