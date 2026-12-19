'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import PhaserPitchMinigame from '@/components/match/PhaserPitchMinigameLazy';
import { Division } from '@/types/game';
import { useMinigameBalance } from '@/engine/minigameBalance';
import { DifficultyBadge } from '@/components/game/DifficultyBadge';
import {
  EMPTY_TREINO_RECORD,
  EMPTY_TREINO_SESSION,
  applyTreinoEvent,
  mergeTreinoRecord,
  parseTreinoRecord,
  treinoAccuracy,
  treinoDailyGoal,
  treinoDailyProgress,
  treinoGrade,
  type TreinoChuteSession,
  type TreinoRecord,
} from '@/engine/treinoChute';

const RECORD_KEY = 'bola-treino-chute-recorde-v1';
let recordCache: { raw: string | null; value: TreinoRecord } = {
  raw: null,
  value: EMPTY_TREINO_RECORD,
};

const TEST_DIVISIONS: { id: 'AUTO' | Division; label: string }[] = [
  { id: 'AUTO', label: 'Minha Liga' },
  { id: 'D', label: 'Série D' },
  { id: 'B', label: 'Série B' },
  { id: 'A', label: 'Série A' },
  { id: 'PL', label: 'Premier League' },
  { id: 'EUROPA', label: 'Champions' },
];

export default function TreinoChutePage() {
  const [selectedDiv, setSelectedDiv] = useState<'AUTO' | Division>('AUTO');
  const divisionOverride = selectedDiv === 'AUTO' ? undefined : selectedDiv;
  const balance = useMinigameBalance({ division: divisionOverride });

  const [session, setSession] = useState<TreinoChuteSession>(EMPTY_TREINO_SESSION);
  // Recorde mora no aparelho: leitura externa com cache pra snapshot estável.
  const [recordOverride, setRecordOverride] = useState<TreinoRecord | null>(null);
  const storedRecord = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        const raw = window.localStorage.getItem(RECORD_KEY);
        if (raw !== recordCache.raw) {
          recordCache = { raw, value: parseTreinoRecord(raw) };
        }
        return recordCache.value;
      } catch {
        return EMPTY_TREINO_RECORD;
      }
    },
    () => EMPTY_TREINO_RECORD,
  );
  const record = recordOverride ?? storedRecord;
  const dailyGoal = useMemo(() => treinoDailyGoal(), []);
  const dailyProgress = treinoDailyProgress(session, dailyGoal);

  const register = (next: TreinoChuteSession) => {
    setSession(next);
    const merged = mergeTreinoRecord(record, next);
    setRecordOverride(merged);
    try {
      window.localStorage.setItem(RECORD_KEY, JSON.stringify(merged));
    } catch {
      // aparelho sem storage: recorde vive só na sessão
    }
  };

  const shareText = `🎯 Treino de chute no Bola na Rede: ${session.points} pontos, ${session.goals} gols, combo ${session.bestStreak}x (nota ${treinoGrade(session)}). Bate aí: https://bolanarede.davirian.live/arena-2d`;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3.5 bg-zinc-950 p-4 pb-24 md:pb-4">
      <div className="flex w-full max-w-[400px] items-center justify-between text-xs text-zinc-400">
        <Link
          href="/dashboard"
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 font-semibold text-zinc-200 hover:bg-zinc-800"
        >
          ← Voltar ao Jogo
        </Link>
        <span className="font-bold uppercase tracking-wider text-emerald-400">🎯 Treino de chute</span>
      </div>

      {/* Identidade do modo: variedade arcade, distinta do lance decisivo e do freestyle */}
      <div className="w-full max-w-[400px] rounded-2xl border border-emerald-500/25 bg-zinc-900/70 p-3 space-y-1.5">
        <p className="text-xs font-black text-white">Arraste, mire e solte — goleiro e zaga se mexem</p>
        <p className="text-[11px] leading-relaxed text-zinc-400">
          Variedade rápida pra variar da carreira: aqui é dedo e mira, com passe pro parceiro
          respeitando a linha de impedimento. Gol direto vale 100, com passe 150, combo soma bônus.
        </p>
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {['🖐️ Arrastar e soltar', '👟 Passe + impedimento', '🔥 Combo de gols'].map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] font-bold text-zinc-300"
            >
              {chip}
            </span>
          ))}
        </div>
      </div>

      <PhaserPitchMinigame
        mode="free"
        divisionOverride={divisionOverride}
        title="Treino de chute — Bola na Rede"
        onGoal={(viaPass) => register(applyTreinoEvent(session, { type: 'goal', viaPass }))}
        onMiss={() => register(applyTreinoEvent(session, { type: 'miss' }))}
        onOffside={() => register(applyTreinoEvent(session, { type: 'offside' }))}
      />

      {/* Sessão, recorde e meta do dia */}
      <div className="w-full max-w-[400px] rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-2.5">
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <p className="text-base font-black text-emerald-400">{session.points}</p>
            <p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Pontos</p>
          </div>
          <div>
            <p className="text-base font-black text-white">
              {session.goals}
              <span className="text-[10px] text-zinc-500"> · {treinoAccuracy(session)}%</span>
            </p>
            <p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Gols</p>
          </div>
          <div>
            <p className="text-base font-black text-amber-400">{session.bestStreak}x</p>
            <p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Combo</p>
          </div>
          <div>
            <p className="text-base font-black text-white">{treinoGrade(session)}</p>
            <p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Nota</p>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className="text-zinc-300">📅 Meta de hoje: {dailyGoal.label}</span>
            <span className={dailyProgress.done ? 'text-emerald-400' : 'text-zinc-500'}>
              {dailyProgress.current}/{dailyProgress.target}
              {dailyProgress.done ? ' ✅' : ''}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${Math.round((dailyProgress.current / dailyProgress.target) * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-zinc-400">
          <span>
            🏆 Recorde neste aparelho: {record.points} pts · {record.goals} gols · combo {record.bestStreak}x
          </span>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => setSession(EMPTY_TREINO_SESSION)}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-zinc-300 hover:text-white cursor-pointer"
            >
              Zerar sessão
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-emerald-500 px-2 py-1 font-black text-zinc-950 hover:bg-emerald-400"
            >
              Compartilhar
            </a>
          </div>
        </div>
      </div>

      {/* Seletor de Liga para Simular Dificuldade Dinâmica (OVR × Liga) */}
      <div className="w-full max-w-[400px] rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Simular Nível da Liga:
          </span>
          <DifficultyBadge balance={balance} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TEST_DIVISIONS.map((div) => (
            <button
              key={div.id}
              type="button"
              onClick={() => setSelectedDiv(div.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                selectedDiv === div.id
                  ? 'bg-emerald-500 text-zinc-950 font-black'
                  : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
              }`}
            >
              {div.label}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-zinc-400 leading-relaxed">
          Goleiro {balance.keeperSpeedMult}x • Marcação {balance.defenderSpeedMult}x • Abertura do gol {Math.round(balance.sweetSpotScale * 100)}%
        </p>
      </div>

    </main>
  );
}
