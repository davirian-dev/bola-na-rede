'use client';

import { useModalDismiss } from '@/hooks/useModalDismiss';

import React from 'react';
import { useGameStore } from '@/store/gameStore';
import { BRAZIL_NATIONAL_TEAM_ID, evaluateCallUp, nextNationalFixture } from '@/engine/nationalTeam';
import { nationalTeamRanking } from '@/engine/clubPowerRanking';
import {
  Sparkles,
  X,
  Award,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface NationalTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  tier: 'sub_20' | 'senior';
}

/**
 * Seleção jogável (Onda B): mostra o status real da convocação.
 * Convocado entra em campo nos fixtures do Mundial de Seleções e acumula
 * caps/gols; quem não atingiu o nível vê o requisito exato — sem bônus fake.
 */
export function NationalTeamModal({ isOpen, onClose, tier }: NationalTeamModalProps) {
  useModalDismiss(isOpen, onClose);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const mode = useGameStore((s) => s.mode);
  const clubs = useGameStore((s) => s.clubs);
  const allFixtures = useGameStore((s) => s.allFixtures);
  const currentWeek = useGameStore((s) => s.currentWeek);

  if (!isOpen) return null;

  const actorName = mode === 'player'
    ? (playerProfile?.nickname || playerProfile?.name || 'Craque')
    : (managerProfile?.name || 'Professor');

  const isSub20 = tier === 'sub_20';
  const selecoesRanking = nationalTeamRanking({ clubs, allFixtures, leagues: {} } as never);
  const brazilRank = selecoesRanking.findIndex((r) => r.clubId === BRAZIL_NATIONAL_TEAM_ID) + 1;
  const evaluation = playerProfile
    ? evaluateCallUp(playerProfile, { brazilRank: brazilRank || undefined, totalTeams: selecoesRanking.length })
    : undefined;
  const calledUp = Boolean(playerProfile?.nationalTeam?.isCurrentlyCalledUp || evaluation?.eligible);
  const caps = playerProfile?.nationalTeam?.caps ?? 0;
  const nationalGoals = playerProfile?.nationalTeam?.goals ?? 0;
  const nextFixture = nextNationalFixture(allFixtures || [], currentWeek);
  const nextOpponent = nextFixture
    ? clubs[nextFixture.homeClubId === 'brasil' ? nextFixture.awayClubId : nextFixture.homeClubId]?.name
    : undefined;

  const handleCelebrate = () => {
    if (calledUp) {
      confetti({
        particleCount: 100,
        spread: 90,
        origin: { y: 0.5 },
        colors: ['#facc15', '#16a34a', '#2563eb', '#ffffff'],
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-card text-foreground border-4 border-yellow-400 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative flex flex-col items-center text-center overflow-hidden">
        <div className="absolute top-0 w-80 h-80 bg-yellow-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 w-80 h-80 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-yellow-400 to-yellow-500 text-zinc-950 flex flex-col items-center justify-center shadow-xl shadow-yellow-500/30 border-2 border-white mb-4">
          <span className="text-xs font-black tracking-widest">★★★★★</span>
          <span className="font-display text-2xl font-black">BRA</span>
          <span className="text-[9px] font-bold uppercase">BRASIL</span>
        </div>

        <span className="px-3 py-1 rounded-full bg-yellow-400/20 border border-yellow-400/50 text-yellow-500 dark:text-yellow-400 text-xs font-black uppercase tracking-widest mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          {isSub20 ? 'Seleção Brasileira Sub-20' : 'Seleção Brasileira Principal'}
        </span>

        <h2 className="font-display text-2xl sm:text-3xl font-black text-foreground mb-2">
          {calledUp ? 'VOCÊ FOI CONVOCADO! 🇧🇷' : 'Rumo à Seleção 🇧🇷'}
        </h2>

        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-sm mb-6">
          {mode !== 'player'
            ? 'No modo treinador, a seleção é acompanhada pelo Mundial de Seleções no calendário.'
            : calledUp
              ? <>O nome de <strong className="text-foreground">{actorName}</strong> está na lista: você entra em campo nos jogos do Mundial de Seleções e seus caps/gols contam de verdade.</>
              : <>{evaluation?.reason} Continue evoluindo no clube — a convocação sai pelo desempenho, sem atalho.</>}
        </p>

        <div className="w-full p-4 rounded-2xl bg-secondary/50 border border-border space-y-2.5 mb-6 text-left">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Competição:</span>
            <span className="text-yellow-500 font-black">Mundial de Seleções (grupos + mata-mata)</span>
          </div>
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Seus números na seleção:</span>
            <span className="text-emerald-500 font-black">{caps} jogo(s) · {nationalGoals} gol(s)</span>
          </div>
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Próximo jogo do Brasil:</span>
            <span className="text-blue-500 font-black">
              {nextFixture ? `Semana ${nextFixture.week}${nextOpponent ? ` × ${nextOpponent}` : ''}` : 'Calendário encerrado'}
            </span>
          </div>
          <div className="text-xs font-bold text-muted-foreground">
            Critério principal: OVR 76+, 8+ jogos, média 6,9+ e reputação 45+ (Sub-20: OVR 62+, 4+ jogos, média 6,8+).
            Convocação sobe fama/moral; ganhar o Mundial paga bônus, multiplica salário e dá pontos de assinatura.
          </div>
          {playerProfile && !calledUp && evaluation?.overallNeeded ? (
            <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
              <span>Falta de OVR:</span>
              <span className="text-amber-500 font-black">+{evaluation.overallNeeded} (atual {playerProfile.overall})</span>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleCelebrate}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-300 text-zinc-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-yellow-500/25 transition-transform active:scale-95 cursor-pointer"
        >
          <Award className="w-5 h-5 fill-current" />
          {calledUp ? 'Vestir a Camisa da Seleção! 🇧🇷' : 'Entendi, foco no clube'}
        </button>
      </div>
    </div>
  );
}
