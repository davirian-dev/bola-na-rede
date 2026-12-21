// Detecção heurística de aba anônima/privada (auditoria 21/12/2026).
// Não existe API oficial: usamos a cota de storage — no Chrome anônimo a
// cota cai pra ~120 MB ou menos, enquanto a aba normal tem GBs. É aviso,
// não trava: falso positivo só mostra um banner dispensável.

export const INCOGNITO_QUOTA_THRESHOLD_BYTES = 150 * 1024 * 1024;

export function looksIncognitoQuota(quota: number | undefined | null): boolean {
  return typeof quota === 'number' && quota > 0 && quota <= INCOGNITO_QUOTA_THRESHOLD_BYTES;
}

export async function detectIncognito(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return false;
    const { quota } = await navigator.storage.estimate();
    return looksIncognitoQuota(quota);
  } catch {
    return false;
  }
}
