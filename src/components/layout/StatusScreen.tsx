// Tela de estado compartilhada (erro, 404, carregando) na identidade do
// jogo: verde escuro, esmeralda e dourado. Sem hooks: serve tanto para
// Server Components (loading/not-found) quanto para os error boundaries.

import React from 'react';
import { AlertTriangle, Goal, LoaderCircle, SearchX } from 'lucide-react';

export type StatusVariant = 'error' | 'not-found' | 'loading';

const VARIANT_ICON: Record<StatusVariant, React.ReactNode> = {
  error: <AlertTriangle className="w-8 h-8 text-amber-400" aria-hidden="true" />,
  'not-found': <SearchX className="w-8 h-8 text-emerald-400" aria-hidden="true" />,
  loading: (
    <LoaderCircle
      className="w-8 h-8 text-emerald-400 animate-spin motion-reduce:animate-none"
      aria-hidden="true"
    />
  ),
};

interface StatusScreenProps {
  variant: StatusVariant;
  /** Rótulo curto acima do título, ex.: "Erro inesperado" ou "404". */
  eyebrow: string;
  title: string;
  message: string;
  /** Ações (botões/links) renderizadas abaixo da mensagem. */
  children?: React.ReactNode;
}

export function StatusScreen({ variant, eyebrow, title, message, children }: StatusScreenProps) {
  return (
    <main className="relative z-10 flex min-h-[70dvh] items-center justify-center px-4 py-16">
      <section
        role={variant === 'error' ? 'alert' : 'status'}
        aria-live={variant === 'loading' ? 'polite' : undefined}
        className="w-full max-w-md rounded-3xl bg-card border border-border shadow-2xl shadow-emerald-950/40 p-8 text-center space-y-4"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/30">
          {VARIANT_ICON[variant]}
        </div>
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-400">
          {eyebrow}
        </p>
        {/* Loading e fallback (Suspense) e convive no HTML inicial com o h1 da
            pagina: titulo como <p> evita 2 h1. Erro/404 sao a pagina: h1. */}
        {variant === 'loading' ? (
          <p className="font-display text-3xl font-black text-foreground">{title}</p>
        ) : (
          <h1 className="font-display text-3xl font-black text-foreground">{title}</h1>
        )}
        <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>

        {variant === 'loading' && (
          <div className="space-y-2 pt-2" aria-hidden="true">
            <div className="h-3 rounded-full bg-secondary animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-4/5 mx-auto rounded-full bg-secondary animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-3/5 mx-auto rounded-full bg-secondary animate-pulse motion-reduce:animate-none" />
          </div>
        )}

        {children && <div className="flex flex-wrap justify-center gap-3 pt-2">{children}</div>}

        <p className="flex items-center justify-center gap-1.5 pt-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          <Goal className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
          Bola na Rede: Carreira
        </p>
      </section>
    </main>
  );
}

export const statusPrimaryButtonClass =
  'inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider cursor-pointer';

export const statusSecondaryButtonClass =
  'inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-secondary hover:bg-accent text-foreground border border-border font-black text-xs uppercase tracking-wider cursor-pointer';
