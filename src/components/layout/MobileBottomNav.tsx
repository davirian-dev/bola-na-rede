'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Trophy, Award, Newspaper, Swords, MoreHorizontal,
  CalendarDays, ShoppingBag, ArrowLeftRight, PencilRuler, LifeBuoy, Crown, Target, CircleDot, Medal, BarChart3,
} from 'lucide-react';

export function MobileBottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const navItems = [
    { label: 'Painel', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Arena', href: '/online', icon: Swords },
    { label: 'Ligas', href: '/competicoes', icon: Trophy },
    { label: 'Rankings', href: '/ranking', icon: Award },
    { label: 'Notícias', href: '/noticias', icon: Newspaper },
  ];
  const moreItems = [
    { label: 'Altinha', href: '/altinha-3d', icon: CircleDot },
    { label: 'Desafios', href: '/desafios', icon: Medal },
    { label: 'Pontuação', href: '/pontuacao', icon: BarChart3 },
    { label: 'Ranking comunidade', href: '/online?aba=ranking', icon: Award },
    { label: 'Lendas', href: '/lendas', icon: Crown },
    { label: 'Treino chute', href: '/arena-2d', icon: Target },
    { label: 'Calendário', href: '/calendario', icon: CalendarDays },
    { label: 'Loja', href: '/loja-pix', icon: ShoppingBag },
    { label: 'Transferências', href: '/transferencias', icon: ArrowLeftRight },
    { label: 'Editor', href: '/editor', icon: PencilRuler },
    { label: 'Suporte', href: '/suporte', icon: LifeBuoy },
  ];
  return (
    <>
      {moreOpen && (
        <div className="md:hidden fixed bottom-[5rem] left-3 right-3 z-40 rounded-3xl border border-border bg-card/95 backdrop-blur-xl p-2 grid grid-cols-3 gap-1 shadow-2xl">
          {moreItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} onClick={() => setMoreOpen(false)}
                className="flex flex-col items-center justify-center min-h-[52px] rounded-2xl text-[11px] font-bold text-muted-foreground active:bg-secondary">
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
      <nav aria-label="Navegação principal" className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/92 backdrop-blur-xl border-t border-border px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-stretch justify-around shadow-[0_-10px_36px_rgba(0,0,0,.22)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link key={item.href} href={item.href} aria-current={isActive ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center min-h-12 py-1 px-1 rounded-2xl text-[11px] font-semibold transition-colors ${isActive ? 'bg-emerald-500/15 text-emerald-500 font-black' : 'text-muted-foreground active:bg-secondary'}`}>
              <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button type="button" aria-expanded={moreOpen} aria-label="Mais opções" onClick={() => setMoreOpen((v) => !v)}
          className={`flex flex-1 flex-col items-center justify-center min-h-12 py-1 px-1 rounded-2xl text-[11px] font-semibold ${moreOpen ? 'bg-emerald-500/15 text-emerald-500 font-black' : 'text-muted-foreground active:bg-secondary'}`}>
          <MoreHorizontal className="w-5 h-5 mb-0.5" />
          <span>Mais</span>
        </button>
      </nav>
    </>
  );
}
