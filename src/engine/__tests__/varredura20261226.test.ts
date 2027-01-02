import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Lote de correção da varredura de 26/12/2026 (copy/loja/suporte).
// Trava as promessas que a revisão cega achou contraditórias em produção.
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');

describe('varredura 26/12 — Arena X1 é CPU, sem badge ONLINE', () => {
  it('sidebar usa badge CPU e não promete PvP online', () => {
    const sidebar = read('../../components/layout/DesktopSidebar.tsx');
    expect(sidebar).toContain("badge: 'CPU'");
    expect(sidebar).not.toContain("badge: 'ONLINE'");
  });
});

describe('varredura 26/12 — Dinastia não é benefício PRO', () => {
  it('nenhuma tela vende dinastia como desbloqueio do PRO', () => {
    for (const rel of [
      '../../app/landing.ts',
      '../../app/entrar/page.tsx',
      '../../components/layout/DesktopSidebar.tsx',
      '../../components/game/ProModal.tsx',
    ]) {
      const src = read(rel).toLowerCase();
      expect(src, rel).not.toContain('dinastia sem limites');
      expect(src, rel).not.toContain('desbloqueie dinastia');
      expect(src, rel).not.toContain('infinitas gerações');
      expect(src, rel).not.toContain('até 2 gerações');
    }
  });

  it('entrar mostra dinastia inclusa no grátis e no PRO', () => {
    const entrar = read('../../app/entrar/page.tsx');
    expect(entrar).toContain('Incluso: filho assume ao aposentar');
    expect(entrar).toContain('Incluso (igual ao grátis)');
  });
});

describe('varredura 26/12 — loja honesta', () => {
  it('Pacote Galáctico não promete Acesso Prioritário Arena X1', () => {
    expect(read('../../app/loja-pix/page.tsx')).not.toContain('Acesso Prioritário Arena X1');
  });

  it('PRO Vitalício tem card próprio no mesmo canal da loja', () => {
    const loja = read('../../app/loja-pix/page.tsx');
    expect(loja).toContain("id: 'pkg_vip_vitalicio'");
    expect(loja).toContain('PRO Vitalício (pagamento único)');
    expect(loja).toContain('price: PRO_LIFETIME_LABEL');
    // O pedido sai pelo mesmo salesContactUrl dos outros pacotes.
    // 02/01/2027: a loja passou a usar salesContactHref (mesmo canal, com fallback p/ /suporte sem destinatário).
    expect(loja).toContain('salesContactHref(');
  });
});

describe('varredura 26/12 — canal único e suporte real', () => {
  it('suporte, termos e privacidade usam o mesmo salesChannel da loja', () => {
    for (const rel of [
      '../../app/suporte/page.tsx',
      '../../app/termos/page.tsx',
      '../../app/privacidade/page.tsx',
    ]) {
      expect(read(rel), rel).toContain('salesChannel()');
    }
  });

  it('suporte mostra canal clicável antes do formulário e rotula o form como local', () => {
    const suporte = read('../../app/suporte/page.tsx');
    expect(suporte).toContain('Canal oficial de suporte e reembolso');
    expect(suporte.indexOf('Canal oficial de suporte e reembolso')).toBeLessThan(
      suporte.indexOf('<form'),
    );
    expect(suporte).toContain('Registro local neste aparelho (não envia)');
    expect(suporte).toContain('Salvar registro neste aparelho');
    expect(suporte).not.toContain('Enviar Chamado');
    expect(suporte).not.toContain('comprovante no WhatsApp');
  });

  it('termos apontam reembolso de 7 dias pro canal oficial, não pro formulário local', () => {
    const termos = read('../../app/termos/page.tsx');
    expect(termos).toContain('pedir reembolso pelo canal oficial');
    expect(termos).toContain('formulário da página de Suporte é só um registro salvo no seu aparelho');
    expect(termos).not.toContain('você chama no WhatsApp');
    expect(termos).not.toContain('(WhatsApp) ou pela página de Suporte');
  });
});

describe('varredura 26/12 — /entrar sem exagero', () => {
  it('visitante testa Série D e minigames, não "todas as funcionalidades"', () => {
    const entrar = read('../../app/entrar/page.tsx');
    expect(entrar).not.toContain('todas as funcionalidades do jogo imediatamente');
    expect(entrar).toContain('testar a carreira começando na Série D e os minigames imediatamente');
  });
});
