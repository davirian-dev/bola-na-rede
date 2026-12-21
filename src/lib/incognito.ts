// Detecção heurística de aba anônima/privada (auditoria 21/12/2026).
// Não existe API oficial. Sinais combinados:
// 1) Cota de storage pequena (Chrome anônimo antigo: ~120 MB).
// 2) FileSystem temporário (webkitRequestFileSystem): no Chrome anônimo
//    atual a cota já é grande (10,7 GB no S23+), mas o FileSystem segue
//    indisponível/negado no anônimo e funciona na aba normal.
// É aviso, não trava: falso positivo só mostra um banner dispensável,
// por isso o probe só conta quando a API existe e responde erro.

export const INCOGNITO_QUOTA_THRESHOLD_BYTES = 150 * 1024 * 1024;

export function looksIncognitoQuota(quota: number | undefined | null): boolean {
  return typeof quota === 'number' && quota > 0 && quota <= INCOGNITO_QUOTA_THRESHOLD_BYTES;
}

export interface IncognitoSignals {
  quota?: number | null;
  /** true = FileSystem temporário abriu; false = API existe mas negou; undefined = sem API/sem prova. */
  fileSystemAvailable?: boolean;
}

export function looksIncognito(signals: IncognitoSignals): boolean {
  if (looksIncognitoQuota(signals.quota)) return true;
  return signals.fileSystemAvailable === false;
}

type RequestFileSystemFn = (
  type: number,
  size: number,
  onSuccess: () => void,
  onError: () => void,
) => void;

function probeFileSystem(): Promise<boolean | undefined> {
  if (typeof window === 'undefined') return Promise.resolve(undefined);
  const w = window as unknown as {
    webkitRequestFileSystem?: RequestFileSystemFn;
    TEMPORARY?: number;
  };
  const requestFileSystem = w.webkitRequestFileSystem;
  if (typeof requestFileSystem !== 'function') return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let settled = false;
    const done = (value: boolean | undefined) => {
      if (!settled) { settled = true; resolve(value); }
    };
    // Sem resposta não é prova de nada: não mostra banner.
    setTimeout(() => done(undefined), 800);
    try {
      requestFileSystem.call(window, w.TEMPORARY ?? 0, 1024, () => done(true), () => done(false));
    } catch {
      done(false);
    }
  });
}

export async function detectIncognito(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined') return false;
    const quota = navigator.storage?.estimate
      ? (await navigator.storage.estimate()).quota
      : undefined;
    if (looksIncognitoQuota(quota)) return true;
    const fileSystemAvailable = await probeFileSystem();
    return looksIncognito({ quota, fileSystemAvailable });
  } catch {
    return false;
  }
}
