'use client';

import React, { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing } from 'lucide-react';
import {
  fetchPushServerStatus,
  getCurrentPushSubscription,
  isPushSupported,
  subscribeToPush,
  unsubscribeFromPush,
  vapidPublicKeyCheck,
} from '@/lib/push';

type OptInState =
  | 'checking'
  | 'unsupported'
  | 'unavailable'
  | 'denied'
  | 'ready'
  | 'subscribed'
  | 'busy'
  | 'busy-off'
  | 'error';

/**
 * Opt-in de notificações push, sem spam e sem fingimento:
 * - Nunca pede permissão sozinho: só no clique, e só se houver chave VAPID
 *   pública válida E o servidor confirmar que guarda assinaturas.
 * - Sem chave/servidor (estado atual), mostra "indisponível" e o botão fica
 *   desabilitado — nenhum prompt do navegador é disparado.
 */
export function NotificationOptIn() {
  const [state, setState] = useState<OptInState>('checking');
  const [detail, setDetail] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isPushSupported()) {
        if (!cancelled) setState('unsupported');
        return;
      }
      if (Notification.permission === 'denied') {
        if (!cancelled) setState('denied');
        return;
      }
      const existing = await getCurrentPushSubscription();
      if (cancelled) return;
      if (existing) {
        setState('subscribed');
        return;
      }
      if (vapidPublicKeyCheck.status !== 'ok') {
        setDetail('O servidor de envio ainda não foi configurado (chave VAPID pendente).');
        setState('unavailable');
        return;
      }
      const server = await fetchPushServerStatus();
      if (cancelled) return;
      if (!server.available) {
        setDetail('O servidor ainda não guarda assinaturas de notificação.');
        setState('unavailable');
        return;
      }
      setState('ready');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubscribe = async () => {
    setState('busy');
    const result = await subscribeToPush();
    if (result.ok) {
      setState('subscribed');
      return;
    }
    if (result.reason === 'denied') {
      setState('denied');
    } else if (result.reason === 'unsupported') {
      setState('unsupported');
    } else if (result.reason === 'no_key' || result.reason === 'server_unavailable') {
      setDetail('O servidor de envio ainda não foi configurado.');
      setState('unavailable');
    } else {
      setState('error');
    }
  };

  const handleUnsubscribe = async () => {
    setState('busy-off');
    const done = await unsubscribeFromPush();
    setState(done ? 'ready' : 'error');
  };

  const unavailable = state === 'unsupported' || state === 'unavailable' || state === 'denied';

  return (
    <div className="p-4 rounded-2xl bg-secondary/50 border border-border/80 space-y-2.5">
      <div className="flex items-center gap-2">
        {state === 'subscribed' || state === 'busy-off' ? (
          <BellRing className="w-4 h-4 text-emerald-400" />
        ) : unavailable ? (
          <BellOff className="w-4 h-4 text-zinc-500" />
        ) : (
          <Bell className="w-4 h-4 text-emerald-400" />
        )}
        <span className="text-xs font-black uppercase tracking-wider text-foreground">
          Notificações do jogo
        </span>
        {unavailable && (
          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
            Indisponível por enquanto
          </span>
        )}
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        {state === 'checking' && 'Verificando disponibilidade…'}
        {state === 'unsupported' &&
          'Este navegador não suporta notificações push. No iPhone, elas só funcionam com o app instalado na tela de início.'}
        {state === 'unavailable' &&
          `Ainda não dá para ativar: ${detail} Nenhuma permissão será pedida até estar tudo ligado.`}
        {state === 'denied' &&
          'As notificações estão bloqueadas nas permissões do navegador. Para liberar, ajuste nas configurações do site.'}
        {(state === 'ready' || state === 'busy' || state === 'busy-off') &&
          'Avisos do jogo (rodada, desafios e novidades) direto no aparelho. Sem spam: você desliga quando quiser, aqui mesmo.'}
        {state === 'subscribed' &&
          'Notificações ativadas neste aparelho. Você pode desligar quando quiser.'}
        {state === 'error' && 'Algo falhou ao mexer nas notificações. Tente de novo em instantes.'}
      </p>

      {state === 'subscribed' || state === 'busy-off' ? (
        <button
          type="button"
          onClick={handleUnsubscribe}
          className="w-full py-2.5 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs cursor-pointer transition-colors"
        >
          {state === 'busy-off' ? 'Desligando…' : 'Desligar notificações'}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleSubscribe}
          disabled={state !== 'ready'}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
        >
          <Bell className="w-4 h-4" />
          {state === 'busy' ? 'Ativando…' : 'Ativar notificações'}
        </button>
      )}
    </div>
  );
}
