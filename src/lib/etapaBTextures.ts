// Etapa B: texturas reais CC0 (Poly Haven) do chão por cenário do freestyle.
// Lazy: o chunk de assets só baixa em qualidade Alto/Ultra; Básico não baixa nada.
import type { ScenarioId } from '@/engine/freestyle';

const TEXTURE_BY_SCENARIO: Record<ScenarioId, string> = {
  'praia-itapua': 'areia',
  'campo-terra': 'terra',
  'quadra-favela': 'asfalto',
  'campo-grama': 'grama',
  rua: 'asfalto',
};

const cache = new Map<string, HTMLImageElement>();
let loading = false;

export function ensureEtapaBTextures() {
  if (loading || typeof window === 'undefined') return;
  loading = true;
  import('./etapaBAssets')
    .then(({ ETAPA_B_B64, ETAPA_B_MIME }) => {
      for (const key of ['areia', 'terra', 'asfalto', 'grama', 'tijolo', 'spark', 'flare']) {
        if (cache.has(key) || !ETAPA_B_B64[key]) continue;
        const img = new Image();
        img.src = `data:${ETAPA_B_MIME[key]};base64,${ETAPA_B_B64[key]}`;
        cache.set(key, img);
      }
    })
    .catch(() => { loading = false; });
}

export function etapaBGroundTexture(scenarioId: ScenarioId): HTMLImageElement | null {
  const img = cache.get(TEXTURE_BY_SCENARIO[scenarioId]);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

export function etapaBParticle(name: 'spark' | 'flare'): HTMLImageElement | null {
  const img = cache.get(name);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
