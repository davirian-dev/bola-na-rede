// Apagar slot (21/12/2026): backup antes, só o alvo sai, ativo não ressuscita.
import { describe, expect, it, vi } from 'vitest';
import {
  ACTIVE_SLOT_KEY,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
  createCompressedPersistStorage,
  deleteSlot,
  deleteSlotWithBackup,
  flushPersistStorage,
  parseSaveFile,
  saveSlotKey,
  saveSlotMetaKey,
  type StorageLike,
} from '../saveFile';

function memoryStorage(seed: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

function slotRaw(name: string, week = 2): string {
  return JSON.stringify({
    state: {
      mode: 'player', seasonYear: 2026, currentWeek: week,
      playerProfile: { name, clubId: 'bah' },
      clubs: { bah: { id: 'bah', name: 'Bahia' } },
      leagues: {}, allFixtures: [],
    },
    version: SAVE_VERSION,
  });
}

function slotMeta(slot: number, name: string): string {
  return JSON.stringify({
    slot, name, modeLabel: 'Modo Jogador', clubName: 'Bahia',
    seasonYear: 2026, currentWeek: 2, updatedAt: '2026-12-21T00:00:00.000Z',
  });
}

function threeSlots(active = 1) {
  return memoryStorage({
    [SAVE_STORAGE_KEY]: slotRaw('Ativo'),
    [ACTIVE_SLOT_KEY]: String(active),
    [saveSlotKey(1)]: slotRaw('Um'),
    [saveSlotMetaKey(1)]: slotMeta(1, 'Um'),
    [saveSlotKey(2)]: slotRaw('Dois'),
    [saveSlotMetaKey(2)]: slotMeta(2, 'Dois'),
    [saveSlotKey(3)]: slotRaw('Três'),
    [saveSlotMetaKey(3)]: slotMeta(3, 'Três'),
  });
}

describe('apagar slot com backup', () => {
  it('baixa o backup do slot alvo ANTES de apagar e só apaga ele', () => {
    const storage = threeSlots(1);
    const before = new Map(storage.data);
    let downloadedName = '';
    let downloadedContent = '';
    let slotStillThereAtDownload = false;
    const result = deleteSlotWithBackup(storage, 2, (fileName, content) => {
      downloadedName = fileName;
      downloadedContent = content;
      slotStillThereAtDownload = storage.data.has(saveSlotKey(2));
    });
    expect(result).toEqual({ ok: true, wasActive: false, backupFileName: downloadedName });
    expect(downloadedName).toMatch(/^bola-na-rede-slot-2-backup-antes-de-apagar-\d{4}-\d{2}-\d{2}\.json$/);
    expect(slotStillThereAtDownload).toBe(true); // backup primeiro, exclusão depois
    const parsed = parseSaveFile(downloadedContent);
    expect(parsed.ok && parsed.summary.name).toBe('Dois'); // backup é do slot 2, não do ativo
    expect(storage.data.has(saveSlotKey(2))).toBe(false);
    expect(storage.data.has(saveSlotMetaKey(2))).toBe(false);
    for (const key of [SAVE_STORAGE_KEY, ACTIVE_SLOT_KEY, saveSlotKey(1), saveSlotMetaKey(1), saveSlotKey(3), saveSlotMetaKey(3)]) {
      expect(storage.data.get(key)).toBe(before.get(key)); // resto byte a byte intacto
    }
  });

  it('slot fora de 1-3 é recusado sem baixar nem tocar em nada', () => {
    const storage = threeSlots(1);
    const before = new Map(storage.data);
    const download = vi.fn();
    for (const bad of [0, 4, -1, 1.5, Number.NaN]) {
      expect(deleteSlot(storage, bad)).toEqual({ ok: false, reason: 'invalid-slot' });
      expect(deleteSlotWithBackup(storage, bad, download)).toEqual({ ok: false, reason: 'invalid-slot' });
    }
    expect(download).not.toHaveBeenCalled();
    expect(storage.data).toEqual(before);
  });

  it('slot vazio: recusa sem baixar e sem tocar nos outros', () => {
    const storage = memoryStorage({
      [ACTIVE_SLOT_KEY]: '1',
      [saveSlotKey(1)]: slotRaw('Um'),
      [saveSlotMetaKey(1)]: slotMeta(1, 'Um'),
    });
    const before = new Map(storage.data);
    const download = vi.fn();
    expect(deleteSlotWithBackup(storage, 3, download)).toEqual({ ok: false, reason: 'empty' });
    expect(deleteSlot(storage, 3)).toEqual({ ok: false, reason: 'empty' });
    expect(download).not.toHaveBeenCalled();
    expect(storage.data).toEqual(before);
  });

  it('meta órfã (registro sem carreira) só limpa o registro, sem download', () => {
    const storage = memoryStorage({ [ACTIVE_SLOT_KEY]: '1', [saveSlotMetaKey(2)]: slotMeta(2, 'Fantasma') });
    const download = vi.fn();
    expect(deleteSlotWithBackup(storage, 2, download)).toEqual({ ok: true, wasActive: false });
    expect(download).not.toHaveBeenCalled();
    expect(storage.data.has(saveSlotMetaKey(2))).toBe(false);
  });

  it('backup impossível (slot corrompido): não apaga nada', () => {
    const storage = threeSlots(1);
    storage.data.set(saveSlotKey(2), 'LZ:@@@corrompido@@@');
    const before = new Map(storage.data);
    const download = vi.fn();
    expect(deleteSlotWithBackup(storage, 2, download)).toEqual({ ok: false, reason: 'backup-unavailable' });
    expect(download).not.toHaveBeenCalled();
    expect(storage.data).toEqual(before);
  });

  it('download que falha: não apaga nada', () => {
    const storage = threeSlots(1);
    const before = new Map(storage.data);
    const result = deleteSlotWithBackup(storage, 2, () => { throw new Error('download bloqueado'); });
    expect(result).toEqual({ ok: false, reason: 'download-failed' });
    expect(storage.data).toEqual(before);
  });
});

describe('apagar o slot ativo', () => {
  it('limpa slot, meta e chave principal; ativo fica no slot vazio; outros intactos', () => {
    const storage = threeSlots(2);
    storage.data.set(SAVE_STORAGE_KEY, slotRaw('Dois'));
    storage.data.set(`${saveSlotKey(2)}:corrupt-backup`, 'lixo2');
    storage.data.set(`${SAVE_STORAGE_KEY}:corrupt-backup`, 'lixoMain');
    storage.data.set(`${saveSlotKey(1)}:corrupt-backup`, 'lixo1');
    const download = vi.fn();
    const result = deleteSlotWithBackup(storage, 2, download);
    expect(result.ok && result.wasActive).toBe(true);
    expect(download).toHaveBeenCalledTimes(1);
    expect(storage.data.has(saveSlotKey(2))).toBe(false);
    expect(storage.data.has(saveSlotMetaKey(2))).toBe(false);
    expect(storage.data.has(`${saveSlotKey(2)}:corrupt-backup`)).toBe(false);
    expect(storage.data.has(SAVE_STORAGE_KEY)).toBe(false);
    expect(storage.data.has(`${SAVE_STORAGE_KEY}:corrupt-backup`)).toBe(false);
    // Não remove a chave do ativo: ela segue apontando p/ o slot vazio
    // (remover cairia no padrão 1 e travaria o "Jogar" do slot 1 ocupado).
    expect(storage.data.get(ACTIVE_SLOT_KEY)).toBe('2');
    expect(storage.data.get(saveSlotKey(1))).toBe(slotRaw('Um'));
    expect(storage.data.get(saveSlotKey(3))).toBe(slotRaw('Três'));
    expect(storage.data.get(`${saveSlotKey(1)}:corrupt-backup`)).toBe('lixo1');
  });

  it('sem chave de ativo gravada, slot 1 é o ativo de fato e a principal limpa', () => {
    const storage = threeSlots(1);
    storage.data.delete(ACTIVE_SLOT_KEY);
    const result = deleteSlot(storage, 1);
    expect(result).toEqual({ ok: true, wasActive: true });
    expect(storage.data.has(SAVE_STORAGE_KEY)).toBe(false);
    expect(storage.data.get(ACTIVE_SLOT_KEY)).toBe('1');
    expect(storage.data.has(saveSlotKey(2))).toBe(true);
  });

  it('gravação pendente do persist não ressuscita a carreira ativa apagada', () => {
    vi.useFakeTimers();
    try {
      const storage = threeSlots(1);
      const persist = createCompressedPersistStorage(() => storage);
      // Clique recente agendou gravação coalescida (800ms) da carreira ativa.
      persist.setItem(SAVE_STORAGE_KEY, { state: { playerProfile: { name: 'Um' } }, version: SAVE_VERSION });
      expect(deleteSlot(storage, 1).ok).toBe(true);
      flushPersistStorage(); // flush de pagehide/beforeunload
      vi.advanceTimersByTime(5000); // timer + idle callback
      expect(storage.data.has(SAVE_STORAGE_KEY)).toBe(false);
      expect(storage.data.has(saveSlotKey(1))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('apagar slot inativo NÃO cancela a gravação pendente da carreira ativa', () => {
    vi.useFakeTimers();
    try {
      const storage = threeSlots(1);
      const persist = createCompressedPersistStorage(() => storage);
      persist.setItem(SAVE_STORAGE_KEY, { state: { playerProfile: { name: 'Um', clubId: 'bah' } }, version: SAVE_VERSION });
      expect(deleteSlot(storage, 2).ok).toBe(true);
      flushPersistStorage();
      const written = persist.getItem(SAVE_STORAGE_KEY) as { state: { playerProfile: { name: string } } } | null;
      expect(written?.state.playerProfile.name).toBe('Um'); // progresso recente gravado
      expect(storage.data.has(saveSlotKey(2))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
