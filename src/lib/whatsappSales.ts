/**
 * Canal de venda/comprovante: WhatsApp só com número configurado
 * (NEXT_PUBLIC_WHATSAPP_VENDAS, só dígitos com DDI). Sem número, o link
 * antigo abria o seletor de contatos do próprio comprador e o pedido
 * nunca chegava ao vendedor — cai para e-mail (chave Pix) de verdade.
 */
export function salesContactUrl(message: string, fallbackEmail?: string): string {
  const phone = (process.env.NEXT_PUBLIC_WHATSAPP_VENDAS || '').replace(/\D/g, '');
  if (phone.length >= 12) {
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }
  const email = fallbackEmail || process.env.NEXT_PUBLIC_PIX_KEY || '';
  return `mailto:${email}?subject=${encodeURIComponent('Bola na Rede — pedido/comprovante')}&body=${encodeURIComponent(message)}`;
}
