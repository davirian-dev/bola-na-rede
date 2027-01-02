import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Regressão 02/01/2027: applyScene() é chamado na linha ~705, antes de
// "var glbFaceMesh = new THREE.Mesh(" (~1055). Como var é içado como
// undefined, applyGlbColors lia glbFaceMesh.visible e lançava
// "Cannot read properties of undefined (reading 'visible')", abortando o
// resto da inicialização do chibi 3D (/jogar, /dashboard, /online, /altinha-3d).
describe('chibi3d — applyGlbColors antes de glbFaceMesh existir', () => {
  const src = readFileSync(path.resolve(__dirname, '../../../public/chibi3d/app.js'), 'utf8');

  it('a chamada inicial de applyScene acontece antes da criação de glbFaceMesh (pré-condição)', () => {
    const call = src.indexOf('applyScene(); applyHair(); applySkin();');
    const decl = src.indexOf('var glbFaceMesh = new THREE.Mesh(');
    expect(call).toBeGreaterThan(-1);
    expect(decl).toBeGreaterThan(-1);
    expect(call).toBeLessThan(decl);
  });

  it('applyGlbColors só lê glbFaceMesh.visible com guarda contra undefined', () => {
    const fn = src.slice(src.indexOf('function applyGlbColors()'));
    const line = fn.split(/\r?\n/).find((l) => l.includes('drawGlbFace()') && l.includes('.visible')) ?? '';
    expect(line).toMatch(/glbFaceMesh\s*&&/);
    expect(line).not.toMatch(/^\s*if \(glbFaceMesh\.visible/);
  });
});
