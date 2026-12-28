'use client';

import { useModalDismiss } from '@/hooks/useModalDismiss';

import React, { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { AchievementTier } from '@/types/game';
import { INITIAL_TIERED_ACHIEVEMENTS } from '@/data/tieredAchievementsSeed';
import { LEGEND_CARDS, LEGEND_RARITY_LABEL, LegendRarity, achievementStatsFromProfiles, effectiveTrainingBonus, legacyPoints, legacyPointsBreakdown, nextLegendCard, positionGroup } from '@/engine/achievements';
import { CheckCircle2, Lock, X, Gift } from 'lucide-react';
import confetti from 'canvas-confetti';

interface AchievementsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AchievementsModal({ isOpen, onClose }: AchievementsModalProps) {
  useModalDismiss(isOpen, onClose);
  const tieredAchievements = useGameStore((s) => s.tieredAchievements) || INITIAL_TIERED_ACHIEVEMENTS;
  const claimReward = useGameStore((s) => s.claimTieredAchievementReward);
  const unlockedLegendCardIds = useGameStore((s) => s.unlockedLegendCardIds) || [];
  const equippedLegendCardId = useGameStore((s) => s.equippedLegendCardId);
  const equipLegendCard = useGameStore((s) => s.equipLegendCard);
  const mode = useGameStore((s) => s.mode);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const trophies = useGameStore((s) => s.trophies);
  const legacyStats = achievementStatsFromProfiles({
    mode, playerProfile, managerProfile, trophiesCount: (trophies || []).length,
  });
  const myLegacyPoints = legacyPoints(legacyStats);
  const legacyBreakdown = legacyPointsBreakdown(legacyStats);
  const nextCard = nextLegendCard(myLegacyPoints, unlockedLegendCardIds);
  const myPosition = mode === 'player' ? playerProfile?.position : undefined;

  const [activeTier, setActiveTier] = useState<'all' | AchievementTier | 'legends'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const PLAYER_ONLY_ACH = ['ach-pro-promotion', 'ach-hat-trick-hero', 'ach-versatility-master'];
  const visibleAchievements = mode === 'manager'
    ? tieredAchievements.filter((a) => !PLAYER_ONLY_ACH.includes(a.id))
    : tieredAchievements;
  const filteredAchievements = activeTier === 'all'
    ? visibleAchievements
    : visibleAchievements.filter((a) => a.tier === activeTier);

  const totalUnlocked = tieredAchievements.filter((a) => a.unlocked).length;
  const totalClaimable = tieredAchievements.filter((a) => a.unlocked && !a.claimed).length;

  const handleClaim = (achId: string) => {
    const res = claimReward(achId);
    if (res.success) {
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      setToastMessage(res.message);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  const getTierBadge = (tier: AchievementTier) => {
    switch (tier) {
      case 'bronze':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-700/20 text-amber-500 border border-amber-700/40">Bronze 🥉</span>;
      case 'silver':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-zinc-400/20 text-zinc-300 border border-zinc-400/40">Prata 🥈</span>;
      case 'gold':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-yellow-500/20 text-yellow-400 border border-yellow-500/40">Ouro 🥇</span>;
      case 'legendary':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-500/40 animate-pulse">Lendário 💎</span>;
    }
  };

  const rarityStyle: Record<LegendRarity, string> = {
    bronze: 'bg-amber-800/25 text-amber-600 border-amber-800/50',
    prata: 'bg-zinc-400/20 text-zinc-300 border-zinc-400/40',
    ouro: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40',
    lendaria: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    mitica: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-card text-foreground border-2 border-emerald-500/40 rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl relative overflow-hidden flex flex-col max-h-[92vh]">
        {/* Glows decorativos */}
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-60 h-60 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Topo */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-border/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-lg font-black shadow-md">
              🏆
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block">
                Central de Desafios & Carreira
              </span>
              <h3 className="font-display text-lg sm:text-xl font-black text-foreground">
                Conquistas & Glórias ({totalUnlocked}/{tieredAchievements.length})
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast de Resgate */}
        {toastMessage && (
          <div className="mb-3 p-3 rounded-xl bg-emerald-500 text-zinc-950 font-black text-xs text-center flex items-center justify-center gap-1.5 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            {toastMessage}
          </div>
        )}

        {/* Filtros de Tiers */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-2 shrink-0">
          {([
            { id: 'all', label: `Todas (${tieredAchievements.length})` },
            { id: 'bronze', label: 'Bronze 🥉' },
            { id: 'silver', label: 'Prata 🥈' },
            { id: 'gold', label: 'Ouro 🥇' },
            { id: 'legendary', label: 'Lendário 💎' },
            { id: 'legends', label: `Cartas de Lenda (${unlockedLegendCardIds.length}/${LEGEND_CARDS.length})` },
          ] as { id: 'all' | AchievementTier | 'legends'; label: string }[]).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTier(tab.id)}
              className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTier === tab.id
                  ? 'bg-emerald-500 text-zinc-950 shadow-md font-black'
                  : 'bg-secondary/60 text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Cartas de lenda: desbloqueiam jogando (sem venda/foto/escudo) */}
        {activeTier === 'legends' ? (
          <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
            <div className="p-3 rounded-2xl bg-secondary/40 border border-border space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-black text-foreground">Teu legado: {myLegacyPoints.toLocaleString('pt-BR')} pts</span>
                <span className="text-[10px] text-muted-foreground">{unlockedLegendCardIds.length}/{LEGEND_CARDS.length} cartas</span>
              </div>
              {legacyBreakdown.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {legacyBreakdown.map((part) => (
                    <span key={part.label} className="px-1.5 py-0.5 rounded-md bg-secondary text-[10px] font-mono text-muted-foreground">
                      {part.label} = {part.points} pts
                    </span>
                  ))}
                </div>
              )}
              {nextCard ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground">
                    <span>Próxima: {nextCard.name} ({nextCard.rating})</span>
                    <span className="font-mono">{myLegacyPoints}/{nextCard.legacyPointsRequired} pts · faltam {Math.max(0, nextCard.legacyPointsRequired - myLegacyPoints)}</span>
                  </div>
                  <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${Math.min(100, Math.round((myLegacyPoints / nextCard.legacyPointsRequired) * 100))}%` }} />
                  </div>
                </div>
              ) : (
                <p className="text-[11px] font-black text-amber-400">Coleção completa — todas as {LEGEND_CARDS.length} lendas desbloqueadas.</p>
              )}
              <p className="text-[11px] text-muted-foreground">
                Cartas desbloqueiam jogando, nunca são vendidas. Equipar dá bônus de treino semanal —
                carta do mesmo grupo da tua posição rende o bônus cheio, fora dele rende metade.
              </p>
              <a
                href="/lendas"
                className="block text-center rounded-xl bg-amber-400 text-zinc-950 text-xs font-black py-2.5 active:scale-[0.98] transition"
              >
                👑 Jogar com as lendas no Modo Lendas
              </a>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {LEGEND_CARDS.map((card) => {
                const unlocked = unlockedLegendCardIds.includes(card.id);
                const equipped = equippedLegendCardId === card.id;
                return (
                  <div
                    key={card.id}
                    className={`p-3 rounded-2xl border text-center space-y-1.5 ${
                      equipped
                        ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/60'
                        : unlocked
                        ? 'bg-secondary/40 border-border'
                        : 'bg-secondary/20 border-border opacity-55'
                    }`}
                  >
                    <div className="mx-auto w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-yellow-600 text-zinc-950 flex items-center justify-center font-black text-sm">
                      {unlocked ? card.initials : <Lock className="w-5 h-5" />}
                    </div>
                    <div className="text-xs font-black text-foreground leading-tight">{card.name}</div>
                    <div className="text-[10px] text-muted-foreground leading-tight">{card.era}</div>
                    <span className={`inline-block px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase border ${rarityStyle[card.rarity]}`}>
                      {LEGEND_RARITY_LABEL[card.rarity]}
                    </span>
                    <div className="text-[10px] font-bold text-amber-400">
                      {card.position} · OVR {card.rating} · +{Math.round(effectiveTrainingBonus(card, myPosition) * 100)}% treino
                      {myPosition && positionGroup(card.position) === positionGroup(myPosition) ? ' · tua posição' : myPosition ? ' · fora da posição' : ''}
                    </div>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => equipLegendCard(equipped ? undefined : card.id)}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wide cursor-pointer ${
                          equipped ? 'bg-zinc-800 text-white' : 'bg-amber-500 text-zinc-950'
                        }`}
                      >
                        {equipped ? 'Equipada · tirar' : 'Equipar'}
                      </button>
                    ) : (
                      <div className="text-[10px] font-mono text-muted-foreground">
                        {card.legacyPointsRequired} pts · faltam {Math.max(0, card.legacyPointsRequired - myLegacyPoints)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {filteredAchievements.map((ach) => {
            const pct = Math.min(100, Math.round((ach.currentValue / ach.targetValue) * 100));
            const isReadyToClaim = ach.unlocked && !ach.claimed;

            return (
              <div
                key={ach.id}
                className={`p-3.5 rounded-2xl border transition-all ${
                  ach.claimed
                    ? 'bg-secondary/20 border-border opacity-75'
                    : isReadyToClaim
                    ? 'bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent border-emerald-500/60 shadow-md ring-1 ring-emerald-500/40'
                    : 'bg-secondary/40 border-border'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl shrink-0 ${
                      ach.unlocked ? 'bg-amber-500/20 text-amber-300' : 'bg-secondary text-muted-foreground opacity-60'
                    }`}>
                      {ach.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-display font-black text-xs sm:text-sm text-foreground truncate">
                          {ach.title}
                        </h4>
                        {getTierBadge(ach.tier)}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                        {ach.description}
                      </p>
                    </div>
                  </div>

                  {/* Botão Resgatar ou Status */}
                  <div className="shrink-0 text-right">
                    {ach.claimed ? (
                      <span className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-1 justify-end">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        Resgatado
                      </span>
                    ) : isReadyToClaim ? (
                      <button
                        type="button"
                        onClick={() => handleClaim(ach.id)}
                        className="py-1.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-zinc-950 font-black text-xs uppercase tracking-wider shadow-md transition-transform active:scale-95 cursor-pointer flex items-center gap-1"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        Resgatar
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono font-bold text-muted-foreground">
                        {ach.currentValue} / {ach.targetValue}
                      </span>
                    )}
                  </div>
                </div>

                {/* Barra de Progresso Visual */}
                <div className="mt-3 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono font-bold text-muted-foreground">
                    <span className="text-emerald-400">{ach.rewardLabel}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        ach.unlocked ? 'bg-emerald-500' : 'bg-amber-500/80'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {/* Rodapé com Dica */}
        <div className="pt-3 mt-2 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground shrink-0">
          <span>Resgate recompensas para acelerar seu patrimônio e legado.</span>
          <span className="font-mono text-emerald-400 font-bold">
            {totalClaimable} pendente(s)
          </span>
        </div>
      </div>
    </div>
  );
}
