'use client';

// Tela de entrada do /jogar: a pessoa ESCOLHE — continuar, criar outra
// carreira (jogador/treinador, slot próprio) ou freestyle rápido.
// Nada sobrescreve sem confirmação; slot atual salva antes de trocar.
//
// Peso inicial (celular fraco): a store (engine+seeds, chunk de ~690 KB) e
// o saveFile (zod+lz-string) NÃO entram no JS inicial da rota. A casca
// pinta primeiro e os módulos pesados baixam via import() logo no mount,
// em paralelo com a leitura do save. Chibi e confirmação de apagar slot
// também são lazy (só quando a tela já abriu / o painel é pedido).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Play, UserRound, ClipboardList, Flame, Download, ChevronRight, Save, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { decideQuickStart } from '@/lib/quickStart';
import { trackFunnel } from '@/lib/analytics';
import { lazyComponent } from '@/components/lazyComponent';
import type { SaveSlotMeta } from '@/store/saveFile';

type GameModules = {
  store: typeof import('@/store/gameStore');
  save: typeof import('@/store/saveFile');
};

let gameModulesPromise: Promise<GameModules> | null = null;
function loadGameModules(): Promise<GameModules> {
  if (!gameModulesPromise) {
    gameModulesPromise = Promise.all([
      import('@/store/gameStore'),
      import('@/store/saveFile'),
    ]).then(([store, save]) => ({ store, save }));
    // Falha de rede não pode travar a tela pra sempre: limpa o cache p/ retry.
    gameModulesPromise.catch(() => { gameModulesPromise = null; });
  }
  return gameModulesPromise;
}

const DeleteSlotConfirm = lazyComponent(
  () => import('@/components/game/DeleteSlotConfirm').then((m) => ({ default: m.DeleteSlotConfirm })),
  'apagar slot',
  true,
);

function LogoFallback() {
  return (
    <div className="relative w-14 h-14 mx-auto rounded-2xl overflow-hidden border border-emerald-500/40 shadow-lg shadow-emerald-950/40">
      <Image src="/images/logo-icon.svg" alt="" fill className="object-cover" />
    </div>
  );
}

/** Chibi fora do JS inicial; enquanto o chunk não chega, mostra a logo. */
function LazyChibi() {
  const [Chibi, setChibi] = useState<typeof import('@/components/game/ChibiCharacter').ChibiCharacter | null>(null);
  useEffect(() => {
    // Lote 1 (entrada): o chibi decorativo puxa o pack de sprite (~958KB
    // gzip medido no Lote 0). Ele só baixa no idle, depois da primeira
    // decisão estar na tela — nunca no caminho crítico do /jogar.
    let alive = true;
    const load = () => {
      import('@/components/game/ChibiCharacter')
        .then((m) => { if (alive) setChibi(() => m.ChibiCharacter); })
        .catch(() => { /* sem chibi a tela segue com a logo */ });
    };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    const handle = ric ? ric(load, { timeout: 4000 }) : window.setTimeout(load, 2500);
    return () => {
      alive = false;
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(handle as number); else window.clearTimeout(handle as number);
    };
  }, []);
  if (!Chibi) return <LogoFallback />;
  return (
    <Chibi
      action="comemoracao"
      className="mx-auto h-36 w-[4.5rem] object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.45)]"
      label="Chibi do Bola na Rede comemorando"
      fallback={<LogoFallback />}
    />
  );
}

