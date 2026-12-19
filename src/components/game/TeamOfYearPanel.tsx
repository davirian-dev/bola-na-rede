'use client';

// Time do Ano: campo 4-3-3 com os 11 melhores por posição pelo desempenho
// da temporada, banco, técnico, histórico de anos, rankings por estatística
// (artilharia, assistências, desarmes, defesas, passes-chave…) e compartilhar.

import { useMemo, useState } from 'react';
import { Share2, Trophy } from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import {
  AWARD_HIERARCHY,
  bestOfYearOverall,
  buildLeagueTeamOfYear,
  buildTeamOfMonth,
  buildTeamOfYear,
  monthOfWeek,
  seasonPlayerLines,
  statRanking,
  STAT_RANKINGS,
  StatRankingKey,
  teamOfYearShareText,
  TeamOfYear,
} from '@/engine/teamOfYear';
import { DIVISION_TABS, DIVISION_LABEL } from '@/data/divisionTabs';
import type { Division } from '@/types/game';
import { shareResultText } from '@/lib/shareResult';
import { QUICK_PLAY_URL } from '@/lib/quickStart';

export default function TeamOfYearPanel() {
  const mode = useGameStore((s) => s.mode);
  const seasonYear = useGameStore((s) => s.seasonYear);
  const clubs = useGameStore((s) => s.clubs);
  const allFixtures = useGameStore((s) => s.allFixtures);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const seasonAwardsHistory = useGameStore((s) => s.seasonAwardsHistory);
  const currentWeek = useGameStore((s) => s.currentWeek);

  const [statKey, setStatKey] = useState<StatRankingKey>('goals');
  const [historyYear, setHistoryYear] = useState<number | null>(null);
  const [scope, setScope] = useState<'mundial' | 'mes' | 'liga'>('mundial');
  const [leagueDivision, setLeagueDivision] = useState<Division>('A');

  const stateLike = useMemo(
    () => ({ mode, seasonYear, clubs, allFixtures, playerProfile, managerProfile } as never),
    [mode, seasonYear, clubs, allFixtures, playerProfile, managerProfile],
  );
  const lines = useMemo(() => seasonPlayerLines(stateLike), [stateLike]);
  const current = useMemo(
    () => buildTeamOfYear(stateLike, { lines }),
    [stateLike, lines],
  );

  const history: TeamOfYear[] = useMemo(
    () => (seasonAwardsHistory || [])
      .map((a) => a.teamOfYear)
      .filter((t): t is TeamOfYear => !!t),
    [seasonAwardsHistory],
  );
  const scoped = useMemo(() => {
    if (scope === 'mes') return buildTeamOfMonth(stateLike, currentWeek);
    if (scope === 'liga') return buildLeagueTeamOfYear(stateLike, leagueDivision);
    return current;
  }, [scope, stateLike, currentWeek, leagueDivision, current]);
  const shown = historyYear !== null && scope === 'mundial'
    ? history.find((t) => t.year === historyYear) || current
    : scoped;
  const bestOverall = useMemo(() => bestOfYearOverall(lines, 5), [lines]);
  const ranking = useMemo(() => statRanking(lines, statKey, 10), [lines, statKey]);

  const share = async () => {
    await shareResultText({
      title: `Time do Ano ${shown.year}`,
      text: teamOfYearShareText(shown, QUICK_PLAY_URL),
    });
  };

  return (
    <section className="rounded-3xl border border-border bg-card p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-black flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            {scope === 'mundial' ? `Time do Ano ${shown.year}` : shown.scopeLabel}
            <span className="text-xs font-bold text-muted-foreground">{shown.formation} · peso {shown.weight?.toFixed(2)}</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Os 11 melhores por posição — nota de cada jogo ponderada pelo peso da competição
            {scope === 'liga' ? ` (${DIVISION_LABEL[leagueDivision]}, peso menor que o mundial)` : scope === 'mes' ? ` (${monthOfWeek(currentWeek).label})` : ' até agora'}.
            {shown.userInXi && ' ⭐ Você está no time!'}
            {shown.userInBench && ' Você está no banco do Time do Ano.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {history.length > 0 && (
            <select
              aria-label="Ano do Time do Ano"
              value={historyYear ?? 'atual'}
              onChange={(e) => setHistoryYear(e.target.value === 'atual' ? null : Number(e.target.value))}
              className="min-h-11 rounded-xl border border-border bg-secondary px-3 text-sm font-bold"
            >
              <option value="atual">{seasonYear} (atual)</option>
              {history.map((t) => (
                <option key={t.year} value={t.year}>{t.year}</option>
              ))}
            </select>
          )}
          <button
            onClick={share}
            className="min-h-11 px-4 rounded-xl bg-emerald-600 text-white text-sm font-black flex items-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" /> Compartilhar
          </button>
        </div>
      </div>

      {/* Escopo + hierarquia de prêmios */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {([['mundial', '🌍 Ano (mundial)'], ['mes', '📅 Mês'], ['liga', '🏟️ Liga']] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setScope(key)}
              className={`min-h-11 px-3.5 rounded-xl text-xs font-bold cursor-pointer ${scope === key ? 'bg-amber-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground'}`}
            >
              {label}
            </button>
          ))}
          {scope === 'liga' && (
            <select
              aria-label="Liga do Time do Ano"
              value={leagueDivision}
              onChange={(e) => setLeagueDivision(e.target.value as Division)}
              className="min-h-11 rounded-xl border border-border bg-secondary px-3 text-sm font-bold"
            >
              {DIVISION_TABS.filter((t) => t.id !== 'SELECOES').map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          )}
        </div>
        <ol className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" aria-label="Hierarquia de prêmios">
          {AWARD_HIERARCHY.map((tier) => (
            <li key={tier.tier} className="shrink-0 rounded-xl border border-border bg-secondary/50 px-2.5 py-1.5 text-[10px] font-bold" title={tier.examples}>
              {tier.tier}. {tier.label} <span className="text-amber-500">×{tier.weight.toFixed(2)}</span>
            </li>
          ))}
        </ol>
        <div className="rounded-2xl border border-border overflow-hidden">
          <h3 className="px-3 py-2 bg-secondary/70 text-xs font-black uppercase tracking-wider">⭐ Melhores do ano (geral)</h3>
          <ol className="divide-y divide-border">
            {bestOverall.map((line, i) => (
              <li key={line.playerId} className={`flex items-center justify-between gap-2 px-3 py-2 text-sm ${line.isUser ? 'bg-amber-500/10 font-black' : ''}`}>
                <span className="truncate">{i + 1}. {line.isUser ? '⭐ ' : ''}{line.name}
                  <span className="text-muted-foreground text-xs font-bold"> · {line.position} · {line.clubShortName}</span>
                </span>
                <span className="text-xs font-black shrink-0">nota {line.weightedRating.toFixed(2)} · {line.score} pts</span>
              </li>
            ))}
            {bestOverall.length === 0 && <li className="p-3 text-sm text-muted-foreground">Joga a temporada que o ranking enche.</li>}
          </ol>
        </div>
      </div>

      {/* Campo */}
      <div
        className="relative w-full max-w-xl mx-auto rounded-3xl overflow-hidden border border-emerald-900/40"
        style={{
          aspectRatio: '4 / 5',
          background: 'repeating-linear-gradient(180deg,#14532d 0 56px,#166534 56px 112px)',
        }}
      >
        <div className="absolute inset-3 border-2 border-white/40 rounded-xl pointer-events-none" />
        <div className="absolute left-3 right-3 top-1/2 h-0.5 bg-white/40 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-white/40 pointer-events-none" />
        {shown.xi.map((slot) => (
          <div
            key={`${slot.slot}-${slot.playerId}`}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center w-20 text-center"
            style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
          >
            <div
              className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-[10px] font-black text-white shadow ${
                slot.isUser ? 'border-amber-300 ring-2 ring-amber-300/70' : 'border-white/70'
              }`}
              style={{ background: slot.clubPrimaryColor }}
              title={`${slot.name} · ${slot.clubName}`}
            >
              {slot.clubShortName.slice(0, 3)}
            </div>
            <span className="mt-0.5 px-1 rounded bg-black/55 text-white text-[10px] font-bold leading-tight max-w-full truncate">
              {slot.isUser ? '⭐ ' : ''}{slot.name}
            </span>
            <span className="text-[9px] font-black text-emerald-100/90">{slot.slot} · {slot.overall}</span>
          </div>
        ))}
      </div>

      {/* Banco + técnico */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-secondary/60 border border-border p-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">Banco de reservas</h3>
          <ul className="space-y-1 text-sm">
            {shown.bench.map((b) => (
              <li key={b.playerId} className="flex justify-between gap-2">
                <span className={b.isUser ? 'font-black text-amber-500' : ''}>
                  {b.isUser ? '⭐ ' : ''}{b.name}
                </span>
                <span className="text-muted-foreground text-xs font-bold">{b.position} · {b.clubShortName} · {b.overall}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl bg-secondary/60 border border-border p-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">Técnico do Ano</h3>
          <p className={`text-base font-black ${shown.coach.isUser ? 'text-amber-500' : ''}`}>
            👔 {shown.coach.name}{shown.coach.isUser ? ' ⭐' : ''}
          </p>
          {shown.coach.clubName && <p className="text-xs text-muted-foreground">{shown.coach.clubName}</p>}
          {history.length > 0 && (
            <p className="text-[11px] text-muted-foreground mt-2">
              Histórico: {history.map((t) => t.year).join(' · ')}
            </p>
          )}
        </div>
      </div>

      {/* Rankings por estatística */}
      <div>
        <h3 className="text-sm font-black mb-2">Rankings da temporada</h3>
        <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-1 px-1">
          {STAT_RANKINGS.map((r) => (
            <button
              key={r.key}
              onClick={() => setStatKey(r.key)}
              className={`min-h-11 px-3 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                statKey === r.key ? 'bg-amber-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground'
              }`}
            >
              {r.icon} {r.label}
            </button>
          ))}
        </div>
        <ol className="divide-y divide-border rounded-2xl border border-border overflow-hidden">
          {ranking.length === 0 && (
            <li className="p-3 text-sm text-muted-foreground">Ainda sem registros nesta estatística — joga a temporada que ela enche.</li>
          )}
          {ranking.map((line, i) => (
            <li key={line.playerId} className={`flex items-center justify-between gap-2 px-3 py-2 text-sm ${line.isUser ? 'bg-amber-500/10 font-black' : ''}`}>
              <span className="truncate">
                {i + 1}. {line.isUser ? '⭐ ' : ''}{line.name}
                <span className="text-muted-foreground text-xs font-bold"> · {line.position} · {line.clubShortName}</span>
              </span>
              <span className="font-black">{line.stats[statKey]}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
