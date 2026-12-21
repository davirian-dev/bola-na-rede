'use client';

// Botão "?" discreto de "como jogar" por tela (auditoria 21/12/2026).
// Na primeira visita pulsa uma vez; depois fica quieto. Conteúdo curto,
// fecha no toque fora / Esc / no próprio botão.
import React, { useEffect, useRef, useState } from 'react';

export function HelpTip({ id, title, lines }: { id: string; title: string; lines: string[] }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setSeen(window.localStorage.getItem(`bnr_help_seen_${id}`) === '1');
      } catch { /* sem storage: sem pulso */ }
    }, 0);
    return () => clearTimeout(timer);
  }, [id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const toggle = () => {
    setOpen((v) => !v);
    if (!seen) {
      setSeen(true);
      try { window.localStorage.setItem(`bnr_help_seen_${id}`, '1'); } catch { /* segue */ }
    }
  };

  return (
    <div ref={ref} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`Como jogar: ${title}`}
        className={`w-11 h-11 shrink-0 rounded-full border border-border bg-secondary/60 text-muted-foreground hover:text-foreground font-black text-sm cursor-pointer ${!seen ? 'animate-pulse ring-2 ring-emerald-500/60 text-emerald-400' : ''}`}
      >
        ?
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={title}
          className="absolute right-0 top-12 z-50 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-emerald-500/40 bg-card p-4 shadow-2xl space-y-2"
        >
          <p className="font-display text-sm font-black text-foreground">{title}</p>
          <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed list-none">
            {lines.map((line, i) => (
              <li key={i} className="flex gap-2"><span className="text-emerald-400 font-black shrink-0">{i + 1}.</span><span>{line}</span></li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full min-h-11 rounded-xl bg-emerald-500 text-zinc-950 font-black text-xs cursor-pointer"
          >
            Entendi, bora jogar
          </button>
        </div>
      )}
    </div>
  );
}
