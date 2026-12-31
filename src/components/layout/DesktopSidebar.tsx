'use client';

import React, { useState } from 'react';
import { PRO_LIFETIME_LABEL } from '@/lib/pricing';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useGameStore } from '@/store/gameStore';
import { ProModal } from '@/components/game/ProModal';
import { DonationModal } from '@/components/game/DonationModal';
import { PRESETS, itensDoPreset, resolveNavPreset } from '@/engine/presetsNavegacao';
import { 
  LayoutDashboard, 
  Users, 
  Trophy, 
  Flame, 
  Database, 
  PlusCircle, 
  ChevronLeft, 
  ChevronRight,
  TrendingUp,
  Newspaper,
  Sparkles,
  BarChart3,
  ArrowLeftRight,
  Swords,
  Globe,
  Heart,
  Crown,
  Target,
  CircleDot,
  LifeBuoy
} from 'lucide-react';

export function DesktopSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    jogar: true,
    carreira: true,
    modos: false,
    extras: false,
  });
  const [isProModalOpen, setIsProModalOpen] = useState(false);
  const [isDonationModalOpen, setIsDonationModalOpen] = useState(false);
  const mode = useGameStore((s) => s.mode);
  const planTier = useGameStore((s) => s.planTier);
  const navPreset = useGameStore((s) => resolveNavPreset(s.navPreset));
  const setNavPreset = useGameStore((s) => s.setNavPreset);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const navGroups = [
    {
      id: 'jogar',
      label: 'Jogar',
      items: [
        { label: 'Painel Central', href: '/dashboard', icon: LayoutDashboard },
        { label: 'Arena X1', href: '/online', icon: Swords, badge: 'CPU' },
        { label: 'Altinha 3D', href: '/altinha-3d', icon: CircleDot },
        { label: 'Treino de chute', href: '/arena-2d', icon: Target },
      ],
    },
    {
      id: 'carreira',
      label: 'Carreira & Clube',
      items: [
        { label: mode === 'player' ? 'Meu Atleta & Ficha' : 'Elenco & Táticas', href: '/dashboard#elenco', icon: Users },
        { label: 'Competições & Tabelas', href: '/competicoes', icon: Trophy },
        { label: 'Calendário de Jogos', href: '/calendario', icon: Database },
        { label: 'Mercado da Bola', href: '/transferencias', icon: ArrowLeftRight },
        { label: mode === 'player' ? 'Fora de Campo (Vida)' : 'Diretoria & Finanças', href: '/dashboard#gestao', icon: Flame },
      ],
    },
    {
      id: 'modos',
      label: 'Modos & Rankings',
      items: [
        { label: 'Modo Lendas', href: '/lendas', icon: Crown },
        { label: 'Cenários & Desafios', href: '/desafios', icon: Sparkles },
        { label: 'Ranking da Comunidade', href: '/online?aba=ranking', icon: TrendingUp },
        { label: 'Rankings & Prêmios', href: '/ranking', icon: TrendingUp },
        { label: 'Diário de Notícias', href: '/noticias', icon: Newspaper },
        { label: 'Sistema de Pontuação', href: '/pontuacao', icon: BarChart3 },
      ],
    },
    {
      id: 'extras',
      label: 'Extras & Conta',
      items: [
        { label: 'Loja Pix & VIP', href: '/loja-pix', icon: Sparkles, badge: 'PIX' },
        { label: 'Editor da Comunidade', href: '/editor', icon: Database },
        { label: 'Suporte', href: '/suporte', icon: LifeBuoy },
        { label: 'Nova Carreira', href: '/jogar', icon: PlusCircle },
      ],
    },
  ];

  const allowedHrefs = navPreset === 'completo' ? null : new Set(itensDoPreset(navPreset).map((i) => i.href));

  return (
    <aside
      className={`hidden md:flex flex-col border-r border-border bg-card/60 backdrop-blur transition-all duration-300 relative ${
        collapsed ? 'w-18' : 'w-64'
      }`}
    >
      {/* Botão de Colapsar */}
      <button
        type="button"
        aria-label={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-6 w-6 h-6 rounded-full bg-card border border-border flex items-center justify-center text-muted-foreground hover:text-foreground shadow-sm cursor-pointer z-20"
        title={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {!collapsed && (
        <div className="p-3 pb-0">
          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground" htmlFor="nav-preset">Objetivo</label>
          <select id="nav-preset" value={navPreset} onChange={(e) => setNavPreset(e.target.value as typeof navPreset)}
            className="mt-1 w-full min-h-11 rounded-xl bg-secondary px-2 text-sm font-bold cursor-pointer">
            {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
      )}
      {/* Navegação agrupada e enxuta: preset filtra, grupos colapsáveis mantêm foco */}
      <nav aria-label="Navegação lateral" className="flex-1 p-3 space-y-2.5 overflow-y-auto">
        {navGroups.map((group) => {
          const visibleItems = allowedHrefs
            ? group.items.filter((item) => allowedHrefs.has(item.href))
            : group.items;
          if (visibleItems.length === 0) return null;
          const hasActive = visibleItems.some((item) => pathname === item.href);
          const isOpen = collapsed || navPreset !== 'completo' || hasActive || openGroups[group.id];

          return (
            <div key={group.id} className="space-y-1">
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <span>{group.label}</span>
                  <span className="text-[9px]">{isOpen ? '▾' : '▸'}</span>
                </button>
              )}
              {isOpen && (
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                        }`}
                        title={collapsed ? item.label : undefined}
                        aria-label={collapsed ? item.label : undefined}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!collapsed && (
                          <div className="flex items-center justify-between flex-1 truncate">
                            <span className="truncate">{item.label}</span>
                            {(item as { badge?: string }).badge && (
                              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 ml-1.5">
                                {(item as { badge?: string }).badge}
                              </span>
                            )}
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Rodapé da Sidebar: Pro Banner */}
      {!collapsed && (
        <div className="p-3 m-3 rounded-2xl bg-gradient-to-br from-amber-500/10 via-emerald-500/10 to-transparent border border-amber-500/20">
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-xs font-black uppercase text-amber-500 tracking-wider">
              {planTier === 'pro' ? 'Clube VIP Ativo' : 'Passe Pro'}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mb-2.5 leading-snug">
            {planTier === 'pro' 
              ? 'Ligas europeias, MLS, Saudita e editor liberados!' 
              : 'Desbloqueie qualquer clube, ligas da Europa/MLS/Saudita e o editor.'}
          </p>
          {planTier !== 'pro' ? (
            <button
              type="button"
              onClick={() => setIsProModalOpen(true)}
              className="w-full py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black transition-colors cursor-pointer shadow-sm active:scale-95"
            >
              Virar Pro (Pix {PRO_LIFETIME_LABEL} vitalício)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsProModalOpen(true)}
              className="w-full py-1 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold transition-colors cursor-pointer"
            >
              Gerenciar Assinatura
            </button>
          )}

          <div className="pt-2 mt-2 border-t border-border/60 text-center">
            <button
              type="button"
              onClick={() => setIsDonationModalOpen(true)}
              className="text-[11px] text-rose-400 hover:text-rose-300 font-bold flex items-center justify-center gap-1 mx-auto transition-colors cursor-pointer"
            >
              <Heart className="w-3 h-3 fill-current" />
              <span>Apoiar Projeto / Doar</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal PRO */}
      <ProModal 
        isOpen={isProModalOpen} 
        onClose={() => setIsProModalOpen(false)} 
        onOpenDonation={() => setIsDonationModalOpen(true)}
      />

      {/* Modal Doações */}
      <DonationModal
        isOpen={isDonationModalOpen}
        onClose={() => setIsDonationModalOpen(false)}
      />
    </aside>
  );
}
