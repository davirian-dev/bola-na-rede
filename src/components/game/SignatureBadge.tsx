'use client';

/** Selo animado da assinatura do craque quando ele decide o lance. */
export function SignatureBadge({ label, clutch }: { label: string; clutch?: boolean }) {
  return (
    <span
      className={`signature-badge inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
        clutch
          ? 'border-amber-400/70 bg-amber-400/20 text-amber-200'
          : 'border-yellow-500/40 bg-yellow-500/10 text-yellow-200/90'
      }`}
      title={clutch ? 'Decidiu na reta final de jogo apertado' : 'Assinatura do craque'}
    >
      <span aria-hidden>{clutch ? '🔥' : '⭐'}</span>
      {label}
      {clutch && <span className="normal-case">· decidiu no fim</span>}
    </span>
  );
}
