// Fonte única de preços do Bola na Rede (auditoria 21/12/2026).
// Loja Pix, ProModal, doação, sidebar e landing leem daqui — preço
// divergente entre superfícies foi achado de auditoria, não repetir.
export const PRICING = {
  /** PRO mensal (30 dias). */
  proMonthlyBRL: 4.9,
  /** PRO vitalício (pagamento único). Doação a partir deste valor = PRO. */
  proLifetimeBRL: 9.9,
  packages: {
    aspiranteBRL: 4.9,
    craqueBRL: 9.9,
    galacticoBRL: 19.9,
  },
} as const;

export function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

export const PRO_MONTHLY_LABEL = formatBRL(PRICING.proMonthlyBRL);
export const PRO_LIFETIME_LABEL = formatBRL(PRICING.proLifetimeBRL);

/** Prazo honesto da entrega manual (WhatsApp + comprovante). */
export const MANUAL_DELIVERY_DEADLINE = 'em até 24h úteis após a confirmação do comprovante';
