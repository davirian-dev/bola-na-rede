// Delta-time dos minigames (Onda B): a física era "por frame", então tela
// de 120Hz rodava o lance 2× mais rápido que a de 60Hz. Agora cada passo é
// escalado pelo tempo real decorrido, normalizado p/ o frame de 60fps
// (dtScale = 1 a 60Hz, 0,5 a 120Hz, 2 a 30Hz), com teto anti-salto.

export const FRAME_MS_60 = 1000 / 60;
/** Teto de 50ms: aba que voltou do fundo não teleporta a bola. */
export const MAX_FRAME_MS = 50;

export function frameDtScale(previousTimestamp: number | undefined, timestamp: number): number {
  if (
    previousTimestamp === undefined
    || !Number.isFinite(previousTimestamp)
    || !Number.isFinite(timestamp)
    || timestamp <= previousTimestamp
  ) {
    return 1;
  }
  const dtMs = Math.min(MAX_FRAME_MS, timestamp - previousTimestamp);
  return dtMs / FRAME_MS_60;
}

/**
 * Suavização exponencial independente de fps: equivalente a
 * `x += (alvo - x) * k` por frame a 60Hz, em qualquer taxa.
 */
export function dampFactor(k: number, dtScale: number): number {
  return 1 - Math.pow(1 - k, dtScale);
}

/** Relógio de frame reutilizável dentro do loop rAF de um minigame. */
export class FrameClock {
  private last: number | undefined;

  /** Chamar no início de cada frame; retorna a escala do passo. */
  tick(timestamp: number): number {
    const scale = frameDtScale(this.last, timestamp);
    this.last = timestamp;
    return scale;
  }

  reset(): void {
    this.last = undefined;
  }
}
