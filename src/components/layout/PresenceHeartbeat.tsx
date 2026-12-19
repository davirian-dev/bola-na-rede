'use client';
// Presença anônima: conta quantos estão jogando agora, sem dado pessoal.
// Carrega o Supabase só depois de 8s ocioso (não pesa abertura nem Básico);
// o canal Realtime mantém heartbeat próprio (~20-30s) e some ao fechar a aba.
import { useEffect } from 'react';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client';

export const PRESENCE_CHANNEL = 'bola-presenca-v1';

function pageGroup(path: string): string {
  if (path.startsWith('/dashboard')) return 'Dashboard';
  if (path.startsWith('/jogar') || path.startsWith('/arena') || path.startsWith('/altinha') || path.startsWith('/desafios') || path.startsWith('/lendas')) return 'Jogando';
  if (path.startsWith('/new-career') || path.startsWith('/editor')) return 'Criando personagem';
  if (path.startsWith('/painel-ao-vivo')) return 'Painel';
  return 'Navegando';
}

export function PresenceHeartbeat() {
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cleanup: (() => void) | undefined;
    const start = async () => {
      try {
        const supabase = await getSupabase();
        if (!supabase) return;
        let key = sessionStorage.getItem('bnr_presenca');
        if (!key) {
          key = Math.random().toString(36).slice(2) + Date.now().toString(36);
          sessionStorage.setItem('bnr_presenca', key);
        }
        const channel = supabase.channel(PRESENCE_CHANNEL, { config: { presence: { key } } });
        channel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.track({ pagina: pageGroup(location.pathname), desde: Date.now() });
          }
        });
        cleanup = () => { void supabase.removeChannel(channel); };
      } catch { /* presença é opcional: nunca quebra o jogo */ }
    };
    const idle = window.setTimeout(start, 8000);
    return () => { window.clearTimeout(idle); cleanup?.(); };
  }, []);
  return null;
}
