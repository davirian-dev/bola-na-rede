'use client';

// Confirmação em 2 passos p/ apagar um slot (2º passo: este painel).
// Usado na tela de entrada (/jogar) e no painel de backup do dashboard.
// Ordem garantida: backup JSON do slot baixa ANTES de apagar; se o backup
// não gerar ou o download falhar, nada é apagado e o erro aparece aqui.
// Apagar o slot ativo limpa a chave principal e recarrega p/ /jogar: a
// carreira apagada continua na memória da store até o reload, e qualquer
// snapshot/flush antes disso a regravaria (ressurreição).

import React, { useEffect, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import {
  deleteSlotWithBackup,
  flushPersistStorage,
  setPersistPaused,
  snapshotCurrentToSlot,
  summarizeSave,
  type SaveSlotMeta,
} from '@/store/saveFile';

function downloadJson(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); // Safari: revoke síncrono cancela o download
}

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-slot': 'Slot inválido. Nada foi apagado.',
  empty: 'Esse slot já está vazio. Nada foi apagado.',
  'backup-unavailable':
    'Não consegui gerar o backup desse slot (save corrompido). Por segurança, nada foi apagado.',
  'download-failed':
    'O download do backup falhou. Por segurança, nada foi apagado. Tente de novo.',
  'storage-error':
    'O navegador recusou apagar neste aparelho. Confira os slots antes de tentar de novo.',
};

export function DeleteSlotConfirm({
  meta,
  isActive,
  onCancel,
  onDeleted,
}: {
  meta: SaveSlotMeta;
  isActive: boolean;
  onCancel: () => void;
  /** Só p/ slot inativo: ativo apagado recarrega a página direto. */
  onDeleted: (meta: SaveSlotMeta, backupFileName?: string) => void;
}) {
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Confirmação pode nascer abaixo da dobra: rola até ela.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const confirmDelete = () => {
    if (deleting) return;
    setDeleting(true);
    setError('');
    try {
      // Slot ativo: a cópia do slot pode estar velha (snapshot só acontece
      // ao abrir /jogar). Grava o estado atual antes p/ o backup baixado
      // ser a carreira de agora, não a de dias atrás. Se não couber,
      // aborta: backup velho fingindo ser atual é pior que não apagar.
      const state = useGameStore.getState();
      if (isActive && (state.playerProfile || state.managerProfile)) {
        flushPersistStorage();
        const summary = summarizeSave(state as unknown as Record<string, unknown>);
        if (!snapshotCurrentToSlot(localStorage, meta.slot, summary)) {
          setError(
            'Sem espaço neste aparelho para atualizar a cópia do slot antes do backup. Exporte a carreira e libere espaço — nada foi apagado.',
          );
          setDeleting(false);
          return;
        }
      }
      const result = deleteSlotWithBackup(localStorage, meta.slot, downloadJson);
      if (!result.ok) {
        setError(ERROR_MESSAGES[result.reason]);
        setDeleting(false);
        return;
      }
      if (result.wasActive) {
        // Trava o persist e sai com reload completo: sem isso a store em
        // memória regravaria a carreira apagada no flush de saída.
        setPersistPaused(true);
        // Reload completo de propósito (mesmo padrão de trocar de slot):
        // navegação SPA manteria a carreira apagada viva na store.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/jogar';
        return;
      }
      onDeleted(meta, result.backupFileName);
    } catch {
      setError(ERROR_MESSAGES['storage-error']);
      setDeleting(false);
    }
  };

  return (
    <div
      ref={panelRef}
      role="alertdialog"
      aria-label={`Confirmar apagar slot ${meta.slot}`}
      className="rounded-2xl border-2 border-rose-500/70 bg-card p-4 space-y-3 scroll-mt-4"
    >
      <p className="font-black text-sm text-foreground">
        Apagar o slot {meta.slot}
        {isActive ? ' (carreira atual)' : ''}?
      </p>
      <p className="text-xs text-muted-foreground font-semibold">
        {meta.name}
        {meta.modeLabel ? ` • ${meta.modeLabel}` : ''}
        {meta.clubName ? ` • ${meta.clubName}` : ''}
        {meta.seasonYear ? ` • temporada ${meta.seasonYear}, semana ${meta.currentWeek}` : ''}
      </p>
      <p className="text-xs text-muted-foreground font-semibold">
        Antes de apagar, um backup JSON desse slot baixa automaticamente — se o download
        falhar, nada é apagado. Os outros slots não são tocados.
        {isActive
          ? ' Como é a carreira atual, você volta para a tela de entrada e esse slot fica vazio.'
          : ''}
      </p>
      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/60 p-3 text-xs font-bold text-foreground">
          {error}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={confirmDelete}
          disabled={deleting}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white font-black text-xs px-3 min-h-[44px] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <Trash2 className="w-4 h-4" />
          {deleting ? 'Apagando…' : 'Baixar backup e apagar'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={deleting}
          className="rounded-xl bg-secondary hover:bg-accent text-foreground border border-border font-black text-xs px-3 min-h-[44px] cursor-pointer"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
