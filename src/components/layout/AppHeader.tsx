'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useGameStore } from '@/store/gameStore';
import { ThemeToggle } from './ThemeToggle';
import { ClubBadge } from '@/components/game/ClubBadge';
import { ProModal } from '@/components/game/ProModal';
import { DonationModal } from '@/components/game/DonationModal';
import { InstallAppModal } from './InstallAppModal';
import { formatCurrency } from '@/lib/calculations';
import { 
  Trophy, 
  Coins, 
  Sparkles, 
  Calendar, 
  ShieldAlert, 
  User, 
  Briefcase,
  Crown,
  Volume2,
  VolumeX,
  Smartphone,
  Heart
} from 'lucide-react';
import { sound } from '@/lib/soundEffects';

export function AppHeader() {
  const [isProModalOpen, setIsProModalOpen] = useState(false);
  const [isDonationModalOpen, setIsDonationModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(sound.isMuted());

  const handleToggleSound = () => {
    const next = sound.toggleMute();
    setIsMuted(next);
    if (!next) {
      sound.playWhistle();
    }
  };
  const mode = useGameStore((s) => s.mode);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const activeClub = useGameStore((s) => {
    const id = s.mode === 'player' ? s.playerProfile?.clubId : s.managerProfile?.clubId;
    return id ? s.clubs[id] : undefined;
  });
  const seasonYear = useGameStore((s) => s.seasonYear);
  const currentWeek = useGameStore((s) => s.currentWeek);
  const planTier = useGameStore((s) => s.planTier);
  const trophies = useGameStore((s) => s.trophies);

  const activeClubId = mode === 'player' ? playerProfile?.clubId : managerProfile?.clubId;
  const currentClub = activeClubId ? clubs[activeClubId] : null;

  return (
    <header className="sticky top-0 z-40 w-full max-w-full border-b border-border bg-card/90 backdrop-blur-xl supports-[backdrop-filter]:bg-card/75 px-3 sm:px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 shadow-[0_8px_30px_rgba(0,0,0,.12)]">
      {/* Esquerda: Logo e Clube Atual */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 basis-40">
        <Link href="/dashboard" className="flex items-center gap-2 group">
          <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-emerald-500/30">
            <Image
              src="/images/logo-icon.svg"
              alt="Bola na Rede Logo"
              fill
              className="object-cover group-hover:scale-105 transition-transform"
            />
          </div>
          <div className="hidden sm:block">
            <span className="font-black text-sm tracking-tight text-foreground flex items-center gap-1">
              BOLA NA <span className="text-emerald-500">REDE</span>
            </span>
            <span className="text-[10px] uppercase font-bold tracking-widest text-amber-500 block -mt-1">
              CARREIRA
            </span>
          </div>
        </Link>

        {currentClub && (
          <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-border/80 min-w-0">
            <ClubBadge
              primaryColor={currentClub.primaryColor}
              secondaryColor={currentClub.secondaryColor}
              shortName={currentClub.shortName}
              size="sm"
            />
            <div className="leading-tight">
              <span className="text-xs font-bold text-foreground block max-w-[104px] min-[400px]:max-w-[140px] sm:max-w-[180px] truncate">
                {currentClub.name}
              </span>
              <span className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
                Série {currentClub.division}
                {mode === 'player' && playerProfile?.isYouthTeam && (
                  <span className="text-emerald-500 font-bold bg-emerald-500/10 px-1 py-0.2 rounded text-[9px]">
                    Sub-20
                  </span>
                )}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Centro / Direita: Status da Carreira */}
      <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-4 min-w-0">
        {/* Temporada e Semana */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary text-secondary-foreground text-xs font-semibold">
          <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
          <span>{seasonYear}</span>
          <span className="text-muted-foreground">•</span>
          <span>Semana {currentWeek}</span>
        </div>

        {/* Saldo / Finanças */}
        {mode === 'player' && playerProfile && (
          <div className="flex items-center gap-1 px-2.5 min-h-9 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" />
            <span>{formatCurrency(playerProfile.bankBalance)}</span>
          </div>
        )}

        {mode === 'manager' && currentClub && (
          <div className="hidden sm:flex items-center gap-1 px-2.5 min-h-9 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" />
            <span>{formatCurrency(currentClub.budget)}</span>
          </div>
        )}

        {/* Rankings & Troféus */}
        <Link
          href="/ranking"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 hover:border-amber-500/40 text-amber-500 text-xs font-bold transition-all cursor-pointer"
          title="Ver rankings e premiações"
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Rankings & The Best</span>
          {trophies.length > 0 && (
            <span className="bg-amber-500 text-zinc-950 px-1 rounded text-[10px] font-black ml-0.5">
              {trophies.length}
            </span>
          )}
        </Link>

        {/* Botão Doação / Apoiar o Projeto */}
        <button
          type="button"
          onClick={() => setIsDonationModalOpen(true)}
          aria-label="Apoiar o projeto" className="flex items-center justify-center gap-1 min-w-11 min-h-11 sm:min-h-9 px-2 sm:px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 text-[11px] sm:text-xs font-black transition-all cursor-pointer shadow-sm active:scale-95 shrink-0"
          title="Apoiar o projeto do jogo com uma doação via Pix 💖"
        >
          <Heart className="w-3.5 h-3.5 text-rose-500 fill-current animate-pulse" />
          <span className="hidden sm:inline">Apoiar</span>
        </button>

        {/* Botão Baixar para Celular / PC */}
        <button
          type="button"
          onClick={() => setIsInstallModalOpen(true)}
          aria-label="Baixar aplicativo" className="flex items-center justify-center gap-1.5 min-w-11 min-h-11 sm:min-h-9 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 text-xs font-black transition-all cursor-pointer shadow-sm active:scale-95 shrink-0"
          title="Baixar aplicativo para Celular (Android/iOS) ou PC"
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
<span className="hidden sm:inline">Baixar App</span>
        </button>

        {/* Badge Free/Pro Clicável */}
        <button
          onClick={() => setIsProModalOpen(true)}
          aria-label="Ver vantagens Bola na Rede PRO" className={`min-h-11 sm:min-h-9 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider transition-transform active:scale-95 cursor-pointer flex items-center gap-1 shrink-0 ${
            planTier === 'pro'
              ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-border hover:border-amber-500/40'
          }`}
          title="Ver vantagens Bola na Rede PRO"
        >
          {planTier === 'pro' ? (
            <>
              <Crown className="w-3 h-3 text-zinc-950" />
              <span>PRO</span>
            </>
          ) : (
            <>
              <span>FREE</span>
              <span className="text-amber-500 font-black">★</span>
            </>
          )}
        </button>

        {/* Botão de Som Mudo / Ativo */}
        <button
          type="button"
          onClick={handleToggleSound}
          aria-label={isMuted ? 'Ativar efeitos sonoros' : 'Mutar efeitos sonoros'} className="grid place-items-center min-w-11 min-h-11 sm:min-w-9 sm:min-h-9 p-1.5 rounded-full bg-secondary text-muted-foreground hover:text-foreground border border-border transition-colors cursor-pointer shrink-0"
          title={isMuted ? 'Ativar Efeitos Sonoros 🔊' : 'Mutar Efeitos Sonoros 🔇'}
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
        </button>

        {/* Seletor de Tema Claro/Escuro */}
        <div className="shrink-0">
          <ThemeToggle />
        </div>
      </div>

      {/* Modal VIP / PRO */}
      <ProModal 
        isOpen={isProModalOpen} 
        onClose={() => setIsProModalOpen(false)} 
        onOpenDonation={() => setIsDonationModalOpen(true)}
      />

      {/* Modal de Doações e Apoio ao Projeto */}
      <DonationModal
        isOpen={isDonationModalOpen}
        onClose={() => setIsDonationModalOpen(false)}
      />

      {/* Modal Baixar App PWA */}
      <InstallAppModal isOpen={isInstallModalOpen} onClose={() => setIsInstallModalOpen(false)} />
    </header>
  );
}
