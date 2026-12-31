'use client';
import { useModalDismiss } from '@/hooks/useModalDismiss';
import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Play, Dumbbell, MessagesSquare, MoreHorizontal, LayoutDashboard, Search } from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import { PORTAS, PRESETS, buscarItens, itensDaPorta, itensDoPreset, resolveNavPreset, type Porta } from '@/engine/presetsNavegacao';

const PORTA_ICON = { jogar: Play, treinar: Dumbbell, resenha: MessagesSquare } as const;

/** Barra do celular: 1 decisão (Continuar) + 3 portas + Mais (busca/menu completo). */
export function MobileBottomNav() {
  const pathname = usePathname();
  const [sheet, setSheet] = useState<Porta | 'mais' | null>(null);
  const [busca, setBusca] = useState('');
  useModalDismiss(Boolean(sheet), () => setSheet(null));
  const navPreset = useGameStore((s) => resolveNavPreset(s.navPreset));
  const setNavPreset = useGameStore((s) => s.setNavPreset);
  const itens = sheet === 'mais' ? (busca.trim() ? buscarItens(busca) : itensDoPreset(navPreset)) : sheet ? itensDaPorta(sheet) : [];
  const btn = (ativo: boolean) =>
    `flex flex-1 flex-col items-center justify-center min-h-12 py-1 px-1 rounded-2xl text-[11px] font-semibold cursor-pointer ${ativo ? 'bg-emerald-500/15 text-emerald-500 font-black' : 'text-muted-foreground active:bg-secondary'}`;
  return (
    <>
      {sheet && (
        <div className="md:hidden fixed bottom-[5rem] left-3 right-3 z-40 max-h-[62dvh] overflow-y-auto rounded-3xl border border-border bg-card/95 backdrop-blur-xl p-3 shadow-2xl space-y-2">
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
            {sheet === 'mais' ? (busca.trim() ? 'Busca no menu completo' : PRESETS.find((p) => p.id === navPreset)?.label) : PORTAS.find((p) => p.id === sheet)?.label}
          </p>
          {sheet === 'mais' && (
            <>
              <label className="flex items-center gap-2 rounded-xl bg-secondary px-3 min-h-11 focus-within:ring-2 focus-within:ring-emerald-500">
                <Search className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden />
                <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modo…" aria-label="Buscar modo"
                  className="w-full bg-transparent outline-none text-sm font-semibold placeholder:text-muted-foreground" />
              </label>
              <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Preset por objetivo">
                {PRESETS.map((p) => (
                  <button key={p.id} type="button" aria-pressed={navPreset === p.id} onClick={() => setNavPreset(p.id)}
                    className={`min-h-11 shrink-0 px-3 rounded-full text-xs font-bold cursor-pointer ${navPreset === p.id ? 'bg-emerald-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground'}`}>
                    {p.label}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="grid grid-cols-3 gap-1">
            {itens.map((i) => (
              <Link key={i.id} href={i.href} onClick={() => setSheet(null)}
                className="flex items-center justify-center text-center min-h-[52px] px-1 rounded-2xl text-[11px] font-bold text-muted-foreground active:bg-secondary">
                {i.label}
              </Link>
            ))}
            {itens.length === 0 && <p className="col-span-3 text-xs font-semibold text-muted-foreground">Nada com esse nome.</p>}
          </div>
        </div>
      )}
      <nav aria-label="Navegação principal" className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/92 backdrop-blur-xl border-t border-border px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-stretch justify-around shadow-[0_-10px_36px_rgba(0,0,0,.22)]">
        <Link href="/dashboard" aria-current={pathname === '/dashboard' ? 'page' : undefined} onClick={() => setSheet(null)} className={btn(pathname === '/dashboard' && !sheet)}>
          <LayoutDashboard className="w-5 h-5 mb-0.5" /><span>Continuar</span>
        </Link>
        {PORTAS.map((p) => {
          const Icon = PORTA_ICON[p.id];
          return (
            <button key={p.id} type="button" aria-expanded={sheet === p.id} onClick={() => setSheet(sheet === p.id ? null : p.id)} className={btn(sheet === p.id)}>
              <Icon className="w-5 h-5 mb-0.5" /><span>{p.label}</span>
            </button>
          );
        })}
        <button type="button" aria-expanded={sheet === 'mais'} aria-label="Mais opções, busca e menu completo"
          onClick={() => setSheet(sheet === 'mais' ? null : 'mais')} className={btn(sheet === 'mais')}>
          <MoreHorizontal className="w-5 h-5 mb-0.5" /><span>Mais</span>
        </button>
      </nav>
    </>
  );
}
