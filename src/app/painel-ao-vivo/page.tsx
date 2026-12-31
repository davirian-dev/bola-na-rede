'use client';
// Painel privado tempo real: jogadores agora (presença anônima) + GA4 dos sites.
// Acesso restrito a sessão autenticada no Supabase (opcionalmente filtrada por NEXT_PUBLIC_ADMIN_USER_IDS).
import { useEffect, useState } from 'react';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client';
import { PRESENCE_CHANNEL } from '@/components/layout/PresenceHeartbeat';

const SITES = [
  ['Bola na Rede', 'bolanarede.davirian.live'],
  ['Portal FutGamer', 'davirian.live'],
  ['Loja / FutStore', 'loja.davirian.live'],
  ['Rian Bot', 'bot.davirian.live'],
  ['Tech', 'tech.davirian.live'],
  ['Família em Foco', 'familia.davirian.live'],
  ['Acervo VIP', 'vip.davirian.live'],
] as const;

export default function PainelAoVivo() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [total, setTotal] = useState(0);
  const [porPagina, setPorPagina] = useState<Record<string, number>>({});
  const [pico, setPico] = useState(0);
  const [erroConexao, setErroConexao] = useState('');
  // Erro de configuração é derivado (sem setState síncrono no efeito).
  const erro = ok && !isSupabaseConfigured()
    ? 'Supabase não configurado neste ambiente.'
    : erroConexao;

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isSupabaseConfigured()) {
        if (active) setOk(false);
        return;
      }
      const supabase = await getSupabase();
      if (!supabase) {
        if (active) setOk(false);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (active) setOk(false);
        return;
      }
      const allowlist = (process.env.NEXT_PUBLIC_ADMIN_USER_IDS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const allowed = allowlist.length === 0 || allowlist.includes(user.id);
      if (active) setOk(allowed);
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ok || !isSupabaseConfigured()) return;
    let cleanup: (() => void) | undefined;
    (async () => {
      const supabase = await getSupabase();
      if (!supabase) { setErroConexao('Não deu pra conectar na presença.'); return; }
      const channel = supabase.channel(PRESENCE_CHANNEL);
      channel
        .on('presence', { event: 'sync' }, () => {
          const state = channel.presenceState<{ pagina?: string }>();
          const entries = Object.values(state).flat();
          setTotal(entries.length);
          setPico((p) => Math.max(p, entries.length));
          const grupos: Record<string, number> = {};
          for (const e of entries) grupos[e.pagina ?? 'Navegando'] = (grupos[e.pagina ?? 'Navegando'] ?? 0) + 1;
          setPorPagina(grupos);
        })
        .subscribe();
      cleanup = () => { void supabase.removeChannel(channel); };
    })();
    return () => cleanup?.();
  }, [ok]);

  if (ok === null) return <main style={{ padding: 24 }}>Carregando…</main>;
  if (!ok) return <main style={{ padding: 24 }}><h1>Painel privado</h1><p>Entre com sua conta autorizada para acessar o painel ao vivo.</p></main>;

  return (
    <main style={{ padding: 24, maxWidth: 640, margin: '0 auto', fontFamily: 'system-ui' }}>
      <h1>⚽ Bola na Rede — ao vivo</h1>
      <p style={{ fontSize: 64, margin: '8px 0' }}>{total}</p>
      <p>jogando agora · pico nesta sessão do painel: {pico}</p>
      {erro && <p>{erro}</p>}
      <ul>
        {Object.entries(porPagina).sort((a, b) => b[1] - a[1]).map(([g, n]) => (
          <li key={g}>{g}: {n}</li>
        ))}
      </ul>
      <h2>Sites do ecossistema (Google Analytics tempo real)</h2>
      <p>Uma propriedade só pros subdomínios: no relatório Tempo real, filtra por nome do host.</p>
      <p><a href="https://analytics.google.com/analytics/web/#/realtime" target="_blank" rel="noreferrer">Abrir GA4 — Tempo real</a></p>
      <ul>
        {SITES.map(([nome, host]) => (
          <li key={host}>{nome} — {host}</li>
        ))}
      </ul>
      <p style={{ opacity: 0.7 }}>Contagem anônima: nenhum nome, e-mail ou dado pessoal é coletado.</p>
    </main>
  );
}