export function QuickStartClient() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [slots, setSlots] = useState<(SaveSlotMeta | null)[]>([null, null, null]);
  const [activeSlot, setActiveSlot] = useState(1);
  const [confirmNew, setConfirmNew] = useState<{ slot: number; mode: 'player' | 'manager' } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotMeta | null>(null);
  const [notice, setNotice] = useState('');
  const [hasCareer, setHasCareer] = useState(false);
  const [summaryLabel, setSummaryLabel] = useState('');
  const [error, setError] = useState('');
  const [saveCorrupt, setSaveCorrupt] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameModules | null>(null);

  // Confirmação nasce no fim da lista: rola até ela (não fica abaixo da dobra).
  useEffect(() => {
    if (confirmNew) confirmRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [confirmNew]);

  const refresh = useCallback((mods: GameModules) => {
    const { useGameStore } = mods.store;
    const { flushPersistStorage, inspectMainSave, listSlotMetas, readActiveSlot, snapshotCurrentToSlot, summarizeSave } = mods.save;
    setSaveCorrupt(inspectMainSave(localStorage).status === 'corrupt');
    const state = useGameStore.getState();
    const career = Boolean(state.playerProfile || state.managerProfile);
    setHasCareer(career);
    const active = readActiveSlot(localStorage);
    setActiveSlot(active);
    if (career) {
      const summary = summarizeSave(state as unknown as Record<string, unknown>);
      setSummaryLabel(`${summary.name} • ${summary.modeLabel} • ${summary.clubName} • ${summary.seasonYear}, semana ${summary.currentWeek}`);
      flushPersistStorage();
      if (!snapshotCurrentToSlot(localStorage, active, summary)) {
        setError('Sem espaço neste aparelho para guardar a cópia do slot. Exporte o backup antes de trocar de carreira.');
      }
    }
    setSlots(listSlotMetas(localStorage));
    setReady(true);
    // Funil (Lote 4): entrou sempre; voltou quando já tinha carreira.
    trackFunnel('entrou', { origem: 'jogar', tem_carreira: career });
    if (career) trackFunnel('voltou', { origem: 'jogar' });
  }, []);

  useEffect(() => {
    let alive = true;
    let cleanup: (() => void) | undefined;
    loadGameModules()
      .then((mods) => {
        if (!alive) return;
        gameRef.current = mods;
        const { useGameStore } = mods.store;
        if (useGameStore.persist.hasHydrated()) {
          const raf = requestAnimationFrame(() => refresh(mods));
          cleanup = () => cancelAnimationFrame(raf);
          return;
        }
        const unsub = useGameStore.persist.onFinishHydration(() => { unsub(); refresh(mods); });
        // Sem spinner eterno: se a hidratação travar, abre a tela mesmo assim.
        const timeout = setTimeout(() => { unsub(); refresh(mods); }, 8000);
        cleanup = () => { unsub(); clearTimeout(timeout); };
      })
      .catch(() => {
        if (!alive) return;
        setError('Não consegui carregar o jogo neste aparelho. Confira a conexão e recarregue a página — sua carreira salva continua intacta.');
        setReady(true);
      });
    return () => { alive = false; cleanup?.(); };
  }, [refresh]);

  // Handlers só são clicáveis depois do ready (módulos já em memória);
  // o await é só a rede de segurança se algo disparar antes.
  const snapshotActive = async (): Promise<boolean> => {
    const mods = gameRef.current ?? await loadGameModules();
    gameRef.current = mods;
    const { flushPersistStorage, snapshotCurrentToSlot, summarizeSave } = mods.save;
    flushPersistStorage();
    const state = mods.store.useGameStore.getState();
    if (!(state.playerProfile || state.managerProfile)) return true;
    const ok = snapshotCurrentToSlot(localStorage, activeSlot, summarizeSave(state as unknown as Record<string, unknown>));
    if (!ok) setError('Sem espaço neste aparelho para guardar a carreira atual. Exporte o backup e libere espaço antes de trocar — nada foi apagado.');
    return ok;
  };

  const switchSlot = async (slot: number) => {
    if (slot === activeSlot && hasCareer) { router.push('/dashboard'); return; }
    if (!await snapshotActive()) return;
    const { activateSlot } = (gameRef.current ?? await loadGameModules()).save;
    if (activateSlot(localStorage, slot)) window.location.href = '/dashboard';
    else setError('Não consegui abrir esse slot neste aparelho. Sua carreira atual continua intacta.');
  };

  const startNew = async (slot: number, mode: 'player' | 'manager') => {
    // Save corrompido nunca é sobrescrito em silêncio: recuperação primeiro.
    if (saveCorrupt && slot === activeSlot) { router.push('/dashboard'); return; }
    if (slot !== activeSlot && !await snapshotActive()) return;
    const { prepareEmptySlot } = (gameRef.current ?? await loadGameModules()).save;
    if (!prepareEmptySlot(localStorage, slot)) {
      setError('Não consegui preparar o slot neste aparelho. Nada foi apagado.');
      return;
    }
    window.location.href = mode === 'manager' ? '/new-career?mode=manager' : '/new-career';
  };

  // Primeiro minuto: 1 toque cria a carreira rápida e cai direto no lance.
  const playNow = async () => {
    trackFunnel('cta_clicado', { origem: 'jogar_agora' });
    trackFunnel('jogou', { origem: 'jogar_agora' });
    if (saveCorrupt) { router.push('/dashboard'); return; }
    const mods = gameRef.current ?? await loadGameModules();
    const state = mods.store.useGameStore.getState();
    const decision = decideQuickStart(state);
    if (decision.action === 'create') {
      state.setGuestMode(true);
      state.startPlayerCareer(decision.params);
    }
    router.push('/dashboard?primeiro=1');
  };

  const quickFreestyle = async () => {
    if (saveCorrupt && !hasCareer) { router.push('/dashboard'); return; }
    if (!hasCareer) {
      const mods = gameRef.current ?? await loadGameModules();
      const state = mods.store.useGameStore.getState();
      const decision = decideQuickStart(state);
      if (decision.action === 'create') {
        state.setGuestMode(true);
        state.startPlayerCareer(decision.params);
      }
    }
    router.push('/dashboard?treino=freestyle');
  };

  const exportBackup = async (slot?: number) => {
    const mods = gameRef.current ?? await loadGameModules();
    const { exportSlotSaveFile, saveFileName, serializeSaveFile } = mods.save;
    // Exporta o slot que vai ser sobrescrito, não a carreira ativa.
    // Se o slot não exportar, avisa — nunca baixar outra carreira fingindo ser ele.
    const slotContent = slot ? exportSlotSaveFile(localStorage, slot) : null;
    if (slot && !slotContent) {
      setError('Não consegui exportar o backup desse slot (save corrompido ou vazio). Nada foi baixado nem apagado.');
      return;
    }
    const content = slotContent
      || serializeSaveFile(mods.store.useGameStore.getState() as unknown as Record<string, unknown>);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = saveFileName('bola-na-rede-carreira'); a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000); // Safari: revoke síncrono cancela o download
  };

  if (!ready) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-foreground px-4">
        <div className="text-center space-y-4 max-w-sm w-full" role="status" aria-live="polite">
          <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-black uppercase tracking-wider">Aquecendo no gramado…</p>
          <div className="h-2 rounded-full bg-secondary overflow-hidden">
            <div className="h-full w-2/3 bg-emerald-500 animate-pulse" />
          </div>
          <p className="text-xs text-muted-foreground font-semibold">Lendo sua carreira salva neste aparelho.</p>
        </div>
      </main>
    );
  }

  const emptySlot = slots.findIndex((s) => !s) + 1;
  const newCareer = (mode: 'player' | 'manager') =>
    emptySlot > 0 ? void startNew(emptySlot, mode) : setConfirmNew({ slot: activeSlot, mode });

  return (
    <main className="min-h-dvh bg-background text-foreground px-4 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="max-w-md mx-auto space-y-5">
        <header className="text-center space-y-2">
          <LazyChibi />
          <p className="bnr-eyebrow">Bola na Rede: Carreira</p>
          <h1 className="font-display text-[2rem] leading-none font-black">Como você quer jogar?</h1>
          <p className="text-sm text-muted-foreground font-semibold">Da rua pra Europa, direto no celular. Sem cadastro pra começar.</p>
        </header>

        {error && (
          <div role="alert" className="rounded-2xl border border-red-500/60 bg-card p-3 text-xs font-bold">{error}</div>
        )}
        {saveCorrupt && (
          <div role="alert" className="rounded-2xl border-2 border-rose-500/60 bg-card p-3 text-xs font-bold space-y-2">
            <p>⚠️ O save principal deste aparelho está corrompido. Nada foi apagado.</p>
            <button type="button" onClick={() => router.push('/dashboard')}
              className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black cursor-pointer min-h-[44px]">
              Recuperar carreira
            </button>
          </div>
        )}
        {notice && (
          <div role="status" aria-live="polite" className="rounded-2xl border border-emerald-500/50 bg-card p-3 text-xs font-bold">{notice}</div>
        )}

        {!hasCareer && (
          <button type="button" onClick={() => void playNow()}
            className="w-full rounded-3xl bg-emerald-500 text-emerald-950 p-4 text-left font-black min-h-16 flex items-center gap-3 shadow-lg shadow-emerald-500/25">
            <span className="grid place-items-center w-11 h-11 shrink-0 rounded-2xl bg-emerald-950/15"><Play className="w-6 h-6 fill-current" /></span>
            <span className="flex-1 min-w-0">Jogar agora
            <span className="block text-xs font-bold opacity-80">Carreira pronta em 1 toque, direto pro lance. Personaliza depois.</span></span>
            <ChevronRight className="w-5 h-5 shrink-0" />
          </button>
        )}

        {hasCareer && (
          <button type="button" onClick={() => router.push('/dashboard')}
            className="w-full rounded-3xl bg-emerald-500 text-emerald-950 p-4 text-left font-black min-h-16 flex items-center gap-3 shadow-lg shadow-emerald-500/25">
            <span className="grid place-items-center w-11 h-11 shrink-0 rounded-2xl bg-emerald-950/15"><Play className="w-6 h-6 fill-current" /></span>
            <span className="flex-1 min-w-0">Continuar carreira
            <span className="block text-xs font-bold opacity-80 truncate">{summaryLabel}</span></span>
            <ChevronRight className="w-5 h-5 shrink-0" />
          </button>
        )}

        <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-3">
          <button type="button" onClick={() => newCareer('player')}
            className="bnr-card p-4 text-left font-black min-h-24">
            <UserRound className="w-6 h-6 text-emerald-500 mb-2" />Nova carreira
            <span className="block text-xs font-semibold text-muted-foreground mt-1">Modo Jogador: rua, base e profissional</span></button>
          <button type="button" onClick={() => newCareer('manager')}
            className="bnr-card p-4 text-left font-black min-h-24">
            <ClipboardList className="w-6 h-6 text-amber-500 mb-2" />Novo treinador
            <span className="block text-xs font-semibold text-muted-foreground mt-1">Elenco, tática, diretoria e estádio</span></button>
        </div>

        <button type="button" onClick={() => void quickFreestyle()}
          className="bnr-card w-full border-amber-500/40 p-4 text-left font-black min-h-16 flex items-center gap-3">
          <span className="grid place-items-center w-11 h-11 shrink-0 rounded-2xl bg-amber-500/15 text-amber-500"><Flame className="w-6 h-6" /></span>
          <span className="flex-1">Jornada / Freestyle rápido
          <span className="block text-xs font-semibold text-muted-foreground">Circuito, X1, altinha e campeonato de skills</span></span>
          <ChevronRight className="w-5 h-5 shrink-0 text-muted-foreground" />
        </button>

        {(hasCareer || slots.some(Boolean)) && (
        <section aria-label="Slots de carreira" className="space-y-2">
          <h2 className="bnr-eyebrow flex items-center gap-1.5"><Save className="w-3.5 h-3.5" /> Suas carreiras neste aparelho</h2>
          {slots.map((meta, i) => {
            const slot = i + 1;
            return (
              <div key={slot} className="bnr-card p-3 space-y-2">
                <div className="min-w-0">
                  <p className="font-black text-sm truncate">Slot {slot}{slot === activeSlot && hasCareer ? ' • atual' : ''}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {meta ? `${meta.name} • ${meta.modeLabel} • ${meta.clubName}${meta.seasonYear ? ` • ${meta.seasonYear} sem. ${meta.currentWeek}` : ''}` : 'Vazio'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {meta && (slot !== activeSlot || !hasCareer) && (
                    <button type="button" onClick={() => void switchSlot(slot)}
                      className="rounded-xl bg-emerald-500/15 text-emerald-400 font-black text-xs px-3 min-h-[44px]">Jogar</button>
                  )}
                  {meta ? (
                    <button type="button" onClick={() => { setConfirmDelete(null); setNotice(''); setConfirmNew({ slot, mode: 'player' }); }}
                      className="rounded-xl bg-secondary font-black text-xs px-3 min-h-[44px]">Nova aqui</button>
                  ) : (
                    <button type="button" onClick={() => void startNew(slot, 'player')}
                      className="rounded-xl bg-emerald-500/15 text-emerald-400 font-black text-xs px-3 min-h-[44px]">Nova aqui</button>
                  )}
                  {meta && (
                    <button type="button" aria-label={`Apagar slot ${slot}`}
                      onClick={() => { setConfirmNew(null); setNotice(''); setConfirmDelete(meta); }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 text-rose-400 font-black text-xs px-3 min-h-[44px]">
                      <Trash2 className="w-4 h-4" />Apagar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
        )}

        {confirmNew && (
          <div ref={confirmRef} role="alertdialog" aria-label="Confirmar sobrescrever slot" className="rounded-2xl border-2 border-amber-500/70 bg-card p-4 space-y-3 scroll-mt-4">
            <p className="font-black text-sm">Sobrescrever o slot {confirmNew.slot}?</p>
            <p className="text-xs text-muted-foreground font-semibold">A carreira desse slot sai do aparelho. Exporta o backup antes se quiser guardar.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void exportBackup(confirmNew.slot)} className="rounded-xl bg-secondary font-black text-xs px-3 min-h-[44px]"><Download className="w-4 h-4 inline mr-1" />Exportar backup</button>
              <button type="button" onClick={() => void startNew(confirmNew.slot, confirmNew.mode)}
                className="rounded-xl bg-amber-500 text-amber-950 font-black text-xs px-3 min-h-[44px]">Sobrescrever e criar</button>
              <button type="button" onClick={() => setConfirmNew(null)} className="rounded-xl font-black text-xs px-3 min-h-[44px]">Cancelar</button>
            </div>
          </div>
        )}

        {confirmDelete && (
          <DeleteSlotConfirm
            meta={confirmDelete}
            isActive={confirmDelete.slot === activeSlot}
            onCancel={() => setConfirmDelete(null)}
            onDeleted={(deleted, backupFileName) => {
              setConfirmDelete(null);
              setError('');
              if (gameRef.current) refresh(gameRef.current);
              setNotice(backupFileName
                ? `Slot ${deleted.slot} apagado. O backup ${backupFileName} foi baixado — confira na pasta de downloads.`
                : `Slot ${deleted.slot} limpo (não tinha carreira salva, só o registro).`);
            }}
          />
        )}

        <p className="text-center text-xs font-bold text-muted-foreground">
          <Link href="/entrar" className="underline underline-offset-4">Já tenho conta</Link>
        </p>
      </div>
    </main>
  );
}
