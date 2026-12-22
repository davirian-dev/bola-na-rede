import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseSaveFile, MAX_DECOMPRESSED_SAVE_CHARS } from '@/store/saveFile';
import { dedupeNewsAgainstFeed, headlineSkeleton } from '@/engine/newsGenerator';

describe('P1 lote1', () => {
  it('bomba LZ: teto pós-descompressão existe e é finito', () => {
    // A recusa em si é testada com mock em p1Lote1Bomb.test.ts (comprimir
    // 32MB de verdade no teste levaria minutos; descomprimir é rápido).
    expect(MAX_DECOMPRESSED_SAVE_CHARS).toBeGreaterThan(1024 * 1024);
    expect(MAX_DECOMPRESSED_SAVE_CHARS).toBeLessThanOrEqual(64 * 1024 * 1024);
    expect(parseSaveFile('LZ:@@@').ok).toBe(false);
  });

  it('deep link ?mode=manager pula escolha de modo', () => {
    const src = readFileSync('src/app/new-career/page.tsx', 'utf8');
    expect(src).toContain("['manager', 'player'].includes");
    expect(src).toContain("get('mode')");
  });

  it('entrar tem esqueci senha, recovery e restaurar PRO', () => {
    const src = readFileSync('src/app/entrar/page.tsx', 'utf8');
    expect(src).toContain('resetPasswordForEmail');
    expect(src).toContain('PASSWORD_RECOVERY');
    expect(src).toContain('updateUser({ password: newPassword })');
    expect(src).toContain('Já paguei: restaurar PRO');
    expect(src).toContain('Esqueci minha senha');
  });

  it('manchetes: dedupe entre fontes contra topo do feed', () => {
    const feed = [{ headline: 'Rodada 12 tem noite de gala' }];
    const incoming = [
      { headline: 'Rodada 30 tem noite de gala' },
      { headline: 'Zebra histórica no interior' },
      { headline: 'Zebra histórica no interior' },
    ];
    const out = dedupeNewsAgainstFeed(incoming, feed);
    expect(out.map((n) => n.headline)).toEqual(['Zebra histórica no interior']);
    expect(headlineSkeleton('Gol aos 45 do 2º tempo')).toBe('gol aos # do #º tempo');
  });
});
