'use client';

// Modo Lendas: separado da carreira. Time dos sonhos com as cartas de lenda
// desbloqueadas pelo legado, prancheta com formação e torneio curto contra
// os maiores times/seleções da história. Estado próprio no aparelho —
// não toca save, semana nem tabela da carreira.

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Crown, Play, RotateCcw, Share2, Sparkles, Trophy, Users } from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { GuestBanner } from '@/components/layout/GuestBanner';
import { HelpTip } from '@/components/layout/HelpTip';
import { useGameStore } from '@/store/gameStore';
import type { TacticalFormation } from '@/types/game';
import { LEGEND_CARDS, LEGEND_RARITY_LABEL } from '@/engine/achievements';
import { ALL_FORMATIONS, FORMATION_LABEL } from '@/engine/formationEngine';
import {
  LEGEND_TEAMS,
  createLegendTournament,
  dreamTeamSquad,
  legendTeamSquad,
  playNextLegendMatch,
  type LegendSquad,
  type LegendTournament,
} from '@/engine/legendsMode';
import { legendsDivisionForTitles, legendsTitlesToNextDivision } from '@/engine/modosLoop';

const STORAGE_KEY = 'bnr_legends_mode_v1';
const ROUND_LABEL = { quartas: 'Quartas de final', semi: 'Semifinal', final: 'Final' } as const;

interface LegendsState {
  formation: TacticalFormation;
  picks: string[] | null;
  tournament: LegendTournament | null;
  titles: number;
}

/** Nome curto pra prancheta caber no celular sem cortar no meio. */
function shortName(name: string): string {
  if (name === 'Abedi Pelé') return 'Abedi';
  if (name === 'Cha Bum-kun') return 'Cha';
  const parts = name.split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  return last.length <= 10 ? last : parts[0];
}

/** Coordenadas da prancheta a partir das linhas da formação (ex.: 4-2-3-1). */
function pitchCoords(formation: TacticalFormation): { x: number; y: number }[] {
  const lines = [1, ...formation.split('-').map(Number)];
  const coords: { x: number; y: number }[] = [];
  lines.forEach((count, lineIndex) => {
    const y = 92 - (lineIndex / (lines.length - 1)) * 78;
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? 50 : 14 + (i / (count - 1)) * 72;
      coords.push({ x, y });
    }
  });
  return coords;
}

