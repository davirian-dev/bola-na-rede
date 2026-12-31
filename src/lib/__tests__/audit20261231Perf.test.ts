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
});
