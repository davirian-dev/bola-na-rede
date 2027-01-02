import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isSalesContactConfigured, salesContactHref, SALES_UNAVAILABLE_HREF } from '@/lib/whatsappSales';

// Regressão 02/01/2027: sem NEXT_PUBLIC_WHATSAPP_VENDAS e sem
// NEXT_PUBLIC_PIX_KEY, /loja-pix, /suporte e /termos geravam
// "mailto:?subject=..." sem destinatário (pedido nunca chegava).
describe('canal de vendas sem destinatário configurado', () => {
  const noEnv = !process.env.NEXT_PUBLIC_WHATSAPP_VENDAS && !process.env.NEXT_PUBLIC_PIX_KEY;

  it('com e-mail válido, mantém o mailto com destinatário', () => {
    expect(isSalesContactConfigured('vendas@example.com')).toBe(true);
    const href = salesContactHref('Pedido teste', 'vendas@example.com');
    expect(href.startsWith('mailto:vendas@example.com?')).toBe(true);
  });

  it('sem canal configurado, cai no fallback interno em vez de mailto vazio', () => {
    if (!noEnv) return;
    expect(isSalesContactConfigured()).toBe(false);
    for (const bad of [undefined, '', '   ', 'nao-e-email']) {
      const href = salesContactHref('oi', bad);
      expect(href).toBe(SALES_UNAVAILABLE_HREF);
      expect(href.startsWith('mailto:')).toBe(false);
    }
  });

  it('loja, suporte e termos usam salesContactHref', () => {
    for (const f of ['src/app/loja-pix/page.tsx', 'src/app/suporte/page.tsx', 'src/app/termos/page.tsx']) {
      const txt = readFileSync(path.resolve(__dirname, '../../../', f), 'utf8');
      expect(txt).toContain('salesContactHref(');
    }
  });

  it('.env.example documenta NEXT_PUBLIC_PIX_KEY sem valor', () => {
    const env = readFileSync(path.resolve(__dirname, '../../../.env.example'), 'utf8');
    expect(env).toMatch(/^NEXT_PUBLIC_PIX_KEY=\s*$/m);
  });
});
