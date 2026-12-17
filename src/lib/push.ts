// Infraestrutura de notificações push (PWA) — lado do cliente.
//
// Honestidade por desenho:
// - Sem chave pública VAPID válida em NEXT_PUBLIC_VAPID_PUBLIC_KEY, nada é
//   pedido ao usuário: a UI mostra "indisponível" e não chama
//   Notification.requestPermission().
// - Mesmo com a chave, a assinatura só é criada se o servidor responder que
//   consegue guardá-la (GET /api/push/subscribe). Hoje o servidor responde
//   "não configurado" (ver src/app/api/push/subscribe/route.ts e
//   docs/push-notifications.md), então nenhum opt-in é concluído pela metade.
// - Nenhuma chave é inventada aqui: a pública vem só da env, a privada nunca
//   entra no cliente.

export type VapidKeyStatus = 'missing' | 'placeholder' | 'invalid' | 'ok';

export interface VapidKeyCheck {
  status: VapidKeyStatus;
  /** Chave normalizada, presente apenas quando status === 'ok'. */
  key?: string;
}

const PLACEHOLDER_PATTERN = /your|placeholder|example|change[-_ ]?me|x{3,}/i;

/** Decodifica base64url (formato da chave pública VAPID) para bytes. */
export function urlBase64ToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

/**
 * Valida a chave pública VAPID vinda da env.
 * Uma chave válida é um ponto EC P-256 não comprimido: 65 bytes, primeiro
 * byte 0x04, codificado em base64url (87 caracteres, sem padding).
 */
export function checkVapidPublicKey(raw: string | undefined | null): VapidKeyCheck {
  const key = raw?.trim();
  if (!key) return { status: 'missing' };
  if (PLACEHOLDER_PATTERN.test(key)) return { status: 'placeholder' };
  try {
    const bytes = urlBase64ToUint8Array(key);
    if (bytes.length !== 65 || bytes[0] !== 0x04) return { status: 'invalid' };
  } catch {
    return { status: 'invalid' };
  }
  return { status: 'ok', key };
}

/** Chave pública configurada no build (pode estar ausente — é o estado atual). */
export const vapidPublicKeyCheck: VapidKeyCheck = checkVapidPublicKey(
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
);

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export interface PushServerStatus {
  available: boolean;
  reason?: string;
}

/** Pergunta ao servidor se ele já consegue guardar assinaturas push. */
export async function fetchPushServerStatus(): Promise<PushServerStatus> {
  try {
    const res = await fetch('/api/push/subscribe', { method: 'GET' });
    const data = (await res.json().catch(() => null)) as PushServerStatus | null;
    if (data && typeof data.available === 'boolean') return data;
    return { available: false, reason: 'resposta_invalida' };
  } catch {
    return { available: false, reason: 'sem_conexao' };
  }
}

export type SubscribeResult =
  | { ok: true; subscription: PushSubscription }
  | { ok: false; reason: 'unsupported' | 'no_key' | 'denied' | 'server_unavailable' | 'error' };

/**
 * Fluxo completo de opt-in. Só deve ser chamado a partir de um clique do
 * usuário (nunca automático). Se o servidor não aceitar guardar a
 * assinatura, ela é desfeita no aparelho para não ficar "assinado" sem
 * ninguém do outro lado.
 */
export async function subscribeToPush(): Promise<SubscribeResult> {
  if (!isPushSupported()) return { ok: false, reason: 'unsupported' };
  if (vapidPublicKeyCheck.status !== 'ok' || !vapidPublicKeyCheck.key) {
    return { ok: false, reason: 'no_key' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: 'denied' };

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKeyCheck.key) as BufferSource,
    });

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
    });
    if (!res.ok) {
      await subscription.unsubscribe().catch(() => false);
      return { ok: false, reason: 'server_unavailable' };
    }
    return { ok: true, subscription };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return true;
  try {
    await fetch('/api/push/subscribe', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => null);
    return await subscription.unsubscribe();
  } catch {
    return false;
  }
}
