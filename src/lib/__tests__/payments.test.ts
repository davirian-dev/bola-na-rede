import { describe, expect, it } from 'vitest';
import {
  createAutomaticPixCharge,
  isMercadoPagoConfigured,
  resolvePaymentStatus,
} from '../payments';

describe('resolvePaymentStatus', () => {
  it('sem token -> manual, sem cobrança automática', () => {
    expect(resolvePaymentStatus({})).toEqual({
      mode: 'manual_whatsapp',
      automaticEnabled: false,
      reason: 'not_configured',
    });
  });

  it('placeholder não conta como token', () => {
    expect(isMercadoPagoConfigured({ MERCADO_PAGO_ACCESS_TOKEN: 'your-token-here' })).toBe(false);
    expect(resolvePaymentStatus({ MERCADO_PAGO_ACCESS_TOKEN: 'xxxx' }).reason).toBe(
      'not_configured',
    );
  });

  it('token sem flag -> continua manual (disabled)', () => {
    const status = resolvePaymentStatus({ MERCADO_PAGO_ACCESS_TOKEN: 'token-de-teste' });
    expect(status.mode).toBe('manual_whatsapp');
    expect(status.automaticEnabled).toBe(false);
    expect(status.reason).toBe('disabled');
  });

  it('token + flag, sem fluxo implementado -> manual (not_implemented), nunca finge', () => {
    const status = resolvePaymentStatus({
      MERCADO_PAGO_ACCESS_TOKEN: 'token-de-teste',
      MERCADO_PAGO_ENABLED: 'true',
    });
    expect(status.automaticEnabled).toBe(false);
    expect(status.reason).toBe('not_implemented');
  });
});

describe('createAutomaticPixCharge', () => {
  it('recusa cobrança enquanto o fluxo não existe', async () => {
    const result = await createAutomaticPixCharge(
      { packageId: 'pkg_craque', amountCents: 990, description: 'Pacote Craque' },
      {},
    );
    expect(result).toEqual({ ok: false, reason: 'not_configured' });
  });

  it('valida o pedido antes de qualquer coisa', async () => {
    expect(
      await createAutomaticPixCharge({ packageId: '', amountCents: 990, description: 'x' }, {}),
    ).toEqual({ ok: false, reason: 'invalid_request' });
    expect(
      await createAutomaticPixCharge({ packageId: 'pkg', amountCents: 0, description: 'x' }, {}),
    ).toEqual({ ok: false, reason: 'invalid_request' });
    expect(
      await createAutomaticPixCharge({ packageId: 'pkg', amountCents: 9.9, description: 'x' }, {}),
    ).toEqual({ ok: false, reason: 'invalid_request' });
  });
});
