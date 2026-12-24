import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');

// Bugs achados no S23+ real em 24/12/2026.
describe('bugs S23+ 24/12/2026', () => {
  it('faixa de Natal não é fixa: entra em fluxo e não cobre conteúdo ao rolar', () => {
    const layout = read('src/app/layout.tsx');
    const banner = read('src/components/layout/NatalBanner.tsx');
    // Componente React em fluxo no topo do body (script solto inserindo nó
    // no body quebrava a hidratação e a faixa fixa cobria o conteúdo).
    expect(layout).toContain('<NatalBanner />');
    expect(layout).not.toContain('natal-2026-banner');
    expect(banner).toContain('id="natal-2026-banner"');
    expect(banner).toContain('relative z-[60]');
    expect(banner).not.toContain('position:fixed');
    expect(banner).not.toContain('paddingTop');
    // Trava de data e cores mantidas.
    expect(banner).toContain("p === '2026-12-24' || p === '2026-12-25'");
    expect(banner).toContain('bg-[#07130c]');
    expect(banner).toContain('border-[#22c55e]');
    // Botão fechar mantido, alvo de toque >= 44px (h-11 w-11).
    expect(banner).toContain('aria-label="Fechar faixa de Natal"');
    expect(banner).toContain('h-11 w-11');
  });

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
