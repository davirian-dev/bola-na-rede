'use client';

// Estatísticas do nosso jogador: temporada/carreira/clube/seleção/competição,
// gráfico de evolução do overall, comparação com a posição na liga,
// recordes de distância e mapa de calor de chute/passe.

import { useMemo } from 'react';
import { useGameStore } from '@/store/gameStore';
import { buildPlayerStats } from '@/engine/playerStats';
import { packFor } from '@/engine/positionPacks';

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-secondary/60 border border-border p-2.5 text-center">
      <span className="block text-lg font-black">{value}</span>
      <span className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wide">{label}</span>
    </div>
  );
}

function Heatmap({ title, zones }: { title: string; zones: number[] }) {
  const max = Math.max(1, ...zones);
  return (
    <div>
      <p className="text-[11px] font-black uppercase tracking-wide text-muted-foreground mb-1">{title}</p>
      <div className="grid grid-cols-3 gap-1 w-36" role="img" aria-label={title}>
        {zones.map((value, i) => (
          <div
            key={i}
            className="h-9 rounded-md flex items-center justify-center text-[11px] font-black text-white"
            style={{ background: `rgba(220,38,38,${0.12 + (value / max) * 0.85})` }}
          >
            {value || ''}
          </div>
        ))}
      </div>
      <p className="text-[9px] text-muted-foreground mt-0.5">esq · centro · dir / alto · baixo</p>
    </div>
  );
}

