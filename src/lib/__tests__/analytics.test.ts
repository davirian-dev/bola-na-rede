import { afterEach, describe, expect, it, vi } from 'vitest';
import { LGPD_CONSENT_KEY, trackFunnel } from '../analytics';

function stubBrowser(consent: string | null, gtag?: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => (key === LGPD_CONSENT_KEY ? consent : null),
    },
    ...(gtag ? { gtag } : {}),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('trackFunnel (funil consent-gated)', () => {
  it('com aceite LGPD e gtag, dispara evento tipado com params', () => {
    const gtag = vi.fn();
    stubBrowser('accepted', gtag);
    expect(
      trackFunnel('checkout_pix_clicado', {
        origem: 'promodal',
        acao: 'copiar_pix',
        ciclo: 'monthly',
        valor_brl: 4.9,
      }),
    ).toBe(true);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith('event', 'checkout_pix_clicado', {
      origem: 'promodal',
      acao: 'copiar_pix',
      ciclo: 'monthly',
      valor_brl: 4.9,
    });
  });

  it('sem aceite (recusado ou nunca respondeu) não dispara nada', () => {
    const gtag = vi.fn();
    stubBrowser('declined', gtag);
    expect(trackFunnel('paywall_abriu')).toBe(false);
    stubBrowser(null, gtag);
    expect(trackFunnel('paywall_abriu')).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
  });

  it('com aceite mas sem gtag carregado, silêncio sem quebrar', () => {
    stubBrowser('accepted');
    expect(trackFunnel('paywall_abriu', { origem: 'promodal' })).toBe(false);
  });

  it('no servidor (sem window) não dispara nem quebra', () => {
    expect(trackFunnel('entrou')).toBe(false);
  });

  it('localStorage bloqueado ou gtag quebrado viram false, sem throw', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('bloqueado');
      },
      gtag: vi.fn(),
    });
    expect(trackFunnel('paywall_abriu')).toBe(false);

    stubBrowser(
      'accepted',
      vi.fn(() => {
        throw new Error('gtag quebrado');
      }),
    );
    expect(trackFunnel('paywall_abriu')).toBe(false);
  });

  it('params undefined são removidos antes do gtag', () => {
    const gtag = vi.fn();
    stubBrowser('accepted', gtag);
    expect(trackFunnel('paywall_abriu', { origem: 'promodal', acao: undefined })).toBe(true);
    expect(gtag).toHaveBeenCalledWith('event', 'paywall_abriu', { origem: 'promodal' });
  });
});
