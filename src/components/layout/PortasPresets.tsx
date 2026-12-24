'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { Play, Dumbbell, MessagesSquare, Search } from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import { PORTAS, PRESETS, buscarItens, itensDaPorta, itensDoPreset, resolveNavPreset, type Porta } from '@/engine/presetsNavegacao';

const PORTA_ICON = { jogar: Play, treinar: Dumbbell, resenha: MessagesSquare } as const;

/** 3 portas + presets por objetivo. Nada some: busca e menu completo no fim. */
export function PortasPresets({ embutido = false }: { embutido?: boolean } = {}) {
  const navPreset = useGameStore((s) => resolveNavPreset(s.navPreset));
  const setNavPreset = useGameStore((s) => s.setNavPreset);
  const [porta, setPorta] = useState<Porta | null>(null);
  const [busca, setBusca] = useState('');
  const itens = busca.trim() ? buscarItens(busca) : porta ? itensDaPorta(porta) : itensDoPreset(navPreset);
  return (
    <section aria-label="Portas e presets" className={embutido ? "space-y-2" : "bnr-card p-3.5 space-y-3"}>
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Três portas">
        {PORTAS.map((p) => {
          const Icon = PORTA_ICON[p.id];
          const ativo = porta === p.id;
          return (
            <button key={p.id} type="button" aria-pressed={ativo}
              onClick={() => { setPorta(ativo ? null : p.id); setBusca(''); }}
              className={`${embutido ? 'min-h-11' : 'min-h-14'} rounded-2xl px-2 py-2 text-left cursor-pointer transition-transform active:scale-95 ${ativo ? 'bg-emerald-500 text-zinc-950' : 'bg-secondary text-foreground'}`}>
              <span className="flex items-center gap-1.5 font-black text-sm"><Icon className="w-4 h-4" />{p.label}</span>
              <span className={`block text-[10px] font-semibold leading-tight mt-0.5 ${ativo ? 'text-zinc-800' : 'text-muted-foreground'}`}>{p.hint}</span>
            </button>
          );
        })}
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-0.5 px-0.5" role="group" aria-label="Preset por objetivo">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" aria-pressed={navPreset === p.id && !porta}
            onClick={() => { setNavPreset(p.id); setPorta(null); setBusca(''); }}
            className={`min-h-11 shrink-0 px-3 rounded-full text-xs font-bold cursor-pointer ${navPreset === p.id && !porta ? 'bg-emerald-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground'}`}>
            {p.label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 rounded-xl bg-secondary px-3 min-h-11 focus-within:ring-2 focus-within:ring-emerald-500">
        <Search className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden />
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modo… (altinha, lendas, técnico)"
          aria-label="Buscar modo" className="w-full bg-transparent outline-none text-sm font-semibold placeholder:text-muted-foreground" />
      </label>
      <div className={`grid grid-cols-2 gap-1.5 ${embutido ? 'max-h-[20dvh] overflow-y-auto overscroll-contain pr-0.5' : ''}`}>
        {itens.map((i) => (
          <Link key={i.id} href={i.href}
            className="min-h-11 flex items-center px-3 rounded-xl bg-secondary/70 text-[13px] font-bold text-foreground active:bg-emerald-500/20">
            {i.label}
          </Link>
        ))}
        {itens.length === 0 && <p className="col-span-2 text-xs font-semibold text-muted-foreground">Nada com esse nome — tenta “altinha”, “lendas” ou “amigos”.</p>}
      </div>
      {!embutido && (<p className="text-[11px] text-muted-foreground font-semibold">
        {busca.trim() ? 'Busca no menu completo — nenhuma função some.' : porta ? `Porta ${PORTAS.find((p) => p.id === porta)?.label}: tudo dela, sem poluir a tela.` : PRESETS.find((p) => p.id === navPreset)?.hint}
      </p>)}
    </section>
  );
}