export default function PlayerStatsPanel() {
  const mode = useGameStore((s) => s.mode);
  const seasonYear = useGameStore((s) => s.seasonYear);
  const currentWeek = useGameStore((s) => s.currentWeek);
  const clubs = useGameStore((s) => s.clubs);
  const allFixtures = useGameStore((s) => s.allFixtures);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const trophies = useGameStore((s) => s.trophies);

  const stats = useMemo(
    () => buildPlayerStats({ mode, seasonYear, currentWeek, clubs, allFixtures, playerProfile, trophies } as never),
    [mode, seasonYear, currentWeek, clubs, allFixtures, playerProfile, trophies],
  );
  if (!stats || !playerProfile) return null;

  const pack = packFor(playerProfile.position);
  const records = playerProfile.momentRecords;
  const evo = stats.evolution;
  const minOvr = Math.min(...evo.map((e) => e.overall)) - 2;
  const maxOvr = Math.max(...evo.map((e) => e.overall)) + 2;
  const points = evo.map((e, i) => {
    const x = evo.length === 1 ? 50 : (i / (evo.length - 1)) * 100;
    const y = 100 - ((e.overall - minOvr) / Math.max(1, maxOvr - minOvr)) * 100;
    return `${x},${y}`;
  }).join(' ');

  return (
    <section className="rounded-3xl border border-border bg-card p-4 sm:p-6 space-y-5">
      <div>
        <h2 className="font-display text-xl font-black">📊 Estatísticas do jogador</h2>
        <p className="text-xs text-muted-foreground">
          {pack.icon} {pack.label} · {stats.club.name}
          {stats.injury.injured ? ` · 🤕 Lesionado (${stats.injury.weeks} semana(s))` : ' · ✅ Sem lesão'}
        </p>
      </div>

      <div>
        <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">Temporada {seasonYear}</h3>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          <Stat label="Jogos" value={stats.season.matches} />
          <Stat label="Minutos (est.)" value={stats.season.minutesEstimate} />
          <Stat label="Gols" value={stats.season.goals} />
          <Stat label="Assistências" value={stats.season.assists} />
          <Stat label="Nota média" value={stats.season.averageRating.toFixed(1)} />
          <Stat label="MVP" value={stats.season.mvps} />
          <Stat label="Desarmes" value={stats.season.positionStats.tackles} />
          <Stat label="Defesas" value={stats.season.positionStats.saves} />
          <Stat label="Passes-chave" value={stats.season.positionStats.keyPasses} />
          <Stat label="Interceptações" value={stats.season.positionStats.interceptions} />
          <Stat label="Clean sheets" value={stats.season.positionStats.cleanSheets} />
          <Stat label="Cartões 🟨/🟥" value={`${stats.season.yellowCards}/${stats.season.redCards}`} />
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 text-sm">
        <div className="rounded-2xl bg-secondary/60 border border-border p-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-1">Carreira</h3>
          <p>{stats.career.matches} jogos · {stats.career.goals} gols · {stats.career.assists} assistências</p>
          <p>{stats.career.cleanSheets} clean sheets · nota {stats.career.averageRating.toFixed(1)} · {stats.career.titles} título(s)</p>
        </div>
        <div className="rounded-2xl bg-secondary/60 border border-border p-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-1">Clube</h3>
          <p className="font-bold">{stats.club.name}</p>
          <p>{stats.club.matches} jogos · {stats.club.goals} gols · {stats.club.assists} assistências</p>
        </div>
        <div className="rounded-2xl bg-secondary/60 border border-border p-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-1">Seleção</h3>
          <p>{stats.nationalTeam.caps} jogo(s) · {stats.nationalTeam.goals} gols · {stats.nationalTeam.assists} assistências</p>
          <p>{stats.nationalTeam.calledUp ? '🇧🇷 Convocado atualmente' : 'Sem convocação atual'}
            {stats.nationalTeam.trophies.length > 0 ? ` · 🏆 ${stats.nationalTeam.trophies.join(', ')}` : ''}</p>
        </div>
      </div>

      {stats.byCompetition.length > 0 && (
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">Por competição</h3>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary text-muted-foreground uppercase">
                <tr>
                  <th className="py-2 px-3">Competição</th><th className="py-2 px-2 text-center">Jogos</th>
                  <th className="py-2 px-2 text-center">Gols</th><th className="py-2 px-2 text-center">Assist.</th>
                  <th className="py-2 px-2 text-center">Nota</th><th className="py-2 px-3 text-center">MVP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stats.byCompetition.map((line) => (
                  <tr key={line.competition}>
                    <td className="py-2 px-3 font-bold">{line.label}</td>
                    <td className="py-2 px-2 text-center">{line.matches}</td>
                    <td className="py-2 px-2 text-center font-black">{line.goals}</td>
                    <td className="py-2 px-2 text-center">{line.assists}</td>
                    <td className="py-2 px-2 text-center">{line.averageRating ? line.averageRating.toFixed(1) : '—'}</td>
                    <td className="py-2 px-3 text-center">{line.mvps}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">
            Evolução do overall ({evo[0]?.overall} → {evo[evo.length - 1]?.overall})
          </h3>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-28 rounded-2xl bg-secondary/60 border border-border" role="img" aria-label="Gráfico de evolução do overall">
            <polyline points={points} fill="none" stroke="#10b981" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="text-[10px] text-muted-foreground mt-1">{evo[0]?.label} até {evo[evo.length - 1]?.label} · gravado semana a semana</p>
        </div>
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">Comparação na posição</h3>
          {stats.positionComparison ? (
            <div className="rounded-2xl bg-secondary/60 border border-border p-3 text-sm space-y-1">
              <p>Você é o <strong>#{stats.positionComparison.rank}</strong> de {stats.positionComparison.total} {stats.positionComparison.positionLabel.toLowerCase()}s da liga
                (top {100 - stats.positionComparison.percentile + 1}%).</p>
              <p className="text-muted-foreground">Líder: {stats.positionComparison.leaderName} ({stats.positionComparison.leaderScore} pts) · Você: {stats.positionComparison.userScore} pts</p>
              <div className="h-2.5 rounded-full bg-background overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${stats.positionComparison.percentile}%` }} />
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Joga algumas partidas pra entrar na comparação da posição.</p>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">Recordes de distância</h3>
        {records ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <Stat label="Gol mais longe" value={`${records.longestGoalM}m`} />
              <Stat label="Passe/assist. mais longe" value={`${records.longestPassM}m`} />
              <Stat label="Chute mais forte" value={`${records.hardestShotKmh} km/h`} />
              <Stat label="Sequência de dribles" value={`x${Math.max(records.bestDribbleChain, playerProfile.freestyle?.bestChain || 0)}`} />
              <Stat label="Gols de 25m+" value={records.distanceGoals} />
            </div>
            {records.distanceGoals > 0 && (
              <p className="text-xs font-black text-amber-500">🏅 Prêmio Gol de Longe desbloqueado ({records.distanceGoals} gol(s) de 25m ou mais)</p>
            )}
            <div className="flex flex-wrap gap-6">
              <Heatmap title="Mapa de calor — chutes" zones={records.shotHeatmap} />
              <Heatmap title="Mapa de calor — passes" zones={records.passHeatmap} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Joga um lance decisivo (treino ou partida) que os recordes e o mapa de calor começam a encher.</p>
        )}
      </div>
    </section>
  );
}
