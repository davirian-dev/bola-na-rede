'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/store/gameStore';
import { normalizeSearch } from '@/data/divisionTabs';
import { Player, Position, Division } from '@/types/game';
import { AppHeader } from '@/components/layout/AppHeader';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { GuestBanner } from '@/components/layout/GuestBanner';
import { HelpTip } from '@/components/layout/HelpTip';
import { OverallBadge } from '@/components/game/OverallBadge';
import { ClubBadge } from '@/components/game/ClubBadge';
import { PerformanceIndicator } from '@/components/game/PerformanceIndicator';
import { formatCurrency } from '@/lib/calculations';
import { isOnLoan, loanFeeFor, LOAN_DURATION_WEEKS } from '@/engine/loan';
import { 
  Briefcase, 
  Search, 
  Filter, 
  ArrowUpDown, 
  Coins, 
  Check, 
  X, 
  ShoppingBag, 
  TrendingUp,
  Tag,
  AlertCircle,
  Building2,
  Users
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function TransferenciasPage() {
  const mode = useGameStore((s) => s.mode);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const clubs = useGameStore((s) => s.clubs);
  const buyPlayerForClub = useGameStore((s) => s.buyPlayerForClub);
  const loanPlayerForClub = useGameStore((s) => s.loanPlayerForClub);
  const sellPlayerFromClub = useGameStore((s) => s.sellPlayerFromClub);
  const pendingTransferOffer = useGameStore((s) => s.pendingTransferOffer);
  const triggerTransferOffer = useGameStore((s) => s.triggerTransferOffer);
  const requestRescission = useGameStore((s) => s.requestRescission);
  const currentWeek = useGameStore((s) => s.currentWeek);
  const [confirmRescission, setConfirmRescission] = useState(false);

  const activeClubId = mode === 'player' ? playerProfile?.clubId : managerProfile?.clubId;
  const currentClub = activeClubId ? clubs[activeClubId] : null;

  const [activeTab, setActiveTab] = useState<'buy' | 'sell'>('buy');
  const [selectedPosition, setSelectedPosition] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState<number>(10000000);
  const [minOverall, setMinOverall] = useState<number>(50);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Gera lista de atletas de outros clubes disponíveis no mercado
  const marketPlayers = useMemo(() => {
    const list: (Player & { clubName: string; marketValue: number })[] = [];
    
    Object.values(clubs).forEach((c) => {
      if (c.id === activeClubId || c.isNationalTeam) return; // Nem o próprio clube, nem seleções

      c.roster.slice(4).forEach((p) => {
        // Valor canônico do elenco: é contra ele que a store valida a proposta.
        list.push({
          ...p,
          clubName: c.name,
          marketValue: p.marketValue,
        });
      });
    });

    return list;
  }, [clubs, activeClubId]);

  // Filtra mercado de compras
  const filteredMarket = useMemo(() => {
    return marketPlayers.filter((p) => {
      const matchPos = selectedPosition === 'ALL' || p.position === selectedPosition;
      const matchSearch = normalizeSearch(`${p.name} ${p.clubName}`).includes(normalizeSearch(searchQuery));
      const matchPrice = p.marketValue <= maxPrice;
      const matchOvr = p.overall >= minOverall;
      return matchPos && matchSearch && matchPrice && matchOvr;
    }).sort((a, b) => b.overall - a.overall).slice(0, 40);
  }, [marketPlayers, selectedPosition, searchQuery, maxPrice, minOverall]);

  // Lista do próprio elenco para venda
  const squadPlayers = useMemo(() => {
    if (!currentClub) return [];
    return currentClub.roster.map((p) => ({ ...p, marketValue: p.marketValue }));
  }, [currentClub]);

  const handleBuy = (player: Player & { marketValue: number }) => {
    if (!currentClub) return;
    const res = buyPlayerForClub(currentClub.id, player, player.marketValue);
    if (res.success) {
      setFeedback({ message: res.message, type: 'success' });
      confetti({ particleCount: 50, spread: 65, origin: { y: 0.6 } });
    } else {
      setFeedback({ message: res.message, type: 'error' });
    }
  };

  const handleLoan = (player: Player & { marketValue: number }) => {
    if (!currentClub) return;
    const res = loanPlayerForClub(currentClub.id, player);
    if (res.success) {
      setFeedback({ message: res.message, type: 'success' });
      confetti({ particleCount: 50, spread: 65, origin: { y: 0.6 } });
    } else {
      setFeedback({ message: res.message, type: 'error' });
    }
  };

  const handleSell = (player: Player & { marketValue: number }) => {
    if (!currentClub) return;
    if (currentClub.roster.length <= 15) {
      setFeedback({ 
        message: 'Você não pode vender atletas se o elenco tiver 15 ou menos jogadores.', 
        type: 'error' 
      });
      return;
    }

    const res = sellPlayerFromClub(currentClub.id, player.id, player.marketValue);
    if (res.success) {
      setFeedback({ message: res.message, type: 'success' });
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
    } else {
      setFeedback({ message: res.message, type: 'error' });
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-background text-foreground flex flex-col">
      <GuestBanner />
      <AppHeader />

      <div className="flex-1 flex overflow-hidden min-w-0 w-full max-w-full">
        <DesktopSidebar />

        <main className="flex-1 min-w-0 overflow-y-auto px-4 lg:px-8 py-6 pb-24 md:pb-8 max-w-6xl mx-auto w-full space-y-6">
          
          {/* Cabeçalho da Página */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-emerald-500" />
                <h1 className="font-display text-2xl sm:text-3xl font-black text-foreground">
                  Mercado da Bola & Transferências
                </h1>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {mode === 'player' ? 'Suas propostas, seu contrato e sua saída: sonde clubes, negocie salário ou rescinda.' : 'Contrate reforços pontuais e negocie atletas para equilibrar as finanças do seu clube.'}
              </p>
            </div>

            <HelpTip
              id="transferencias"
              title="Como funciona o mercado"
              lines={mode === 'player' ? [
                'Você é atleta: quem contrata e vende pelo clube é o treinador, não você.',
                'Aqui você sonda propostas de outros clubes, negocia salário no painel e pode pedir rescisão (multa = metade dos salários restantes; base sem multa).',
                'Janela de transferências: semanas 1–6 e 22–26. Agente livre assina a qualquer momento.',
              ] : [
                'Contrate reforços e venda atletas do seu elenco — só do seu clube.',
                `Empréstimo: taxa de 10% do valor de mercado ao clube dono, salário por sua conta e retorno automático em ${LOAN_DURATION_WEEKS} semanas (emprestado não pode ser vendido).`,
                'Proposta abaixo de 80% do valor de mercado é recusada pelo vendedor.',
                'Janela de transferências: semanas 1–6 e 22–26. Olhe orçamento e folha salarial antes de fechar.',
              ]}
            />
            {/* Card de Orçamento do Clube: só treinador comanda o caixa */}
            {mode === 'manager' && currentClub && (
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-secondary/60 border border-border shadow-sm">
                <ClubBadge
                  primaryColor={currentClub.primaryColor}
                  secondaryColor={currentClub.secondaryColor}
                  shortName={currentClub.shortName}
                  size="sm"
                />
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                    Orçamento em Caixa
                  </span>
                  <span className="font-display text-base font-black text-emerald-400">
                    {formatCurrency(currentClub.budget)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Feedback de Ação */}
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between animate-in fade-in ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-destructive/15 border-destructive/30 text-destructive'
              }`}
            >
              <span>{feedback.message}</span>
              <button
                onClick={() => setFeedback(null)}
                className="hover:opacity-75 font-bold cursor-pointer ml-3 text-foreground"
              >
                ✕
              </button>
            </div>
          )}

          {mode === 'player' && playerProfile && (
            <section className="p-4 rounded-2xl bg-card border border-emerald-500/30 space-y-3" aria-label="Minha carreira no mercado">
              <h2 className="font-display text-base font-black">{playerProfile.isFreeAgent ? '🆓 Você está sem clube (agente livre)' : `Seu contrato: ${currentClub?.name || 'clube atual'}`}</h2>
              <p className="text-xs text-muted-foreground">
                {playerProfile.isFreeAgent
                  ? 'Sem salário até assinar — mas agente livre assina a qualquer momento, mesmo fora da janela (semanas 1–6 e 22–26).'
                  : `Salário ${formatCurrency(playerProfile.weeklyWage)}/semana • ${playerProfile.contractWeeksRemaining ?? 48} semanas de contrato • janela ${((currentWeek >= 1 && currentWeek <= 6) || (currentWeek >= 22 && currentWeek <= 26)) ? 'ABERTA agora' : 'fechada (abre nas semanas 1–6 e 22–26)'} • propostas chegam conforme OVR/desempenho.`}
              </p>
              {pendingTransferOffer && (
                <p className="text-xs font-bold text-emerald-400">💼 Proposta do {pendingTransferOffer.fromClubName} na mesa: {formatCurrency(pendingTransferOffer.weeklyWageOffer)}/semana + luvas de {formatCurrency(pendingTransferOffer.signingBonus)}. <Link href="/dashboard" className="underline">Analisar, negociar ou recusar no painel →</Link></p>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { const r = triggerTransferOffer(); setFeedback({ message: r.message, type: r.success ? 'success' : 'error' }); }} className="py-2.5 px-4 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-black cursor-pointer min-h-11">Sondar propostas de clubes</button>
                {!playerProfile.isFreeAgent && !confirmRescission && (
                  <button type="button" onClick={() => setConfirmRescission(true)} className="py-2.5 px-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-400 text-xs font-black cursor-pointer min-h-11">✂️ Pedir rescisão</button>
                )}
              </div>
              {confirmRescission && (
                <div className="p-3 rounded-xl bg-rose-500/10 border-2 border-rose-500/50 space-y-2">
                  <p className="text-[11px] font-semibold text-rose-300">Rescindir paga multa (metade dos salários restantes; base sem multa), derruba moral/relação com diretoria e torcida e te deixa agente livre, sem salário até assinar. Confirmar?</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setConfirmRescission(false)} className="flex-1 py-2 rounded-lg bg-secondary text-xs font-bold cursor-pointer min-h-11">Voltar</button>
                    <button type="button" onClick={() => { const r = requestRescission(); setFeedback({ message: r.message, type: r.success ? 'success' : 'error' }); setConfirmRescission(false); }} className="flex-1 py-2 rounded-lg bg-rose-600 text-white text-xs font-black cursor-pointer min-h-11">Rescindir</button>
                  </div>
                </div>
              )}
            </section>
          )}

          {mode === 'player' && (
            <p className="text-xs text-muted-foreground p-3 rounded-2xl bg-secondary/50 border border-border">
              Contratar e vender pelo clube é papel do treinador — no Modo Jogador essa parte fica fechada pra você focar na sua carreira.
            </p>
          )}
          {/* Alternador de Abas: Comprar vs. Vender (só treinador) */}
          {mode === 'manager' && (
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <button
              onClick={() => setActiveTab('buy')}
              className={`py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'buy'
                  ? 'bg-emerald-500 text-zinc-950 shadow-md'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              Contratar Reforços ({filteredMarket.length} Opções)
            </button>

            <button
              onClick={() => setActiveTab('sell')}
              className={`py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'sell'
                  ? 'bg-emerald-500 text-zinc-950 shadow-md'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <Tag className="w-4 h-4" />
              Vender do Meu Elenco ({squadPlayers.length} Atletas)
            </button>
          </div>
          )}

          {/* ABA 1: CONTRATAR REFORÇOS */}
          {mode === 'manager' && activeTab === 'buy' && (
            <div className="space-y-4">
              {/* Filtros Rápidos */}
              <div className="p-4 rounded-2xl bg-card border border-border shadow-sm space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {/* Busca por Nome */}
                  <div className="relative sm:col-span-2">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar jogador ou clube..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-secondary text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {/* Filtro de Posição */}
                  <div>
                    <select
                      value={selectedPosition}
                      onChange={(e) => setSelectedPosition(e.target.value)}
                      className="w-full py-2 px-3 rounded-xl border border-border bg-secondary text-xs text-foreground font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="ALL">Todas as Posições</option>
                      <option value="GOL">Goleiros (GOL)</option>
                      <option value="ZAG">Zagueiros (ZAG)</option>
                      <option value="LD">Laterais Direitos (LD)</option>
                      <option value="LE">Laterais Esquerdos (LE)</option>
                      <option value="VOL">Volantes (VOL)</option>
                      <option value="MC">Meias Centrais (MC)</option>
                      <option value="MEI">Meias Ofensivos (MEI)</option>
                      <option value="PD">Pontas Direitas (PD)</option>
                      <option value="PE">Pontas Esquerdas (PE)</option>
                      <option value="CA">Centroavantes (CA)</option>
                    </select>
                  </div>

                  {/* Filtro de Overall Mínimo */}
                  <div>
                    <select
                      value={minOverall}
                      onChange={(e) => setMinOverall(Number(e.target.value))}
                      className="w-full py-2 px-3 rounded-xl border border-border bg-secondary text-xs text-foreground font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value={50}>Qualquer Overall (50+)</option>
                      <option value={60}>Série C / B (60+)</option>
                      <option value={70}>Série A (70+)</option>
                      <option value={78}>Estrelas (78+)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Tabela de Jogadores do Mercado */}
              <div className="p-4 rounded-2xl bg-card border border-border shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground uppercase sticky top-0 bg-card">
                    <tr>
                      <th className="py-2.5 px-3">OVR</th>
                      <th className="py-2.5 px-3">Jogador</th>
                      <th className="py-2.5 px-2">Pos</th>
                      <th className="py-2.5 px-2">Idade</th>
                      <th className="py-2.5 px-3">Clube Atual</th>
                      <th className="py-2.5 px-3">Valor de Mercado</th>
                      <th className="py-2.5 px-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredMarket.map((player) => {
                      const canAfford = (currentClub?.budget || 0) >= player.marketValue;
                      const loanFee = loanFeeFor(player);
                      const canAffordLoan = (currentClub?.budget || 0) >= loanFee;
                      const alreadyOnLoan = isOnLoan(player);

                      return (
                        <tr key={player.id} className="hover:bg-secondary/40 transition-colors">
                          <td className="py-2.5 px-3">
                            <OverallBadge overall={player.overall} size="sm" />
                          </td>
                          <td className="py-2.5 px-3 font-bold text-foreground">
                            {player.name}
                            {alreadyOnLoan && <span className="text-[9px] text-amber-400 font-bold ml-1">(Emprestado)</span>}
                          </td>
                          <td className="py-2.5 px-2 font-mono font-bold text-emerald-400">
                            {player.position}
                          </td>
                          <td className="py-2.5 px-2 text-muted-foreground">
                            {player.age} anos
                          </td>
                          <td className="py-2.5 px-3 text-muted-foreground">
                            {player.clubName}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-black text-emerald-400">
                            {formatCurrency(player.marketValue)}
                            <span className="block text-[10px] font-bold text-muted-foreground">
                              Empréstimo: {formatCurrency(loanFee)} + salário
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex flex-col sm:flex-row gap-1.5 justify-end">
                              <button
                                onClick={() => handleBuy(player)}
                                disabled={!canAfford || alreadyOnLoan}
                                className={`py-1.5 px-3 rounded-xl font-black text-[11px] uppercase tracking-wider transition-transform active:scale-95 cursor-pointer ${
                                  canAfford && !alreadyOnLoan
                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-sm'
                                    : 'bg-secondary text-muted-foreground cursor-not-allowed opacity-50'
                                }`}
                              >
                                {alreadyOnLoan ? 'Emprestado' : canAfford ? 'Contratar' : 'Sem Verba'}
                              </button>
                              <button
                                onClick={() => handleLoan(player)}
                                disabled={!canAffordLoan || alreadyOnLoan}
                                title={`Empréstimo por ${LOAN_DURATION_WEEKS} semanas: taxa de ${formatCurrency(loanFee)} ao clube dono, salário por sua conta, retorno automático`}
                                className={`py-1.5 px-3 rounded-xl font-black text-[11px] uppercase tracking-wider transition-transform active:scale-95 cursor-pointer ${
                                  canAffordLoan && !alreadyOnLoan
                                    ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/40'
                                    : 'bg-secondary text-muted-foreground cursor-not-allowed opacity-50'
                                }`}
                              >
                                Empréstimo
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ABA 2: VENDER DO MEU ELENCO */}
          {mode === 'manager' && activeTab === 'sell' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-card border border-border shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground uppercase sticky top-0 bg-card">
                    <tr>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">OVR</th>
                      <th className="py-2.5 px-3">Jogador</th>
                      <th className="py-2.5 px-2">Pos</th>
                      <th className="py-2.5 px-2">Idade</th>
                      <th className="py-2.5 px-3">Salário / Sem.</th>
                      <th className="py-2.5 px-3">Valor Estimado</th>
                      <th className="py-2.5 px-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {squadPlayers.map((player, idx) => (
                      <tr key={player.id} className="hover:bg-secondary/40 transition-colors">
                        <td className="py-2.5 px-3">
                          <PerformanceIndicator
                            rating={player.stats?.averageRating || 7.0}
                            energy={player.energy ?? 85}
                            morale={player.morale ?? 85}
                            size="sm"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <OverallBadge overall={player.overall} size="sm" />
                        </td>
                        <td className="py-2.5 px-3 font-bold text-foreground">
                          {player.name} {idx < 11 && <span className="text-[9px] text-emerald-400 font-bold ml-1">(Titular)</span>}
                          {isOnLoan(player) && <span className="text-[9px] text-amber-400 font-bold ml-1">(Emprestado)</span>}
                        </td>
                        <td className="py-2.5 px-2 font-mono font-bold text-emerald-400">
                          {player.position}
                        </td>
                        <td className="py-2.5 px-2 text-muted-foreground">
                          {player.age} anos
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground font-mono">
                          {formatCurrency(player.wage || 1500)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-black text-emerald-400">
                          {formatCurrency(player.marketValue)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => handleSell(player)}
                            disabled={isOnLoan(player)}
                            title={isOnLoan(player) ? 'Emprestado: volta ao clube dono no fim do prazo, não pode ser vendido' : undefined}
                            className={`py-1.5 px-3 rounded-xl font-black text-[11px] uppercase tracking-wider transition-transform active:scale-95 cursor-pointer ${
                              isOnLoan(player)
                                ? 'bg-secondary text-muted-foreground cursor-not-allowed opacity-50'
                                : 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {isOnLoan(player) ? 'Emprestado' : 'Vender Atleta'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
