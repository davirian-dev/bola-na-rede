import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Auditoria 2026-12-31 — Performance Celular Fraco', () => {
  it('altinha-3d só importa cena 3D com rodaAberta === true e faz dispose completo de GPU', () => {
    const pageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/app/altinha-3d/page.tsx'), 'utf8');
    expect(pageSrc).toContain('if (!started || !rodaAberta) return;');
    expect(pageSrc).toContain('[started, rodaAberta]');

    const sceneSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/altinha3dScene.ts'), 'utf8');
    expect(sceneSrc).toContain('document.hidden');
    expect(sceneSrc).toContain('scene.traverse');
  });

  it('CareerStoryPanel não assina a store inteira com useGameStore()', () => {
    const storySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/game/CareerStoryPanel.tsx'), 'utf8');
    expect(storySrc).not.toMatch(/useGameStore\(\s*\)/);
  });

  it('altinha3dScene não importa etapaDAssets morto, layout remove preconnect ocioso e lazyComponent evita re-load', () => {
    const sceneSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/altinha3dScene.ts'), 'utf8');
    expect(sceneSrc).not.toContain('etapaDAssets');

    const layoutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(layoutSrc).not.toContain('fonts.googleapis.com');

    const lazySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/lazyComponent.tsx'), 'utf8');
    expect(lazySrc).toContain('if (cached) return;');

    const chibiSrc = fs.readFileSync(path.resolve(process.cwd(), 'public/chibi3d/app.js'), 'utf8');
    // 02/01/2027: a guarda antiga lia glbFaceMesh.visible antes de glbFaceMesh existir; agora exige a guarda contra undefined.
    expect(chibiSrc).toContain('if (typeof glbFaceMesh !== "undefined" && glbFaceMesh && glbFaceMesh.visible && typeof drawGlbFace === "function")');
    expect(chibiSrc).toContain('pagehide');
  });
});
