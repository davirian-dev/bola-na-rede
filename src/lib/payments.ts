// Pagamentos — estado atual: MANUAL (WhatsApp), sem cobrança automática.
//
// A loja não gera Pix copia-e-cola, não "valida" pagamento no cliente e não
// libera item/PRO por clique. A estrutura do Mercado Pago fica preparada
// atrás de variáveis de ambiente, mas DESLIGADA: mesmo com token presente,
// nenhuma cobrança é criada até o fluxo completo (criação da cobrança,
// webhook com assinatura, entrega só após pagamento aprovado) ser
// implementado e testado. Ver docs/pagamentos.md.
//
// Nunca peça nem cole token/chave em chat, print ou commit. O token do
// Mercado Pago é segredo de servidor: MERCADO_PAGO_ACCESS_TOKEN, jamais
// NEXT_PUBLIC_.

export interface PaymentEnv {
  MERCADO_PAGO_ACCESS_TOKEN?: string;
  MERCADO_PAGO_ENABLED?: string;
}

export type PaymentMode = 'manual_whatsapp' | 'mercado_pago';

export interface PaymentStatus {
  mode: PaymentMode;
  /** Cobrança automática ligada de verdade. Hoje: sempre false. */
  automaticEnabled: boolean;
  reason: 'not_configured' | 'disabled' | 'not_implemented';
}

/** Token presente (sem expor o valor). Placeholder não conta. */
export function isMercadoPagoConfigured(env: PaymentEnv): boolean {
  const token = env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) return false;
  return !/your|placeholder|example|change[-_ ]?me|x{3,}/i.test(token);
}

export function resolvePaymentStatus(env: PaymentEnv): PaymentStatus {
  if (!isMercadoPagoConfigured(env)) {
    return { mode: 'manual_whatsapp', automaticEnabled: false, reason: 'not_configured' };
  }
  if (env.MERCADO_PAGO_ENABLED?.trim().toLowerCase() !== 'true') {
    return { mode: 'manual_whatsapp', automaticEnabled: false, reason: 'disabled' };
  }
  // Token + flag presentes, mas o fluxo de cobrança/webhook ainda não foi
  // implementado: continua manual em vez de fingir cobrança automática.
  return { mode: 'manual_whatsapp', automaticEnabled: false, reason: 'not_implemented' };
}

export interface AutomaticChargeRequest {
  /** Identificador do pacote/produto vendido. */
  packageId: string;
  /** Valor em centavos (inteiro, > 0). */
  amountCents: number;
  description: string;
}

export type AutomaticChargeResult =
  | { ok: true; chargeId: string; pixCopyPaste: string }
  | { ok: false; reason: PaymentStatus['reason'] | 'invalid_request' };

/**
 * Ponto único onde a cobrança automática vai nascer. Hoje sempre recusa de
 * forma explícita — nenhum chamador deve liberar item a partir daqui sem
 * `ok: true` E confirmação de pagamento aprovado via webhook.
 */
export async function createAutomaticPixCharge(
  request: AutomaticChargeRequest,
  env: PaymentEnv = {
    MERCADO_PAGO_ACCESS_TOKEN: process.env.MERCADO_PAGO_ACCESS_TOKEN,
    MERCADO_PAGO_ENABLED: process.env.MERCADO_PAGO_ENABLED,
  },
): Promise<AutomaticChargeResult> {
  if (!request.packageId.trim() || !Number.isInteger(request.amountCents) || request.amountCents <= 0) {
    return { ok: false, reason: 'invalid_request' };
  }
  const status = resolvePaymentStatus(env);
  return { ok: false, reason: status.reason };
}
