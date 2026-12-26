import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');

// Bugs achados no S23+ real em 24/12/2026.
describe('bugs S23+ 24/12/2026', () => {
  it('treino de chute: toque antes da cena Phaser existir entra na fila', () => {
    const minigame = read('src/components/match/PhaserPitchMinigame.tsx');
    // Botões de direção passam pelo handler com fila, nos dois modos
    // (Treino Livre e Desafio 5 Chutes usam o mesmo caminho).
    expect(minigame).toContain('onClick={() => handleQuickShot(-1)}');
    expect(minigame).toContain('onClick={() => handleQuickShot(0)}');
    expect(minigame).toContain('onClick={() => handleQuickShot(1)}');
    expect(minigame).not.toContain('onClick={() => triggerQuickShotRef.current?.(');
    // Sem cena, enfileira; com cena pronta, dispara o toque enfileirado.
    expect(minigame).toContain('pendingQuickShotRef.current = side;');
    expect(minigame).toContain('triggerQuickShotRef.current?.(side);');
    expect(minigame).toContain('setSceneReady(true);');
    // Cleanup não deixa toque cair em cena destruída.
    expect(minigame).toContain('triggerQuickShotRef.current = null;');
    expect(minigame).toContain('setSceneReady(false);');
  });
});
