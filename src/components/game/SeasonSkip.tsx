'use client';

// ==============================================================================
// BOLA NA REDE: SIMULAR TEMPORADA / ANO INTEIRO
// Botão + confirmação (irreversível, backup antes) + progresso com parada
// + modal "informações daquele ano" com o resumo completo e compartilhar.
// ==============================================================================

import React, { useState } from 'react';
import {
  CalendarClock,
  FastForward,
  PauseCircle,
  Share2,
  Trophy,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import { useModalDismiss } from '@/hooks/useModalDismiss';
import { weeksRemainingInSeason } from '@/engine/seasonSkip';
import { DIVISION_LABEL } from '@/data/divisionTabs';
import { buildWhatsAppShareUrl } from '@/lib/shareResult';
import { QUICK_PLAY_URL } from '@/lib/quickStart';
import type { YearSummary } from '@/types/game';

function formatMoney(value: number): string {
  const sign = value < 0 ? '-' : '+';
  return `${sign}R$ ${Math.abs(Math.round(value)).toLocaleString('pt-BR')}`;
}

export function buildYearSummaryShareText(summary: YearSummary): string {
  const lines: string[] = [
    `⚽ Meu ano de ${summary.year} no Bola na Rede: ${summary.club.name}` +
      (summary.club.position ? ` terminou em ${summary.club.position}º` : '') +
      (summary.club.outcome ? ` — ${summary.club.outcome}` : ''),
  ];
  if (summary.player) {
    lines.push(
      `⭐ ${summary.player.name}: ${summary.player.matches} jogos, ${summary.player.goals} gols, ` +
        `${summary.player.assists} assistências, overall ${summary.player.overallBefore} → ${summary.player.overallAfter}`,
    );
  }
  if (summary.manager) {
    lines.push(
      `🧠 ${summary.manager.name}: ${summary.manager.wins}V ${summary.manager.draws}E ${summary.manager.losses}D em ${summary.manager.matches} jogos`,
    );
  }
  if (summary.trophiesWon.length > 0) {
    lines.push(`🏆 ${summary.trophiesWon.join(' • ')}`);
  }
  lines.push(`Joga também, sem cadastro: ${QUICK_PLAY_URL}`);
  return lines.join('\n');
}

/** Botão "Simular temporada" com confirmação e progresso. */
export function SimulateSeasonButton({ className }: { className?: string }) {
  const seasonYear = useGameStore((s) => s.seasonYear);
  const currentWeek = useGameStore((s) => s.currentWeek);
  const progress = useGameStore((s) => s.seasonSkipProgress);
  const simulateSeason = useGameStore((s) => s.simulateSeason);
  const cancelSeasonSimulation = useGameStore((s) => s.cancelSeasonSimulation);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Escape/voltar: fecha a confirmação; durante a simulação, para aqui.
  useModalDismiss(confirmOpen, () => setConfirmOpen(false));
  useModalDismiss(Boolean(progress), cancelSeasonSimulation);

  const remaining = weeksRemainingInSeason(currentWeek);
  const running = Boolean(progress);
  const percent = progress && progress.totalWeeks > 0
    ? Math.min(100, Math.round(((progress.currentWeek - progress.fromWeek) / progress.totalWeeks) * 100))
    : 0;

  const handleConfirm = async () => {
    setConfirmOpen(false);
    setError(null);
    const summary = await simulateSeason();
    if (!summary) {
      setError('Algo deu errado no meio da simulação. As semanas já simuladas foram salvas e o backup de antes do pulo continua guardado.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={running}
        className={
          className ||
          'py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50'
        }
      >
        <CalendarClock className="w-3.5 h-3.5" />
        {running ? 'Simulando ano...' : `Simular temporada ${seasonYear}`}
      </button>

      {error && (
        <p className="text-xs text-rose-400 font-semibold mt-2" role="alert">{error}</p>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-lg font-black text-foreground">
                Pular o resto de {seasonYear}?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Fechar"
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-muted-foreground space-y-2">
              <p>
                O jogo simula as <strong className="text-foreground">{remaining} semanas</strong> que
                faltam do ano de uma vez — partidas, tabela, evolução, acesso e rebaixamento — e
                abre o resumo com as informações daquele ano.
              </p>
              <p className="flex gap-2">
                <TriangleAlert className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                <span>
                  Não dá para voltar atrás neste ano: coletivas, dilemas e decisões rodada a rodada
                  são pulados. Antes de começar, guardamos um backup da carreira atual neste
                  navegador (restaurável no painel de backup).
                </span>
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <FastForward className="w-4 h-4" />
                Simular o ano todo
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="flex-1 py-3 px-4 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-bold text-sm cursor-pointer"
              >
                Continuar rodada a rodada
              </button>
            </div>
          </div>
        </div>
      )}

      {running && progress && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-center">
            <CalendarClock className="w-10 h-10 text-amber-500 mx-auto animate-pulse" />
            <h2 className="font-display text-lg font-black text-foreground">
              {progress.mode === 'decision'
                ? 'Simulando até a próxima decisão...'
                : `Simulando ${progress.year}...`}
            </h2>
            {progress.mode === 'decision' && (
              <p className="text-xs text-muted-foreground">
                Para sozinho em proposta, final, convocação, lesão importante ou entrevista.
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Semana {Math.min(48, progress.currentWeek)} de 48 • {progress.matchesSimulated} partidas simuladas
            </p>
            <div
              className="h-3 rounded-full bg-secondary overflow-hidden"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso da simulação da temporada"
            >
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${Math.max(4, percent)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={cancelSeasonSimulation}
              className="w-full py-2.5 px-4 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-bold text-sm cursor-pointer"
            >
              Parar aqui (mantém as semanas já simuladas)
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Botão "Simular até a próxima decisão" (Onda C): avança sozinho e para em
 * proposta, final, convocação, lesão importante, entrevista ou ultimato.
 * Reaproveita o mesmo motor/backup/progresso do simular temporada.
 */
export function SimulateUntilDecisionButton({ className }: { className?: string }) {
  const progress = useGameStore((s) => s.seasonSkipProgress);
  const simulateUntilDecision = useGameStore((s) => s.simulateUntilDecision);
  const [error, setError] = useState<string | null>(null);
  const running = Boolean(progress);

  const handleClick = async () => {
    setError(null);
    const result = await simulateUntilDecision();
    if (!result) {
      setError('Algo deu errado no meio da simulação. As semanas já simuladas foram salvas e o backup continua guardado.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={running}
        aria-label="Simular até a próxima decisão: para em proposta, final, convocação, lesão importante ou entrevista"
        className={
          className ||
          'min-h-11 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50'
        }
      >
        <PauseCircle className="w-3.5 h-3.5" aria-hidden />
        {running && progress?.mode === 'decision' ? 'Simulando...' : 'Até a próxima decisão'}
      </button>
      {error && (
        <p className="text-xs text-rose-400 font-semibold mt-2" role="alert">{error}</p>
      )}
    </>
  );
}

function StatBox({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="p-3 rounded-xl bg-secondary border border-border">
      <span className="text-[10px] text-muted-foreground uppercase font-bold block">{label}</span>
      <span className="font-bold text-foreground text-sm">{value}</span>
    </div>
  );
}

/** Modal com as informações daquele ano (abre após simular a temporada). */
export function YearSummaryModal() {
  const open = useGameStore((s) => s.yearSummaryModalOpen);
  const summary = useGameStore((s) => s.lastYearSummary);
  const close = useGameStore((s) => s.closeYearSummaryModal);
  useModalDismiss(Boolean(open && summary), close);

  if (!open || !summary) return null;

  const shareUrl = buildWhatsAppShareUrl(buildYearSummaryShareText(summary));

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border-2 border-amber-500 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/40">
            <Trophy className="w-8 h-8" />
          </div>
          <span className="text-xs font-black uppercase tracking-widest text-amber-500 block">
            {summary.completedSeason ? 'Temporada simulada' : 'Simulação interrompida'}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-black text-foreground">
            SEU ANO DE {summary.year}
          </h2>
          <p className="text-xs text-muted-foreground">
            Semanas {summary.fromWeek}–{summary.toWeek} • {summary.weeksSimulated} semanas e{' '}
            {summary.matchesSimulated} partidas simuladas
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-center">
          <p className="font-display text-lg font-black text-foreground">{summary.club.name}</p>
          <p className="text-sm text-muted-foreground">
            {summary.club.position ? `${summary.club.position}º lugar` : 'Posição —'}
            {summary.club.points !== undefined ? ` • ${summary.club.points} pontos` : ''}
            {summary.club.wins !== undefined
              ? ` • ${summary.club.wins}V ${summary.club.draws}E ${summary.club.losses}D`
              : ''}
          </p>
          {summary.club.outcome && (
            <p className="text-sm font-bold text-emerald-500 mt-1">{summary.club.outcome}</p>
          )}
          {summary.completedSeason && summary.club.divisionAfter && (
            <p className="text-xs text-muted-foreground mt-1">
              Em {summary.nextYear}: {DIVISION_LABEL[summary.club.divisionAfter]}
            </p>
          )}
        </div>

        {summary.player && (
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
              {summary.player.name} no ano
            </h3>
            <div className="grid grid-cols-3 gap-2 text-left">
              <StatBox label="Jogos" value={summary.player.matches} />
              <StatBox label="Gols" value={summary.player.goals} />
              <StatBox label="Assistências" value={summary.player.assists} />
              <StatBox
                label="Nota média"
                value={summary.player.averageRating?.toFixed(1) ?? '—'}
              />
              <StatBox
                label="Overall"
                value={`${summary.player.overallBefore} → ${summary.player.overallAfter}`}
              />
              <StatBox label="Saldo do ano" value={formatMoney(summary.player.bankDelta)} />
            </div>
            {summary.player.promotedToSenior && (
              <p className="text-xs font-bold text-emerald-500">
                ⬆️ Promovido da base para o profissional!
              </p>
            )}
            {summary.player.attributeDeltas.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Evolução:{' '}
                {summary.player.attributeDeltas
                  .map((d) => `${d.label} ${d.delta > 0 ? '+' : ''}${d.delta}`)
                  .join(' • ')}
              </p>
            )}
          </div>
        )}

        {summary.manager && (
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
              {summary.manager.name} no ano
            </h3>
            <div className="grid grid-cols-3 gap-2 text-left">
              <StatBox label="Jogos" value={summary.manager.matches} />
              <StatBox
                label="V-E-D"
                value={`${summary.manager.wins}-${summary.manager.draws}-${summary.manager.losses}`}
              />
              <StatBox
                label="Confiança diretoria"
                value={`${summary.manager.boardConfidenceBefore} → ${summary.manager.boardConfidenceAfter}`}
              />
            </div>
          </div>
        )}

        {summary.trophiesWon.length > 0 && (
          <p className="text-sm font-bold text-amber-500">
            🏆 {summary.trophiesWon.join(' • ')}
          </p>
        )}
        {summary.awards?.userWonAward && (
          <p className="text-sm font-bold text-amber-500">⭐ Você: {summary.awards.userWonAward}</p>
        )}
        {summary.transferOffer && (
          <p className="text-xs font-semibold text-sky-400">📩 {summary.transferOffer} — veja no dashboard.</p>
        )}

        {summary.champions && (
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
              Campeões de {summary.year}
            </h3>
            <div className="grid grid-cols-2 gap-2 text-left">
              <StatBox label="Série A" value={summary.champions.serieA} />
              <StatBox label="Copa do Brasil" value={summary.champions.copa} />
              <StatBox label="Série B" value={summary.champions.serieB} />
              <StatBox label="Série C" value={summary.champions.serieC} />
              <StatBox label="Série D" value={summary.champions.serieD} />
              <StatBox label="Sub-20" value={summary.champions.sub20} />
            </div>
          </div>
        )}

        {(summary.awards?.worldBest || summary.awards?.bestManager) && (
          <p className="text-xs text-muted-foreground">
            {summary.awards.worldBest && <>🌍 Melhor do Mundo: <strong className="text-foreground">{summary.awards.worldBest}</strong></>}
            {summary.awards.bestManager && <> • 🧠 Melhor Técnico: <strong className="text-foreground">{summary.awards.bestManager}</strong></>}
          </p>
        )}

        {summary.topScorers.length > 0 && (
          <div className="space-y-1">
            <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
              Artilharia da sua liga
            </h3>
            <ol className="text-xs text-muted-foreground space-y-1">
              {summary.topScorers.map((s, i) => (
                <li key={`${s.playerName}-${i}`} className="flex justify-between gap-2">
                  <span className="truncate">
                    {i + 1}. {s.playerName} <span className="opacity-70">({s.clubName})</span>
                  </span>
                  <strong className="text-foreground shrink-0">{s.goals} gols</strong>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            Compartilhar no WhatsApp
          </a>
          <button
            type="button"
            onClick={close}
            className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm cursor-pointer"
          >
            {summary.completedSeason && summary.nextYear
              ? `Iniciar temporada ${summary.nextYear}`
              : 'Voltar ao jogo'}
          </button>
        </div>
      </div>
    </div>
  );
}
