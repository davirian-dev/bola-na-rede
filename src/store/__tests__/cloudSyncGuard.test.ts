import { describe, expect, it } from 'vitest';
import {
  cloudBaseKey,
  decideCloudSync,
  readCloudBase,
  writeCloudBase,
} from '../cloudSyncGuard';

const T = (h: number) => `2026-12-22T${String(h).padStart(2, '0')}:00:00.000Z`;

describe('decideCloudSync', () => {
  it('sem linha na nuvem, sobe', () => {
    expect(decideCloudSync({ cloudUpdatedAt: null, baseUpdatedAt: null, localLastSavedAt: T(10) })).toBe('upload');
  });

  it('com base igual à nuvem, sobe (só este aparelho jogou)', () => {
    expect(decideCloudSync({ cloudUpdatedAt: T(10), baseUpdatedAt: T(10), localLastSavedAt: T(11) })).toBe('upload');
  });

  it('nuvem mudou desde a base = outro aparelho jogou, conflito', () => {
    expect(decideCloudSync({ cloudUpdatedAt: T(12), baseUpdatedAt: T(10), localLastSavedAt: T(11) })).toBe('conflict');
  });

  it('formato do Postgres (+00:00) compara igual ao ISO local', () => {
    expect(
      decideCloudSync({
        cloudUpdatedAt: '2026-12-22T10:00:00+00:00',
        baseUpdatedAt: T(10),
        localLastSavedAt: T(11),
      }),
    ).toBe('upload');
  });

  it('sem base e nuvem mais nova que o save local, conflito (aparelho velho não apaga o novo)', () => {
    expect(decideCloudSync({ cloudUpdatedAt: T(12), baseUpdatedAt: null, localLastSavedAt: T(9) })).toBe('conflict');
  });

  it('sem base e save local mais novo, sobe (primeira sincronização legítima)', () => {
    expect(decideCloudSync({ cloudUpdatedAt: T(9), baseUpdatedAt: null, localLastSavedAt: T(12) })).toBe('upload');
  });

  it('sem base e sem horário local, não arrisca sobrescrever', () => {
    expect(decideCloudSync({ cloudUpdatedAt: T(9), baseUpdatedAt: null, localLastSavedAt: null })).toBe('conflict');
  });

  it('horário da nuvem ilegível não trava a sincronização', () => {
    expect(decideCloudSync({ cloudUpdatedAt: 'lixo', baseUpdatedAt: null, localLastSavedAt: T(9) })).toBe('upload');
  });
});

describe('base por usuário e slot', () => {
  it('grava e lê separado por slot, sem vazar entre contas', () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
    writeCloudBase(storage, 'user-a', 1, T(10));
    writeCloudBase(storage, 'user-a', 2, T(11));
    expect(readCloudBase(storage, 'user-a', 1)).toBe(T(10));
    expect(readCloudBase(storage, 'user-a', 2)).toBe(T(11));
    expect(readCloudBase(storage, 'user-b', 1)).toBeNull();
    expect(cloudBaseKey('user-a', 1)).not.toBe(cloudBaseKey('user-a', 2));
  });

  it('storage que lança não quebra leitura nem escrita', () => {
    const storage = {
      getItem: () => { throw new Error('bloqueado'); },
      setItem: () => { throw new Error('bloqueado'); },
    };
    expect(readCloudBase(storage, 'u', 1)).toBeNull();
    expect(() => writeCloudBase(storage, 'u', 1, T(10))).not.toThrow();
  });
});
