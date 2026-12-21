// Gramado/clima VIP (PRO): a escolha salva só vale com plano PRO.
// Free (ou valor forjado/inválido no save) cai no padrão — gate no
// consumo, não só no modal que salva.
import type { MatchWeatherType, PitchPatternType } from '@/types/game';
import type { PlanTier } from '@/lib/entitlement';

export const DEFAULT_PITCH_PATTERN: PitchPatternType = 'striped';
export const DEFAULT_WEATHER: MatchWeatherType = 'sunny';

const PATTERNS: PitchPatternType[] = ['striped', 'checkered', 'circles', 'varzea', 'futuristic'];
const WEATHERS: MatchWeatherType[] = ['sunny', 'rainy', 'snowy', 'windy'];

export interface VipStadium {
  pattern: PitchPatternType;
  weather: MatchWeatherType;
  /** Cores base/faixa do gramado no radar da partida. */
  base: string;
  stripe: string;
}

const PALETTES: Record<PitchPatternType, { base: string; stripe: string }> = {
  striped: { base: '#064e3b', stripe: '#047857' },
  checkered: { base: '#065f46', stripe: '#059669' },
  circles: { base: '#134e4a', stripe: '#0f766e' },
  varzea: { base: '#713f12', stripe: '#854d0e' },
  futuristic: { base: '#022c22', stripe: '#065f46' },
};

export function resolveVipStadium(
  planTier: PlanTier,
  pattern: unknown,
  weather: unknown,
): VipStadium {
  const isPro = planTier === 'pro';
  const resolvedPattern =
    isPro && PATTERNS.includes(pattern as PitchPatternType)
      ? (pattern as PitchPatternType)
      : DEFAULT_PITCH_PATTERN;
  const resolvedWeather =
    isPro && WEATHERS.includes(weather as MatchWeatherType)
      ? (weather as MatchWeatherType)
      : DEFAULT_WEATHER;
  return { pattern: resolvedPattern, weather: resolvedWeather, ...PALETTES[resolvedPattern] };
}

/** Ambidestro é benefício PRO: gate na store, não só no botão da tela. */
export function resolvePreferredFoot<T extends string>(planTier: PlanTier, foot: T): T | 'right' {
  if (foot === 'both' && planTier !== 'pro') return 'right';
  return foot;
}
