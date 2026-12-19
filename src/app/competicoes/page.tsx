'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Division, CompetitionType } from '@/types/game';
import { DIVISION_TABS, DIVISION_COMPETITION, COMPETITION_LABEL } from '@/data/divisionTabs';
import { estadualRows, estadualUfs, leadersBy, LEADER_METRICS } from '@/engine/competitionLeaders';
import {
  allGroupStandings,
  competitionChampion,
  fixtureSideLabel,
  KNOCKOUT_STAGES,
  STAGE_LABEL,
  STATE_CHAMPIONSHIPS,
} from '@/engine/calendar';
import { ClubBadge } from '@/components/game/ClubBadge';
import { AppHeader } from '@/components/layout/AppHeader';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { GuestBanner } from '@/components/layout/GuestBanner';
import { 
  Trophy, 
  TrendingUp, 
  Flame, 
  Medal, 
  ShieldCheck, 
  Users, 
  Calendar,
  ChevronRight
} from 'lucide-react';

export default function CompeticoesPage() {
  const leagues = useGameStore((s) => s.leagues);
  const sub20Tournament = useGameStore((s) => s.sub20Tournament);
  const allFixtures = useGameStore((s) => s.allFixtures || []);
  const topScorers = useGameStore((s) => s.topScorers);
  const clubs = useGameStore((s) => s.clubs);
  const seasonYear = useGameStore((s) => s.seasonYear);
  const currentWeek = useGameStore((s) => s.currentWeek);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const mode = useGameStore((s) => s.mode);

  const userClubIdForTab = mode === 'player' ? playerProfile?.clubId : managerProfile?.clubId;
  const userDivision = (userClubIdForTab ? clubs[userClubIdForTab]?.division : undefined) as Division | undefined;
  const [activeTab, setActiveTab] = useState<Division | 'sub_20' | 'copa' | 'libertadores' | 'estadual'>(() =>
    mode === 'player' && playerProfile?.isYouthTeam ? 'sub_20' : (userDivision ?? 'A'));
  const [estadualUf, setEstadualUf] = useState<string>('BA');
  // Save reidrata depois do mount: quando o clube do usuário aparece,
  // abre na divisão dele uma única vez (sem atropelar clique manual).
  const tabTouched = useRef(false);
  useEffect(() => {
    if (tabTouched.current || !userDivision) return;
    setActiveTab(mode === 'player' && playerProfile?.isYouthTeam ? 'sub_20' : userDivision);
  }, [userDivision, mode, playerProfile?.isYouthTeam]);
  const [subTab, setSubTab] = useState<'tabela' | 'artilharia' | 'mata_mata'>('tabela');

  const userClubId = mode === 'player' ? playerProfile?.clubId : managerProfile?.clubId;

  // Competição ativa para artilharia
  const compKey: CompetitionType =
    activeTab === 'sub_20' ? 'sub_20' :
    activeTab === 'copa' ? 'copa_brasil' :
    activeTab === 'libertadores' ? 'libertadores' :
    activeTab === 'estadual' ? 'estadual' :
    DIVISION_COMPETITION[activeTab];

  const allScorers = topScorers?.[compKey] || [];
  const currentScorers = activeTab === 'estadual' ? estadualRows(allScorers, estadualUf) : allScorers;
  const estadualAvailableUfs = estadualUfs(topScorers?.estadual || []);
  // Libertadores: tabela real derivada dos fixtures de grupo (não há objeto
  // de liga para ela); demais competições de grupos usam o campo group.
  const libertadoresStandings = allGroupStandings(allFixtures, 'libertadores', clubs)
    .flatMap(({ rows }) => rows);
  const rawStandings = activeTab === 'sub_20' ? sub20Tournament?.standings
    : activeTab === 'libertadores' ? libertadoresStandings
    : activeTab === 'copa' || activeTab === 'estadual' ? [] : leagues[activeTab]?.standings;
  // Save antigo pode não ter grupo nas tabelas: só agrupa se o dado existe.
  const isGrouped = ['D', 'EUROPA', 'SELECOES', 'libertadores'].includes(activeTab)
    && (rawStandings || []).some((row) => row.group);
  const activeStandings = isGrouped
    ? [...(rawStandings || [])].sort((a, b) =>
        (a.group || '').localeCompare(b.group || '') ||
        b.points - a.points || b.wins - a.wins ||
        b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor)
    : rawStandings;
  const positionInGroup = new Map<string, number>();
  if (isGrouped) {
    const counters: Record<string, number> = {};
    (activeStandings || []).forEach((row) => {
      const g = row.group || '';
      counters[g] = (counters[g] || 0) + 1;
      positionInGroup.set(row.clubId, counters[g]);
    });
  }

  // Mata-mata visível: Copa, Libertadores, Champions, Seleções e Série D.
  const bracketCompetition: CompetitionType | null =
    activeTab === 'copa' ? 'copa_brasil'
    : activeTab === 'libertadores' ? 'libertadores'
    : activeTab === 'EUROPA' ? 'champions_league'
    : activeTab === 'SELECOES' ? 'selecoes'
    : activeTab === 'D' ? 'serie_d'
    : null;
  const bracketFixtures = bracketCompetition
    ? allFixtures.filter((f) => f.competition === bracketCompetition && f.stage && (KNOCKOUT_STAGES as readonly string[]).includes(f.stage))
    : [];
  const bracketChampion = bracketCompetition
    ? competitionChampion(allFixtures, bracketCompetition)
    : undefined;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-background text-foreground flex flex-col">
      <GuestBanner />
      <AppHeader />

      <div className="flex-1 flex overflow-hidden min-w-0 w-full max-w-full">
        <DesktopSidebar />

        <main className="flex-1 min-w-0 overflow-y-auto px-4 lg:px-8 py-6 pb-24 md:pb-8 max-w-6xl mx-auto w-full space-y-6">
          {/* Header da Página */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h1 className="font-display text-2xl sm:text-3xl font-black text-foreground">
                  Competições Nacionais • {seasonYear}
                </h1>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Classificação oficial, artilharia, mata-mata da Copa do Brasil e torneio de Base Sub-20.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-xl bg-secondary text-secondary-foreground">
              <Calendar className="w-4 h-4 text-emerald-500" />
              <span>Semana {Math.min(currentWeek, 48)} de 48</span>
            </div>
          </div>

          {/* Abas das Competições */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs font-bold">
            {DIVISION_TABS.map((tab) => {
              const div = tab.id;
              const isEuropaOrGlobal = ['EUROPA', 'PL', 'LALIGA', 'MLS', 'SAUDI_PRO'].includes(div);
              const isSelected = activeTab === div;

              return (
                <button
                  key={div}
                  onClick={() => {
                    tabTouched.current = true;
                    setActiveTab(div);
                    setSubTab('tabela');
                  }}
                  className={`py-2 px-3.5 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? isEuropaOrGlobal
                        ? 'bg-amber-400 text-zinc-950 font-black shadow-sm'
                        : 'bg-emerald-500 text-zinc-950 font-black shadow-sm'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            <button
              onClick={() => {
                tabTouched.current = true;
                setActiveTab('sub_20');
                setSubTab('tabela');
              }}
              className={`py-2 px-3.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'sub_20'
                  ? 'bg-emerald-500 text-zinc-950 font-black shadow-sm'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              Base Sub-20 (Copinha)
            </button>

            <button
              onClick={() => {
                tabTouched.current = true;
                setActiveTab('libertadores');
                setSubTab('tabela');
              }}
              className={`py-2 px-3.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'libertadores'
                  ? 'bg-amber-500 text-zinc-950 font-black shadow-sm'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              🏆 Libertadores
            </button>

            <button
              onClick={() => {
                tabTouched.current = true;
                setActiveTab('copa');
                setSubTab('mata_mata');
              }}
              className={`py-2 px-3.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'copa'
                  ? 'bg-amber-500 text-zinc-950 font-black shadow-sm'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              Copa do Brasil
            </button>

            <button
              onClick={() => {
                tabTouched.current = true;
                setActiveTab('estadual');
                setSubTab('artilharia');
              }}
              className={`py-2 px-3.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'estadual'
                  ? 'bg-amber-500 text-zinc-950 font-black shadow-sm'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              🏟️ Estaduais
            </button>
          </div>

          {/* Sub-Abas: Tabela vs Artilharia */}
          {(
            <div className="flex items-center gap-3 border-b border-border/60 pb-2 text-xs font-bold">
              {activeTab !== 'copa' && activeTab !== 'estadual' && (
              <button
                onClick={() => setSubTab('tabela')}
                className={`pb-1 transition-colors cursor-pointer ${
                  subTab === 'tabela'
                    ? 'text-emerald-500 border-b-2 border-emerald-500 font-extrabold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Tabela de Pontos
              </button>
              )}
              <button
                onClick={() => setSubTab('artilharia')}
                className={`pb-1 transition-colors cursor-pointer ${
                  subTab === 'artilharia'
                    ? 'text-emerald-500 border-b-2 border-emerald-500 font-extrabold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Artilharia, Assistências & Chances
              </button>
              {bracketCompetition && (
                <button
                  onClick={() => setSubTab('mata_mata')}
                  className={`pb-1 transition-colors cursor-pointer ${
                    subTab === 'mata_mata'
                      ? 'text-emerald-500 border-b-2 border-emerald-500 font-extrabold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Mata-mata
                </button>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* TABELA DE PONTOS CORRIDOS (Séries A, B, C, D ou Sub-20) */}
          {/* ============================================================ */}
          {subTab === 'tabela' && activeTab !== 'copa' && activeTab !== 'estadual' && (
            <div className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-xl font-black text-foreground">
                    {activeTab === 'sub_20' ? sub20Tournament?.name : activeTab === 'libertadores' ? '🏆 Libertadores (32 clubes)' : leagues[activeTab]?.name}
                  </h3>
                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-0.5">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      {isGrouped
                        ? (activeTab === 'SELECOES' ? '1ºs, 2ºs e 8 melhores 3ºs avançam ao mata-mata' : '2 primeiros de cada grupo avançam ao mata-mata')
                        : ['A', 'PL', 'LALIGA', 'SERIE_A_ITA', 'BUNDESLIGA', 'LIGUE_1'].includes(activeTab)
                        ? 'G4 (Continental / Título)'
                        : activeTab === 'sub_20'
                        ? 'G4 (Mata-Mata / Semifinais)'
                        : activeTab === 'MLS' || activeTab === 'SAUDI_PRO'
                        ? 'G4 (Playoffs / Título)'
                        : 'G4 (Acesso)'}
                    </span>
                    {['A', 'B', 'C', 'PL', 'LALIGA', 'SERIE_A_ITA', 'BUNDESLIGA', 'LIGUE_1'].includes(activeTab) && (
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-destructive" />
                        Z4 (Rebaixamento)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-2 text-center">#</th>
                      {isGrouped && <th className="py-2.5 px-2 text-center">Grupo</th>}
                      <th className="py-2.5 px-3">Clube</th>
                      <th className="py-2.5 px-2 text-center font-black">P</th>
                      <th className="py-2.5 px-2 text-center">J</th>
                      <th className="py-2.5 px-2 text-center">V</th>
                      <th className="py-2.5 px-2 text-center">E</th>
                      <th className="py-2.5 px-2 text-center">D</th>
                      <th className="py-2.5 px-2 text-center">GP</th>
                      <th className="py-2.5 px-2 text-center">GC</th>
                      <th className="py-2.5 px-2 text-center">SG</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {activeStandings?.map((team, idx) => {
                      const isMyTeam = team.clubId === userClubId;
                      const isG4 = isGrouped ? (positionInGroup.get(team.clubId) || 99) <= 2 : idx < 4;
                      const totalTeams = activeStandings?.length || 20;
                      const isZ4 = ['A', 'B', 'C', 'PL', 'LALIGA', 'SERIE_A_ITA', 'BUNDESLIGA', 'LIGUE_1'].includes(activeTab) && idx >= totalTeams - 4;

                      return (
                        <tr
                          key={team.clubId}
                          className={`transition-colors ${
                            isMyTeam 
                              ? 'bg-emerald-500/15 font-bold' 
                              : isG4 
                              ? 'bg-emerald-500/5 hover:bg-emerald-500/10' 
                              : isZ4 
                              ? 'bg-destructive/5 hover:bg-destructive/10' 
                              : 'hover:bg-secondary/40'
                          }`}
                        >
                          <td className="py-2.5 px-2 text-center font-mono font-bold">
                            <span
                              className={`inline-block w-5 h-5 rounded-full leading-5 text-[10px] text-center ${
                                isG4 ? 'bg-emerald-500 text-zinc-950 font-black' : isZ4 ? 'bg-destructive text-white font-bold' : 'text-muted-foreground'
                              }`}
                            >
                              {isGrouped ? positionInGroup.get(team.clubId) : idx + 1}
                            </span>
                          </td>
                          {isGrouped && (
                            <td className="py-2.5 px-2 text-center font-mono font-bold text-muted-foreground">{team.group}</td>
                          )}
                          <td className="py-2.5 px-3 flex items-center gap-2">
                            <ClubBadge
                              primaryColor={team.primaryColor}
                              secondaryColor="#ffffff"
                              shortName={team.shortName}
                              size="sm"
                            />
                            <span className="truncate max-w-[130px] sm:max-w-none text-foreground font-bold">
                              {team.clubName}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono font-black text-foreground">
                            {team.points}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">{team.played}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">{team.wins}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">{team.draws}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">{team.losses}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">{team.goalsFor}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">{team.goalsAgainst}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">{team.goalDifference}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* ARTILHARIA E LÍDERES DE ASSISTÊNCIA */}
          {/* ============================================================ */}
          {subTab === 'artilharia' && (
            <div className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-sm space-y-5">
              <div>
                <h3 className="font-display text-xl font-black text-foreground flex items-center gap-2">
                  <Medal className="w-5 h-5 text-amber-500" />
                  Líderes · {activeTab === 'estadual'
                    ? (STATE_CHAMPIONSHIPS.find((st) => st.uf === estadualUf)?.name || 'Estadual')
                    : COMPETITION_LABEL[compKey] || compKey}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Quem fez mais gol, quem deu mais assistência e quem criou mais chance nesta competição.
                </p>
              </div>

              {activeTab === 'estadual' && (
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {STATE_CHAMPIONSHIPS.filter((st) => st.clubIds.length >= 2).map((st) => (
                    <button
                      key={st.uf}
                      onClick={() => setEstadualUf(st.uf)}
                      className={`min-h-11 px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        estadualUf === st.uf ? 'bg-amber-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      {st.name}{estadualAvailableUfs.includes(st.uf) ? '' : ' ·'}
                    </button>
                  ))}
                </div>
              )}

              {currentScorers.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Nenhum gol registrado nesta competição ainda. Avance semanas para simular os jogos!
                </div>
              ) : (
                <div className="grid md:grid-cols-3 gap-4">
                  {LEADER_METRICS.map((metric) => {
                    const rows = leadersBy(currentScorers, metric.key, 10);
                    return (
                      <div key={metric.key} className="rounded-2xl border border-border overflow-hidden">
                        <h4 className="px-3 py-2.5 bg-secondary/70 text-xs font-black uppercase tracking-wider">
                          {metric.key === 'goals' ? '⚽' : metric.key === 'assists' ? '👟' : '🪄'} {metric.label}
                        </h4>
                        {rows.length === 0 ? (
                          <p className="p-3 text-xs text-muted-foreground">Sem registro ainda.</p>
                        ) : (
                          <ol className="divide-y divide-border">
                            {rows.map((row, i) => (
                              <li key={row.playerId} className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${row.playerId === playerProfile?.id ? 'bg-amber-500/10 font-black' : ''}`}>
                                <span className="truncate">
                                  <span className="font-mono font-bold text-muted-foreground">{i + 1}.</span>{' '}
                                  {row.playerId === playerProfile?.id ? '⭐ ' : ''}{row.playerName}
                                  <span className="text-muted-foreground font-semibold"> · {row.clubName}</span>
                                </span>
                                <span className="font-mono font-black text-emerald-500 text-sm shrink-0">
                                  {row[metric.key] ?? 0}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* CHAVEAMENTO (MATA-MATA) — Copa, continentais, Seleções, Série D */}
          {/* ============================================================ */}
          {bracketCompetition && bracketFixtures.length > 0 && (activeTab === 'copa' || subTab === 'mata_mata') && (
            <div className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-xl font-black text-foreground flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-500" />
                    {activeTab === 'copa' ? 'Copa do Brasil' : activeTab === 'libertadores' ? 'Libertadores' : activeTab === 'EUROPA' ? 'Champions League' : activeTab === 'SELECOES' ? 'Mundial de Seleções' : 'Série D'} • Mata-mata
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Chaveamento vivo: as vagas são preenchidas pelos vencedores reais de cada fase.
                  </p>
                  {bracketChampion && clubs[bracketChampion.winnerId] && (
                    <p className="text-sm font-black text-amber-500 mt-1">
                      🏆 Campeão: {clubs[bracketChampion.winnerId].name}
                    </p>
                  )}
                </div>
              </div>

              {KNOCKOUT_STAGES.map((stage) => {
                const stageFixtures = bracketFixtures
                  .filter((f) => f.stage === stage)
                  .sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));
                if (stageFixtures.length === 0) return null;
                const weeks = [...new Set(stageFixtures.map((f) => f.week))].sort((a, b) => a - b);
                return (
                  <div key={stage} className="space-y-3">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-500 block">
                      {STAGE_LABEL[stage]} (Semana{weeks.length > 1 ? 's' : ''} {weeks.join(' e ')})
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {stageFixtures.map((fixture) => {
                        const home = clubs[fixture.homeClubId];
                        const away = clubs[fixture.awayClubId];
                        return (
                          <div
                            key={fixture.id}
                            className="p-3.5 rounded-xl bg-secondary/60 border border-border text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-1 truncate">
                                <ClubBadge
                                  primaryColor={home?.primaryColor || '#10b981'}
                                  secondaryColor={home?.secondaryColor || '#ffffff'}
                                  shortName={home?.shortName || '???'}
                                  size="sm"
                                />
                                <span className={`font-bold truncate ${fixture.winnerClubId === fixture.homeClubId ? 'text-emerald-500' : 'text-foreground'}`}>
                                  {fixtureSideLabel(fixture, 'home', clubs)}
                                </span>
                              </div>
                              <div className="px-3 py-1 rounded bg-card border border-border font-mono font-black text-sm shrink-0">
                                {fixture.isPlayed ? `${fixture.homeGoals} x ${fixture.awayGoals}` : 'vs'}
                              </div>
                              <div className="flex items-center justify-end gap-2 flex-1 truncate text-right">
                                <span className={`font-bold truncate ${fixture.winnerClubId === fixture.awayClubId ? 'text-emerald-500' : 'text-foreground'}`}>
                                  {fixtureSideLabel(fixture, 'away', clubs)}
                                </span>
                                <ClubBadge
                                  primaryColor={away?.primaryColor || '#0284c7'}
                                  secondaryColor={away?.secondaryColor || '#ffffff'}
                                  shortName={away?.shortName || '???'}
                                  size="sm"
                                />
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                              <span>Semana {fixture.week}{fixture.leg ? ` • ${fixture.leg === 1 ? 'Ida' : 'Volta'}` : ''}</span>
                              {fixture.decidedOnPenalties && fixture.winnerClubId && (
                                <span className="text-amber-500 font-bold">
                                  {clubs[fixture.winnerClubId]?.name} venceu nos pênaltis
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
