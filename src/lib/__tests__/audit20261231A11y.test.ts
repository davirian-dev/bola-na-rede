import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Auditoria 2026-12-31 — Acessibilidade (WCAG 2.2 AA)', () => {
  it('cards principais de /new-career não usam <div onClick> inacessível por teclado', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/app/new-career/page.tsx'), 'utf8');
    expect(src).not.toMatch(/<div[^>]*onClick=\{\(\)\s*=>\s*handleSelectMode\(/);
    expect(src).not.toMatch(/<div[^>]*onClick=\{\(\)\s*=>\s*setManagerArchetype\(/);
    expect(src).not.toMatch(/<div[^>]*onClick=\{\(\)\s*=>\s*setManagerPhilosophy\(/);
  });

  it('ProModal e NSSPlayerShopModal possuem role="dialog", aria-modal="true" e aria-labelledby', () => {
    const proSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/game/ProModal.tsx'), 'utf8');
    expect(proSrc).toContain('role="dialog"');
    expect(proSrc).toContain('aria-modal="true"');
    expect(proSrc).toContain('aria-labelledby="pro-modal-title"');
    expect(proSrc).toContain('aria-label="Fechar"');

    const shopSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/game/NSSPlayerShopModal.tsx'), 'utf8');
    expect(shopSrc).toContain('role="dialog"');
    expect(shopSrc).toContain('aria-modal="true"');
    expect(shopSrc).toContain('aria-labelledby="nss-shop-title"');
  });

  it('DeleteSlotConfirm usa bg-rose-600 para contraste >= 4.5:1 com text-white', () => {
    const delSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/game/DeleteSlotConfirm.tsx'), 'utf8');
    expect(delSrc).toContain('bg-rose-600');
  });

  it('useModalDismiss restaura foco, layout tem Skip Link e ThemeToggle tem alvo >= 44px', () => {
    const hookSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/hooks/useModalDismiss.ts'), 'utf8');
    expect(hookSrc).toContain('activeElement');

    const layoutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(layoutSrc).toContain('#main-content');

    const themeSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/layout/ThemeToggle.tsx'), 'utf8');
    expect(themeSrc).toContain('min-w-11');
  });

  it('globals.css garante contraste AA no tema claro, escopa select para .dark e reduz aurora no mobile; Sidebar/MobileBottomNav têm ARIA/Escape', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
    expect(css).toContain('--primary: #047857;');
    expect(css).toContain('--destructive: #dc2626;');
    expect(css).toContain('.dark select');

    const sidebar = fs.readFileSync(path.resolve(process.cwd(), 'src/components/layout/DesktopSidebar.tsx'), 'utf8');
    expect(sidebar).toContain('aria-label="Navegação lateral"');
    expect(sidebar).toContain('aria-expanded={!collapsed}');

    const mobileNav = fs.readFileSync(path.resolve(process.cwd(), 'src/components/layout/MobileBottomNav.tsx'), 'utf8');
    expect(mobileNav).toContain('useModalDismiss');
  });
});
