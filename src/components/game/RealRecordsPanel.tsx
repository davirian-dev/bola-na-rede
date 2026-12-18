'use client';

import React from 'react';
import { useGameStore } from '@/store/gameStore';
import { compareRealRecords } from '@/engine/realRecords';
import { REAL_RECORD_SCOPE_LABEL } from '@/data/realRecordsSeed';

/**
 * Tela Recordes Reais x Teu Jogador: marcas factuais do futebol comparadas
 * com as estatísticas da carreira. Quebrado entra na vitrine; perto gera
 * notícia no Diário da Bola.
 */
export const RealRecordsPanel: React.FC = () => {
  const fullState = useGameStore((s) => s);
  const comparisons = compareRealRecords(fullState as never);
  const broken = comparisons.filter((c) => c.status === 'quebrado').length;
  const near = comparisons.filter((c) => c.status === 'aproximando').length;

  return (
    <div className="space-y-4">
      <p className="text-sm font-black text-white">
        📚 Recordes reais do futebol x teu jogador
        <span className="block text-[11px] font-semibold text-zinc-400">
          Marcas históricas públicas (contagem de assistências/títulos varia por critério — referência conservadora).
          {broken > 0 ? ` ${broken} quebrado(s) na vitrine.` : ''}{near > 0 ? ` ${near} perto de cair — o Diário da Bola já avisou.` : ''}
        </span>
      </p>
      <div className="space-y-2">
        {comparisons.map((c) => (
          <div
            key={c.def.id}
            className={`rounded-2xl border p-3 ${
              c.status === 'quebrado'
                ? 'border-amber-400/60 bg-amber-500/10'
                : c.status === 'aproximando'
                  ? 'border-emerald-500/50 bg-emerald-500/10'
                  : 'border-zinc-800 bg-zinc-900/50'
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-black text-white">
                {c.def.icon} {c.def.label}
                <span className="ml-2 text-[10px] font-bold uppercase tracking-wide text-zinc-400">
                  {REAL_RECORD_SCOPE_LABEL[c.def.scope]}
                </span>
                {c.status === 'quebrado' && <span className="ml-2 text-[11px] font-black text-amber-300">🏆 QUEBRADO</span>}
                {c.status === 'aproximando' && <span className="ml-2 text-[11px] font-black text-emerald-300">🔥 PERTO</span>}
              </p>
              <p className="text-sm font-black text-white">
                {c.userValue} <span className="text-zinc-400">/ {c.def.target} {c.def.unit}</span>
              </p>
            </div>
            <div className="mt-2 h-2 rounded-full bg-zinc-800 overflow-hidden" role="progressbar" aria-valuenow={Math.min(100, c.pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.def.label}: ${c.pct}% da marca real`}>
              <div
                className={`h-full rounded-full ${c.status === 'quebrado' ? 'bg-amber-400' : 'bg-emerald-500'}`}
                style={{ width: `${Math.min(100, c.pct)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
              Marca real: <strong className="text-zinc-200">{c.def.holder}</strong> — {c.def.context}
              {c.status !== 'quebrado' && <> Faltam <strong className="text-zinc-200">{c.missing} {c.def.unit}</strong> ({c.pct}%).</>}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