export default function LendasPage() {
  const unlockedIdsRaw = useGameStore((s) => s.unlockedLegendCardIds);
  const unlockedIds = useMemo(() => unlockedIdsRaw || [], [unlockedIdsRaw]);
  const [state, setState] = useState<LegendsState>({
    formation: '4-3-3',
    picks: null,
    tournament: null,
    titles: 0,
  });
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) setState((prev) => ({ ...prev, ...(JSON.parse(saved) as LegendsState) }));
      } catch { /* estado novo */ }
      setHydrated(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch { /* sem espaço: segue em memória */ }
  }, [state, hydrated]);

  const dream = useMemo(
    () => dreamTeamSquad({ unlockedIds, formation: state.formation, picks: state.picks || undefined }),
    [unlockedIds, state.formation, state.picks],
  );
  const division = legendsDivisionForTitles(state.titles);
  const titlesToNext = legendsTitlesToNextDivision(state.titles);
  const squads = useMemo(() => {
    const map = new Map<string, LegendSquad>([[dream.id, dream]]);
    for (const def of LEGEND_TEAMS) {
      const squad = legendTeamSquad(def);
      // Escada: cada divisão deixa os gigantes mais fortes de verdade.
      map.set(def.id, division.opponentBoost > 0
        ? { ...squad, attack: squad.attack + division.opponentBoost, defense: squad.defense + division.opponentBoost, strength: Number((squad.strength + division.opponentBoost).toFixed(1)) }
        : squad);
    }
    return map;
  }, [dream, division.opponentBoost]);

  const guests = dream.players.filter((p) => p.guest).length;
  const coords = pitchCoords(state.formation);
  const tournament = state.tournament;
  const nextMatch = tournament?.matches.find((m) => !m.result);
  const champion = tournament?.championId ? squads.get(tournament.championId) : undefined;

  const startTournament = () => {
    setState((prev) => ({ ...prev, tournament: createLegendTournament(dream.id) }));
  };

  const playNext = () => {
    if (!tournament) return;
    const updated = playNextLegendMatch(tournament, squads);
    const justWon = updated.championId === dream.id && tournament.championId !== dream.id;
    setState((prev) => ({
      ...prev,
      tournament: updated,
      titles: prev.titles + (justWon ? 1 : 0),
    }));
  };

  const swapSlot = (cardId: string) => {
    if (selectedSlot === null) return;
    const currentIds = dream.players.map((p) => p.card.id);
    const existingIndex = currentIds.indexOf(cardId);
    if (existingIndex >= 0 && existingIndex !== selectedSlot) {
      [currentIds[selectedSlot], currentIds[existingIndex]] = [currentIds[existingIndex], currentIds[selectedSlot]];
    } else {
      currentIds[selectedSlot] = cardId;
    }
    setState((prev) => ({ ...prev, picks: currentIds, tournament: null }));
    setSelectedSlot(null);
  };

  const bench = LEGEND_CARDS
    .filter((c) => unlockedIds.includes(c.id) && !dream.players.some((p) => p.card.id === c.id))
    .sort((a, b) => b.rating - a.rating);

  const shareText = champion
    ? `🏆 ${champion.name} campeão do Modo Lendas no Bola na Rede! Meu time dos sonhos tem força ${dream.strength}. Joga aqui: https://bolanarede.davirian.live/lendas`
    : `⚽ Montei meu time dos sonhos com lendas (força ${dream.strength}) no Bola na Rede. Joga aqui: https://bolanarede.davirian.live/lendas`;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <AppHeader />
      <GuestBanner />
      <div className="flex-1 max-w-7xl w-full min-w-0 mx-auto flex flex-col md:flex-row pb-24 md:pb-8">
        <DesktopSidebar />
        <main className="flex-1 min-w-0 px-3 sm:px-5 py-4 space-y-4">
          <header className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-black flex items-center gap-2">
                <Crown className="w-6 h-6 text-amber-400" /> Modo Lendas
              </h1>
              <HelpTip
                id="lendas"
                title="Como jogar o Modo Lendas"
                lines={[
                  'Monte o XI com as cartas que você já desbloqueou; sem carta, entram convidados pra você jogar desde o dia 1.',
                  'Comece o torneio contra times históricos: vencer sobe tua divisão na escada (gigantes ficam mais fortes).',
                  'Cartas novas liberam com legado da carreira (títulos, prêmios e recordes) — carreira elite coleciona mais rápido.',
                  'É separado da carreira: perder aqui não mexe no teu save.',
                ]}
              />
            </div>
            <p className="text-sm text-zinc-400">
              Time dos sonhos com tuas cartas desbloqueadas ({unlockedIds.length}/{LEGEND_CARDS.length})
              contra os maiores times da história. Separado da carreira: aqui a lenda joga de verdade.
            </p>
            <p className="text-xs font-bold text-amber-300">
              🪜 {division.label}
              {division.opponentBoost > 0 ? ` · gigantes +${String(division.opponentBoost).replace('.', ',')} de força` : ''}
              {titlesToNext !== null
                ? ` · ${titlesToNext === 1 ? 'falta 1 título' : `faltam ${titlesToNext} títulos`} pra subir de divisão`
                : ' · topo da escada'}
              {state.titles > 0 ? ` · 🏆 ${state.titles} título${state.titles > 1 ? 's' : ''} neste aparelho` : ''}
            </p>
          </header>

          {/* Prancheta */}
          <section aria-label="Prancheta do time dos sonhos" className="rounded-3xl border border-border bg-card/60 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-black flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" /> {dream.name}
                <span className="text-xs font-bold text-emerald-300">força {dream.strength}</span>
              </h2>
              <button
                type="button"
                onClick={() => { setState((p) => ({ ...p, picks: null, tournament: null })); setSelectedSlot(null); }}
                className="text-xs font-bold rounded-full bg-secondary px-3 py-1.5 active:scale-95 transition"
              >
                <Sparkles className="w-3.5 h-3.5 inline mr-1" /> Montar melhor XI
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Formação">
              {ALL_FORMATIONS.map((formation) => (
                <button
                  key={formation}
                  type="button"
                  role="tab"
                  aria-selected={state.formation === formation}
                  title={FORMATION_LABEL[formation]}
                  onClick={() => { setState((p) => ({ ...p, formation, tournament: null })); setSelectedSlot(null); }}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-black transition active:scale-95 ${
                    state.formation === formation ? 'bg-emerald-500 text-zinc-950' : 'bg-secondary text-zinc-300'
                  }`}
                >
                  {formation}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-400">{FORMATION_LABEL[state.formation]} · toca numa vaga pra trocar quem joga ali</p>

            <div className="relative w-full aspect-[4/5] max-h-[520px] rounded-2xl overflow-hidden bg-gradient-to-b from-emerald-900 via-emerald-800 to-emerald-900 border border-emerald-700/60">
              <div className="absolute inset-x-4 top-1/2 h-px bg-white/25" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/25" />
              <div className="absolute left-1/2 top-0 -translate-x-1/2 w-40 h-14 border border-t-0 border-white/25" />
              <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-40 h-14 border border-b-0 border-white/25" />
              {dream.players.map((player, index) => {
                const coord = coords[index] || { x: 50, y: 50 };
                const selected = selectedSlot === index;
                return (
                  <button
                    key={`${player.role}-${index}`}
                    type="button"
                    onClick={() => setSelectedSlot(selected ? null : index)}
                    aria-label={`${player.role}: ${player.card.name}, OVR ${player.effectiveRating}${player.guest ? ', convidado' : ''}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center w-[19%] max-w-[84px] group"
                    style={{ left: `${coord.x}%`, top: `${coord.y}%` }}
                  >
                    <span className={`flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[11px] font-black border-2 shadow-lg transition group-active:scale-95 ${
                      selected
                        ? 'bg-amber-400 text-zinc-950 border-amber-200'
                        : player.guest
                          ? 'bg-zinc-700 text-zinc-200 border-zinc-500'
                          : 'bg-zinc-950 text-amber-300 border-amber-400/80'
                    }`}>
                      {player.effectiveRating}
                    </span>
                    <span className="mt-0.5 px-1 rounded bg-black/55 text-[9px] sm:text-[10px] font-bold leading-tight text-center max-w-full truncate">
                      {shortName(player.card.name)}
                    </span>
                    <span className="text-[8px] font-black text-emerald-200/90">
                      {player.role}{player.guest ? ' · convidado' : ''}{player.penalty > 0 ? ` · -${player.penalty}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            {guests > 0 && (
              <p className="text-xs text-zinc-400">
                {guests} {guests === 1 ? 'convidado completa' : 'convidados completam'} o XI porque ainda faltam cartas.
                Joga a carreira, junta legado e a lenda de verdade toma o lugar.
              </p>
            )}

            {selectedSlot !== null && (
              <div className="rounded-2xl bg-secondary/40 border border-border p-2.5 space-y-2">
                <p className="text-xs font-black">
                  Vaga {dream.players[selectedSlot]?.role} — {dream.players[selectedSlot]?.card.name}. Trocar por:
                </p>
                {bench.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    Nenhuma carta desbloqueada no banco. Desbloqueia mais lendas jogando a carreira.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {bench.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => swapSlot(card.id)}
                        className="rounded-full bg-zinc-900 border border-amber-400/40 px-2.5 py-1.5 text-[11px] font-bold active:scale-95 transition"
                      >
                        {card.name} · {card.position} · {card.rating} · {LEGEND_RARITY_LABEL[card.rarity]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Torneio */}
          <section aria-label="Torneio das lendas" className="rounded-3xl border border-border bg-card/60 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-black flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" /> Torneio das Lendas
              </h2>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold rounded-full bg-secondary px-3 py-1.5 active:scale-95 transition"
              >
                <Share2 className="w-3.5 h-3.5 inline mr-1" /> Compartilhar
              </a>
            </div>
            <p className="text-xs text-zinc-400">
              Quartas, semi e final contra Brasil 1970, Santos de Pelé, Barcelona de Guardiola,
              Real Galácticos e outros gigantes. Empate decide nos pênaltis.
            </p>

            {!tournament && (
              <button
                type="button"
                onClick={startTournament}
                className="w-full min-h-12 rounded-2xl bg-emerald-500 text-zinc-950 font-black text-base active:scale-[0.98] transition"
              >
                <Play className="w-5 h-5 inline mr-1" /> Começar torneio
              </button>
            )}

            {tournament && (
              <div className="space-y-2">
                {(['quartas', 'semi', 'final'] as const).map((round) => {
                  const roundMatches = tournament.matches.filter((m) => m.round === round);
                  if (!roundMatches.length) return null;
                  return (
                    <div key={round} className="space-y-1.5">
                      <h3 className="text-[11px] font-black uppercase tracking-wide text-zinc-400">{ROUND_LABEL[round]}</h3>
                      {roundMatches.map((match, index) => {
                        const home = squads.get(match.homeId);
                        const away = squads.get(match.awayId);
                        const mine = match.homeId === dream.id || match.awayId === dream.id;
                        const result = match.result;
                        return (
                          <div
                            key={`${round}-${index}`}
                            className={`rounded-2xl border p-2.5 ${mine ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-border bg-secondary/30'}`}
                          >
                            <div className="flex items-center justify-between gap-2 text-sm font-bold">
                              <span className="min-w-0 truncate">{home?.name} <span className="text-[10px] text-zinc-400">({home?.strength})</span></span>
                              <span className="shrink-0 font-black">
                                {result ? `${result.homeGoals} × ${result.awayGoals}` : '×'}
                              </span>
                              <span className="min-w-0 truncate text-right">{away?.name} <span className="text-[10px] text-zinc-400">({away?.strength})</span></span>
                            </div>
                            <p className="text-[10px] text-zinc-400 mt-0.5">
                              {home?.coach.name} ({home?.formation}) × {away?.coach.name} ({away?.formation})
                              {result?.penalties && ` · pênaltis ${result.penalties.home} × ${result.penalties.away}`}
                            </p>
                            {result && result.goals.length > 0 && (
                              <p className="text-[11px] text-zinc-300 mt-1 leading-relaxed">
                                {result.goals.map((goal) => `${goal.minute}' ${goal.scorer}${goal.assist ? ` (assist. ${goal.assist})` : ''}`).join(' · ')}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}

                {champion ? (
                  <div className="rounded-2xl bg-amber-400/15 border border-amber-400/50 p-3 text-center space-y-2">
                    <p className="font-black text-amber-200">
                      🏆 {champion.name} campeão{champion.id === dream.id ? ' — teu time dos sonhos fez história!' : ''}
                    </p>
                    <button
                      type="button"
                      onClick={startTournament}
                      className="min-h-11 px-5 rounded-2xl bg-amber-400 text-zinc-950 font-black active:scale-95 transition"
                    >
                      <RotateCcw className="w-4 h-4 inline mr-1" /> Novo torneio
                    </button>
                  </div>
                ) : (
                  nextMatch && (
                    <button
                      type="button"
                      onClick={playNext}
                      className="w-full min-h-12 rounded-2xl bg-emerald-500 text-zinc-950 font-black text-base active:scale-[0.98] transition"
                    >
                      <Play className="w-5 h-5 inline mr-1" />
                      Jogar {ROUND_LABEL[nextMatch.round].toLowerCase()}: {squads.get(nextMatch.homeId)?.name} × {squads.get(nextMatch.awayId)?.name}
                    </button>
                  )
                )}
              </div>
            )}
          </section>

          {/* Gigantes */}
          <section aria-label="Times lendários" className="rounded-3xl border border-border bg-card/60 p-3 space-y-2">
            <h2 className="font-black">Os gigantes que tu vais enfrentar</h2>
            <div className="grid sm:grid-cols-2 gap-2">
              {LEGEND_TEAMS.map((def) => {
                const squad = squads.get(def.id)!;
                return (
                  <article key={def.id} className="rounded-2xl bg-secondary/30 border border-border p-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-black text-sm">{def.name}</h3>
                      <span className="text-xs font-black text-amber-300">{squad.strength}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400">{def.era}</p>
                    <p className="text-[11px] text-zinc-300 mt-1">
                      Técnico: {def.coach.name} ({def.coach.rating}) · {def.formation} · {def.coach.style}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      {squad.players.map((p) => p.card.name).join(' · ')}
                    </p>
                  </article>
                );
              })}
            </div>
            <p className="text-[11px] text-zinc-500">
              Cartas desbloqueiam jogando a carreira — nunca comprando.{' '}
              <Link href="/dashboard" className="underline font-bold text-zinc-300">Voltar pra carreira</Link>
            </p>
          </section>
        </main>
      </div>
      <MobileBottomNav />
    </div>
  );
}
