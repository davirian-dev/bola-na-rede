/**
 * Canal de venda/comprovante: WhatsApp só com número configurado
 * (NEXT_PUBLIC_WHATSAPP_VENDAS, só dígitos com DDI). Sem número, cai para
 * o e-mail da chave Pix — o MESMO destino que o modal PRO mostra.
 *
 * P0 21/12 (auditoria de rotas): a /loja-pix chamava salesContactUrl sem
 * fallbackEmail e sem NEXT_PUBLIC_PIX_KEY em produção, gerando
 * `mailto:?subject=...` SEM destinatário — pedido nunca chegava. O
 * fallback agora mora aqui (fonte única) e mailto vazio é impossível.
 */

/** Chave Pix/e-mail de vendas exibida no modal PRO (lida de NEXT_PUBLIC_PIX_KEY). */
export const SALES_PIX_EMAIL = (process.env.NEXT_PUBLIC_PIX_KEY || '').trim();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function salesPixEmail(fallbackEmail?: string): string {
  const candidate = (fallbackEmail || process.env.NEXT_PUBLIC_PIX_KEY || '').trim();
  return EMAIL_RE.test(candidate) ? candidate : SALES_PIX_EMAIL;
}

/** 'whatsapp' só com número de vendas configurado; senão o canal é e-mail. */
export function salesChannel(): 'whatsapp' | 'email' {
  const phone = (process.env.NEXT_PUBLIC_WHATSAPP_VENDAS || '').replace(/\D/g, '');
  return phone.length >= 12 ? 'whatsapp' : 'email';
}

/** Rota interna usada quando não há WhatsApp nem e-mail de vendas configurado. */
export const SALES_UNAVAILABLE_HREF = '/suporte';

/** Verdadeiro quando existe WhatsApp (>= 12 dígitos) ou e-mail Pix válido. */
export function isSalesContactConfigured(fallbackEmail?: string): boolean {
  return salesChannel() === 'whatsapp' || EMAIL_RE.test(salesPixEmail(fallbackEmail));
}

/**
 * Link seguro para botões de pedido/suporte: igual a salesContactUrl, mas
 * sem canal configurado devolve a página de Suporte em vez de
 * "mailto:?subject=..." sem destinatário (auditoria 02/01/2027).
 */
export function salesContactHref(message: string, fallbackEmail?: string): string {
  if (!isSalesContactConfigured(fallbackEmail)) return SALES_UNAVAILABLE_HREF;
  return salesContactUrl(message, fallbackEmail);
}
export function salesContactUrl(message: string, fallbackEmail?: string): string {
  const phone = (process.env.NEXT_PUBLIC_WHATSAPP_VENDAS || '').replace(/\D/g, '');
  if (phone.length >= 12) {
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }
  const email = salesPixEmail(fallbackEmail);
  return `mailto:${email}?subject=${encodeURIComponent('Bola na Rede — pedido/comprovante')}&body=${encodeURIComponent(message)}`;
}
