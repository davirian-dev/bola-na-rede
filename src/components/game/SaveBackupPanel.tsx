'use client';

// Painel mínimo de backup da carreira: exportar/importar JSON.
// Importar nunca apaga a carreira atual sem rede de segurança: antes de
// aplicar, baixa um arquivo de backup da carreira atual e guarda uma cópia
// no navegador (botão "Restaurar backup anterior").

import React, { useRef, useState, useSyncExternalStore } from 'react';
import { Download, History, Save, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useGameStore, type GameStore } from '@/store/gameStore';
import {
  MAX_SAVE_FILE_BYTES,
  SAVE_BACKUP_KEY,
  buildReplacementState,
  listSlotMetas,
  parseSaveFile,
  readActiveSlot,
  saveFileName,
  serializeSaveFile,
  summarizeSave,
  type ParseSaveResult,
  type SaveSlotMeta,
} from '@/store/saveFile';
import { DeleteSlotConfirm } from '@/components/game/DeleteSlotConfirm';

type Feedback = { success: boolean; message: string } | null;
type PendingImport = Extract<ParseSaveResult, { ok: true }>;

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

export function SaveBackupPanel() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  // Backup gravado numa sessão anterior (lido sem setState em effect e sem
  // divergir do HTML do servidor); o override cobre o backup desta sessão.
  const storedBackup = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return Boolean(localStorage.getItem(SAVE_BACKUP_KEY));
      } catch {
        return false;
      }
    },
    () => false,
  );
  const [backupOverride, setBackupOverride] = useState<boolean | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotMeta | null>(null);
  const [, bumpSlots] = useState(0);
  const hasCareer = useGameStore((state) => Boolean(state.playerProfile || state.managerProfile));
  // Slots lidos do localStorage sem divergir do HTML do servidor (string
  // JSON = snapshot estável p/ useSyncExternalStore); bumpSlots relê após apagar.
  const slotsJson = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return JSON.stringify({ active: readActiveSlot(localStorage), metas: listSlotMetas(localStorage) });
      } catch {
        return '{"active":1,"metas":[null,null,null]}';
      }
    },
    () => '{"active":1,"metas":[null,null,null]}',
  );
  const { active: activeSlot, metas: slotMetas } = JSON.parse(slotsJson) as {
    active: number;
    metas: (SaveSlotMeta | null)[];
  };
  const hasLocalBackup = backupOverride ?? storedBackup;
  const setHasLocalBackup = setBackupOverride;

  const currentState = () =>
    useGameStore.getState() as unknown as Record<string, unknown>;

  const handleExport = () => {
    downloadJson(saveFileName('bola-na-rede-carreira'), serializeSaveFile(currentState()));
    setFeedback({
      success: true,
      message: 'Carreira exportada! Guarde o arquivo JSON: é ele que restaura seu save em qualquer aparelho.',
    });
  };

  const stageImport = (text: string) => {
    const result = parseSaveFile(text);
    if (!result.ok) {
      setPendingImport(null);
      setFeedback({ success: false, message: result.error });
      return;
    }
    setFeedback(null);
    setPendingImport(result);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_SAVE_FILE_BYTES) {
      setFeedback({ success: false, message: 'Arquivo grande demais para ser um save do Bola na Rede.' });
      return;
    }
    try {
      stageImport(await file.text());
    } catch {
      setFeedback({ success: false, message: 'Não consegui ler este arquivo. Tente selecionar o JSON exportado pelo jogo.' });
    }
  };

  const handleRestoreLocalBackup = () => {
    let backup: string | null = null;
    try {
      backup = localStorage.getItem(SAVE_BACKUP_KEY);
    } catch {
      backup = null;
    }
    if (!backup) {
      setHasLocalBackup(false);
      setFeedback({ success: false, message: 'Nenhum backup anterior encontrado neste navegador.' });
      return;
    }
    stageImport(backup);
  };

  const confirmImport = () => {
    if (!pendingImport) return;

    // 1) Backup da carreira atual ANTES de substituir: arquivo baixado
    //    (garantido) + cópia no navegador para restaurar com um toque.
    const backupJson = serializeSaveFile(currentState());
    downloadJson(saveFileName('bola-na-rede-backup-antes-de-importar'), backupJson);
    try {
      localStorage.setItem(SAVE_BACKUP_KEY, backupJson);
      setHasLocalBackup(true);
    } catch {
      /* cota cheia: o arquivo baixado continua sendo o backup */
    }

    // 2) Aplica o save importado limpando campos da carreira anterior.
    useGameStore.setState(
      buildReplacementState(currentState(), pendingImport.state) as Partial<GameStore>,
    );
    // 3) Atualiza elencos/dados reais se o save for de uma versão antiga.
    useGameStore.getState().initDatabaseIfEmpty();

    const { summary } = pendingImport;
    setPendingImport(null);
    setFeedback({
      success: true,
      message: `Carreira de ${summary.name} importada (${summary.modeLabel}, ${summary.clubName}, temporada ${summary.seasonYear}). Sua carreira anterior foi baixada como backup.`,
    });
  };

  return (
    <section
      aria-label="Backup da carreira"
      className="p-6 rounded-3xl bg-card border border-border shadow-sm space-y-4"
    >
      <h3 className="font-display text-xl font-black text-foreground flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-emerald-500" />
        Backup da Carreira
      </h3>
      <p className="text-sm text-muted-foreground">
        Sua carreira fica salva neste navegador. Exporte o arquivo JSON para não perder o
        progresso ao trocar de aparelho ou limpar o navegador — e importe quando quiser voltar.
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Exportar carreira
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-accent text-foreground border border-border font-black text-xs uppercase tracking-wider cursor-pointer"
        >
          <Upload className="w-4 h-4 text-emerald-400" />
          Importar carreira
        </button>
        {hasLocalBackup && (
          <button
            type="button"
            onClick={handleRestoreLocalBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-accent text-foreground border border-border font-black text-xs uppercase tracking-wider cursor-pointer"
          >
            <History className="w-4 h-4 text-amber-400" />
            Restaurar backup anterior
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Selecionar arquivo de save em JSON"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-black text-foreground flex items-center gap-2">
          <Save className="w-4 h-4 text-emerald-500" />
          Slots neste aparelho
        </h4>
        {slotMetas.map((storedMeta, i) => {
          const slot = i + 1;
          const isActive = slot === activeSlot;
          // Slot ativo: nome/clube/semana vêm da carreira em memória (a
          // cópia do slot só atualiza ao abrir /jogar e pode estar velha
          // ou nem existir ainda).
          const meta: SaveSlotMeta | null = isActive && hasCareer
            ? { slot, updatedAt: storedMeta?.updatedAt ?? '', ...summarizeSave(currentState()) }
            : storedMeta;
          return (
            <div key={slot} className="flex flex-wrap items-center gap-3 rounded-2xl bg-secondary/60 border border-border p-3">
              <div className="flex-1 min-w-40">
                <p className="font-black text-sm text-foreground">
                  Slot {slot}{isActive && hasCareer ? ' • atual' : ''}
                </p>
                <p className="text-xs text-muted-foreground">
                  {meta
                    ? `${meta.name}${meta.modeLabel ? ` • ${meta.modeLabel}` : ''}${meta.clubName ? ` • ${meta.clubName}` : ''}${meta.seasonYear ? ` • temporada ${meta.seasonYear}, semana ${meta.currentWeek}` : ''}`
                    : 'Vazio'}
                </p>
              </div>
              {meta && (
                <button
                  type="button"
                  aria-label={`Apagar slot ${slot}`}
                  onClick={() => { setFeedback(null); setConfirmDelete(meta); }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 font-black text-xs px-3 min-h-[44px] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Apagar
                </button>
              )}
            </div>
          );
        })}
        {confirmDelete && (
          <DeleteSlotConfirm
            meta={confirmDelete}
            isActive={confirmDelete.slot === activeSlot}
            onCancel={() => setConfirmDelete(null)}
            onDeleted={(deleted, backupFileName) => {
              setConfirmDelete(null);
              bumpSlots((v) => v + 1);
              setFeedback({
                success: true,
                message: backupFileName
                  ? `Slot ${deleted.slot} apagado. O backup ${backupFileName} foi baixado — confira na pasta de downloads.`
                  : `Slot ${deleted.slot} limpo (não tinha carreira salva, só o registro).`,
              });
            }}
          />
        )}
      </div>

      {pendingImport && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-3">
          <p className="text-sm font-bold text-foreground">
            Importar a carreira de {pendingImport.summary.name}?
          </p>
          <p className="text-xs text-muted-foreground">
            {pendingImport.summary.modeLabel} • {pendingImport.summary.clubName} • temporada{' '}
            {pendingImport.summary.seasonYear}, semana {pendingImport.summary.currentWeek}.
            Ela vai substituir sua carreira atual — antes disso, um backup da carreira atual
            será baixado automaticamente.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={confirmImport}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              Sim, importar
            </button>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="px-4 py-2 rounded-xl bg-secondary hover:bg-accent text-foreground border border-border font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`p-4 rounded-2xl text-xs font-bold ${
            feedback.success
              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
              : 'bg-rose-500/15 border border-rose-500/30 text-rose-400'
          }`}
        >
          {feedback.message}
        </div>
      )}
    </section>
  );
}
