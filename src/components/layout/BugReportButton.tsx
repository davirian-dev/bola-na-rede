'use client';

// Botão discreto de reportar bug: só na tela de Suporte (pedido do Davi),
// nunca flutuando nas telas do jogo.
// Abre formulário curto e manda por e-mail pro Davi, com tela/aparelho
// já preenchidos p/ reproduzir o erro.
import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Bug, Copy, Mail, X } from 'lucide-react';
import {
  BUG_REPORT_KINDS,
  BugReportKind,
  buildBugReportMessage,
  bugReportContactUrl,
  validateBugReport,
} from '@/lib/bugReport';

export function BugReportButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<BugReportKind>('bug');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    textareaRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const buildInput = async () => {
    // Brave usa o mesmo user agent do Chrome; só navigator.brave.isBrave()
    // (ou a marca no userAgentData) diferencia.
    let isBrave = false;
    if (typeof navigator !== 'undefined') {
      const nav = navigator as Navigator & {
        brave?: { isBrave?: () => Promise<boolean> };
        userAgentData?: { brands?: { brand: string }[] };
      };
      isBrave = nav.userAgentData?.brands?.some((b) => /brave/i.test(b.brand)) ?? false;
      if (!isBrave && nav.brave?.isBrave) {
        try { isBrave = await nav.brave.isBrave(); } catch { isBrave = false; }
      }
    }
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return {
      kind,
      description,
      steps,
      route: pathname || '/',
      viewport: typeof window !== 'undefined'
        ? `${window.innerWidth}×${window.innerHeight}`
        : undefined,
      screen: typeof window !== 'undefined'
        ? `${Math.round(window.screen.width * dpr)}×${Math.round(window.screen.height * dpr)}`
        : undefined,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      isBrave,
    };
  };

  const send = async () => {
    const input = await buildInput();
    const problem = validateBugReport(input);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const url = bugReportContactUrl(buildBugReportMessage(input));
    window.open(url, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  const copy = async () => {
    const input = await buildInput();
    const problem = validateBugReport(input);
    if (problem) {
      setError(problem);
      return;
    }
    try {
      await navigator.clipboard.writeText(buildBugReportMessage(input));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Não consegui copiar neste aparelho — usa o botão de enviar.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Reportar bug"
        className="fixed right-3 bottom-[5.25rem] md:right-5 md:bottom-5 z-40 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card/85 backdrop-blur px-3.5 py-2 text-[11px] font-bold text-muted-foreground shadow-lg transition hover:text-foreground hover:border-emerald-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <Bug className="w-3.5 h-3.5" aria-hidden="true" />
        Bug?
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Reportar bug"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-border bg-card p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-foreground">Achou um bug? Conta aí 🐞</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Vai pelo teu e-mail pro Davi, já com a tela e o aparelho preenchidos.
                  Nada é enviado sem tu apertares enviar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Tipo do reporte">
              {BUG_REPORT_KINDS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={kind === option.id}
                  onClick={() => setKind(option.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition ${
                    kind === option.id
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-secondary text-muted-foreground border border-border hover:text-foreground'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-foreground">O que aconteceu?</span>
              <textarea
                ref={textareaRef}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={1200}
                placeholder="Ex.: apertei Jogar e a tela ficou preta"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-emerald-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-foreground">Em qual tela / como reproduzir (opcional)</span>
              <input
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                maxLength={400}
                placeholder="Ex.: Dashboard → Jogar → lance de falta"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-emerald-500"
              />
            </label>

            {error && (
              <p className="text-xs font-semibold text-rose-400" role="alert">{error}</p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={send}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-black text-zinc-950 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                Enviar reporte
              </button>
              <button
                type="button"
                onClick={copy}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-3 text-sm font-bold text-foreground transition hover:border-emerald-500/50"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
                {copied ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tamanho do aparelho vai junto pra gente reproduzir.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
