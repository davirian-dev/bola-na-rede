// Trava de conflito local × nuvem (checklist de fumaça 22/12/2026).
//
// Antes, syncWithSupabase fazia upsert cego: abrir o jogo num aparelho
// com save local velho e fazer qualquer ação sobrescrevia a carreira
// mais nova que estava na nuvem (ex.: jogou no PC, abriu no celular).
//
// Regra:
// - Sem linha na nuvem: sobe.
// - Com "base" (updated_at da nuvem na última sincronização DESTE
//   aparelho): se a nuvem mudou desde a base, outro aparelho jogou —
//   conflito, não sobrescreve. Se é a mesma, sobe.
// - Sem base (primeira sincronização deste aparelho, ou de antes da
//   trava): compara o último save local com a nuvem; nuvem mais nova
//   que o save local = conflito, não sobrescreve.
//
// O save local nunca é apagado nem alterado pelo conflito: quem decide
// é o jogador (a mensagem de erro explica). Relógio de aparelho muito
// errado pode gerar falso conflito no caminho sem base — preferimos
// travar a perder carreira.

export type CloudSyncDecision = 'upload' | 'conflict';

export interface CloudSyncInput {
  /** updated_at da linha na nuvem, ou null se ainda não existe. */
  cloudUpdatedAt: string | null;
  /** updated_at da nuvem que este aparelho viu na última sincronização. */
  baseUpdatedAt: string | null;
  /** lastSavedAt do estado local. */
  localLastSavedAt: string | null;
}

function parseMs(value: string | null): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function decideCloudSync(input: CloudSyncInput): CloudSyncDecision {
  const cloudMs = parseMs(input.cloudUpdatedAt);
  if (cloudMs === null) return 'upload';

  const baseMs = parseMs(input.baseUpdatedAt);
  if (baseMs !== null) {
    return cloudMs > baseMs ? 'conflict' : 'upload';
  }

  const localMs = parseMs(input.localLastSavedAt);
  if (localMs === null) return 'conflict';
  return cloudMs > localMs ? 'conflict' : 'upload';
}

export function cloudBaseKey(userId: string, slot: number): string {
  return `bnr-cloud-base-${userId}-${slot}`;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readCloudBase(storage: StorageLike, userId: string, slot: number): string | null {
  try {
    return storage.getItem(cloudBaseKey(userId, slot));
  } catch {
    return null;
  }
}

export function writeCloudBase(storage: StorageLike, userId: string, slot: number, updatedAt: string): void {
  try {
    storage.setItem(cloudBaseKey(userId, slot), updatedAt);
  } catch {
    // Sem storage gravável a trava cai no caminho sem base (comparação
    // de horários) — nunca quebra a sincronização.
  }
}
