// Vibração curta de feedback do lance. Respeita a preferência salva
// (bnr_haptics=off desliga) e nunca quebra em aparelho sem suporte.
export function haptic(pattern: number | readonly number[]): void {
  try {
    if (typeof window === 'undefined' || !('vibrate' in navigator)) return;
    if (window.localStorage?.getItem('bnr_haptics') === 'off') return;
    navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    /* sem vibração, sem erro */
  }
}

export const HAPTIC = {
  kick: 18,
  goal: [30, 40, 60],
  miss: 35,
  tap: 10,
} as const;
