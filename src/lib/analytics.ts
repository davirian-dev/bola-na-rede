// ==============================================================================
// BOLA NA REDE: analytics do funil de venda (src/lib/analytics.ts)
// ==============================================================================
// Funil: entrou -> jogou -> voltou -> compartilhou -> paywall -> checkout -> pagou. Medir só visita
// no GA não diz onde a venda vaza; estes eventos dizem.
//
// Consent-gated de verdade (LGPD): só dispara com o aceite do banner
// (`bolanarede_lgpd_consent === 'accepted'`, mesma chave do LgpdBanner e
// do consent default no layout) E com o gtag carregado. Sem aceite, sem
// gtag, no servidor ou com localStorage bloqueado: silêncio total.
// Analytics NUNCA quebra o jogo: qualquer erro vira `false`, sem throw.

export const LGPD_CONSENT_KEY = 'bolanarede_lgpd_consent';

export type FunnelEvent =
  | 'entrou'
  | 'jogou'
  | 'voltou'
  | 'compartilhou'
  | 'cta_clicado'
  | 'paywall_abriu'
  | 'checkout_pix_clicado'
  | 'pagou';

export interface FunnelParams {
  /** Origem do clique/abertura (ex.: 'promodal', 'landing'). */
  origem?: string;
  /** Ciclo escolhido no paywall. */
  ciclo?: 'monthly' | 'lifetime';
  /** Plano de quem abriu/clicou. */
  plano_atual?: 'free' | 'pro';
  /** Passo dentro do checkout (ex.: 'copiar_pix', 'enviar_comprovante'). */
  acao?: string;
  /** Valor do plano em R$ no momento do clique. */
  valor_brl?: number;
  [key: string]: string | number | boolean | undefined;
}

type GtagFn = (...args: unknown[]) => void;

/**
 * Dispara um evento do funil no gtag, se houver consentimento.
 * Retorna `true` só quando o evento foi entregue ao gtag.
 */
export function trackFunnel(evento: FunnelEvent, params?: FunnelParams): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.localStorage?.getItem(LGPD_CONSENT_KEY) !== 'accepted') return false;

    const gtag = (window as unknown as { gtag?: GtagFn }).gtag;
    if (typeof gtag !== 'function') return false;

    const clean: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined) clean[key] = value;
    }
    gtag('event', evento, clean);
    return true;
  } catch {
    // localStorage bloqueado (modo privado/iframe) ou gtag quebrado:
    // o jogo segue, a métrica é que fica sem esse evento.
    return false;
  }
}
