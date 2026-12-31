'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Download, RotateCcw, Trash2 } from 'lucide-react';
import {
  inspectMainSave,
  quarantineCorruptMainSave,
  recoverMainSave,
  SAVE_STORAGE_KEY,
  type MainSaveInspection,
} from '@/store/saveFile';

/**
 * Save principal corrompido (P0 auditoria 21/12): antes o dashboard ficava
 * em "Carregando carreira..." infinito e o persist do estado padrão
 * apagava a carreira em silêncio. Aqui a pessoa vê o problema, recupera
 * de slot/backup validado, baixa o bruto p/ resgate ou começa de novo —
 * o corrompido fica guardado em quarentena, nunca apagado sem ela mandar.
 */
export function CorruptSaveRecovery() {
  const [inspection] = useState<MainSaveInspection>(() =>
    typeof window === 'undefined' ? { status: 'empty', recoverable: [] } : inspectMainSave(localStorage),
  );
  const [error, setError] = useState('');
  const [confirmNew, setConfirmNew] = useState(false);

  if (inspection.status !== 'corrupt') return null;

  const recover = (source: { source: 'slot'; slot: number } | { source: 'backup' }) => {
    if (recoverMainSave(localStorage, source)) {
      window.location.assign('/dashboard');
    } else {
      setError('Não consegui recuperar dessa cópia. Nada foi apagado — tenta outra opção ou baixa o arquivo corrompido.');
    }
  };

  const downloadCorrupt = () => {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY)
      || localStorage.getItem(`${SAVE_STORAGE_KEY}:corrupt-backup`)
      || '';
    const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bola-na-rede-save-corrompido.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const startNew = () => {
    if (quarantineCorruptMainSave(localStorage)) {
      window.location.assign('/jogar');
    } else {
      setError('Não consegui guardar o save corrompido em quarentena. Nada foi apagado.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-4">
      <div className="w-full max-w-lg rounded-3xl border-2 border-rose-500/50 bg-card p-6 space-y-4" role="alert">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 shrink-0 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-rose-400" />
          </div>
          <div>
            <h1 className="font-display text-xl font-black">Save corrompido neste aparelho</h1>
            <p className="text-sm text-muted-foreground mt-1">
              A carreira salva não abre (arquivo danificado). <strong className="text-foreground">Nada foi apagado</strong> —
              o save corrompido continua guardado. Recupera de uma cópia abaixo ou começa de novo.
            </p>
          </div>
        </div>

        {inspection.recoverable.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-wide text-muted-foreground">Cópias que abrem</p>
            {inspection.recoverable.map((r) => (
              <button
                key={r.source === 'slot' ? `slot-${r.slot}` : 'backup'}
                type="button"
                onClick={() => recover(r.source === 'slot' ? { source: 'slot', slot: r.slot! } : { source: 'backup' })}
                className="w-full text-left px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm flex items-center gap-2 cursor-pointer min-h-[48px]"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>
                  Recuperar {r.source === 'slot' ? `do Slot ${r.slot}` : 'do backup'}: {r.summary.name}
                  {' · '}{r.summary.clubName} · {r.summary.seasonYear} sem. {r.summary.currentWeek}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
            Não achei cópia válida nos slots nem no backup deste aparelho. Se exportaste um
            backup JSON antes, importa ele pela tela de slots depois de começar de novo —
            ou baixa o arquivo corrompido abaixo p/ tentarmos resgatar.
          </p>
        )}

        {error && <p className="text-sm font-bold text-rose-300">{error}</p>}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadCorrupt}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold text-xs flex items-center gap-1.5 cursor-pointer min-h-[44px]"
          >
            <Download className="w-4 h-4" /> Baixar save corrompido
          </button>
          <Link
            href="/jogar"
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold text-xs flex items-center cursor-pointer min-h-[44px]"
          >
            Ver slots de carreira
          </Link>
        </div>

        {confirmNew ? (
          <div className="rounded-xl border-2 border-amber-500/50 bg-amber-500/10 p-3 space-y-2">
            <p className="text-sm font-bold">
              Começar carreira nova? O save corrompido fica guardado em quarentena
              (não é apagado), mas a carreira nova ocupa o lugar dele.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={startNew} className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer min-h-[44px]">
                Sim, começar de novo
              </button>
              <button type="button" onClick={() => setConfirmNew(false)} className="px-4 py-2 rounded-lg bg-zinc-800 text-zinc-100 font-bold text-xs cursor-pointer min-h-[44px]">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmNew(true)}
            className="text-xs font-bold text-rose-300 hover:underline flex items-center gap-1 cursor-pointer min-h-[44px]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Começar carreira nova (corrompido fica em quarentena)
          </button>
        )}
      </div>
    </div>
  );
}
