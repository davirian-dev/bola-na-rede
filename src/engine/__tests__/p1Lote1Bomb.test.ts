import { describe, expect, it, vi } from 'vitest';

vi.mock('lz-string', () => ({
  default: {
    decompressFromUTF16: () => 'a'.repeat(33 * 1024 * 1024),
    compressToUTF16: (s: string) => s,
  },
}));

import { parseSaveFile } from '@/store/saveFile';

describe('bomba LZ no import', () => {
  it('arquivo pequeno que descomprime gigante é recusado sem alterar carreira', () => {
    const r = parseSaveFile('LZ:pequeno');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('descomprime grande demais');
  });
});
