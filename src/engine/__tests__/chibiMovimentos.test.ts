import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHIBI_MOVES } from '@/engine/chibiAge';

// Paridade editor <-> clipes <-> painel standalone: movimento listado sem
// clipe (ou clipe órfão) é resíduo que o jogador nunca vê.
const require = createRequire(import.meta.url);
const { CLIPS, BONES } = require('../../../public/chibi3d/movimentos.js') as {
  CLIPS: Record<string, {
    label: string; dur: number; loop: boolean; contact?: number;
    keys: { t: number; pose: Record<string, number[]> }[];
  }>;
  BONES: string[];
};
const clipIds = Object.keys(CLIPS);

describe('movimentos chibi 3D', () => {
  it('editor, clipes e painel standalone têm os mesmos movimentos', () => {
    const editorIds = CHIBI_MOVES.map((m) => m.id).filter(Boolean);
    const html = readFileSync(join(process.cwd(), 'public/chibi3d/index.html'), 'utf8');
    const panelIds = [...html.matchAll(/data-move="([a-z]+)"/g)].map((m) => m[1]);
    expect([...editorIds].sort()).toEqual([...clipIds].sort());
    expect([...panelIds].sort()).toEqual([...clipIds].sort());
  });

  it('Etapa 2 completa: corrida, drible, passe, carrinho e goleiro', () => {
    for (const id of ['corrida', 'drible', 'passe', 'carrinho', 'goleiro']) {
      expect(clipIds).toContain(id);
    }
  });

  it('clipes sãos: duração, contato, tempos crescentes e ossos do rig', () => {
    const bones = new Set(BONES);
    expect(BONES).toHaveLength(15);
    for (const [id, clip] of Object.entries(CLIPS)) {
      expect(clip.dur, id).toBeGreaterThan(0);
      if (clip.contact !== undefined) {
        expect(clip.contact, id).toBeGreaterThanOrEqual(0);
        expect(clip.contact, id).toBeLessThanOrEqual(1);
      }
      let prev = -1;
      for (const key of clip.keys) {
        expect(key.t, `${id} tempo`).toBeGreaterThan(prev);
        expect(key.t, `${id} tempo`).toBeLessThanOrEqual(1);
        prev = key.t;
        for (const bone of Object.keys(key.pose)) {
          expect(bones.has(bone), `${id}: osso ${bone}`).toBe(true);
        }
      }
    }
  });
});
