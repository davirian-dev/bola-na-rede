'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/layout/AppHeader';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { GuestBanner } from '@/components/layout/GuestBanner';
import { BugReportButton } from '@/components/layout/BugReportButton';
import { salesChannel, salesContactHref } from '@/lib/whatsappSales';
import { 
  HelpCircle, 
  MessageSquare, 
  Send, 
  CheckCircle2, 
  ArrowLeft,
  LifeBuoy,
  FileQuestion,
  AlertTriangle,
  Mail
} from 'lucide-react';

// Canal oficial único de suporte/reembolso: o mesmo da Loja Pix
// (salesChannel). Hoje é e-mail; WhatsApp só entra se o número de
// vendas for configurado — aí loja, suporte e termos viram juntos.
const CHANNEL = salesChannel();
const CHANNEL_LABEL = CHANNEL === 'whatsapp' ? 'WhatsApp' : 'e-mail';
const SUPPORT_URL = salesContactHref(
  'Olá! Preciso de suporte no Bola na Rede: Carreira. Meu caso é: ',
);
const REFUND_URL = salesContactHref(
  'Olá! Quero pedir reembolso/arrependimento (7 dias) de uma compra no Bola na Rede: Carreira. O item e a data da compra são: ',
);

interface TicketItem {
  id: string;
  category: string;
  orderId?: string;
  message: string;
  createdAt: string;
  status: 'aberto' | 'resolvido';
}

export default function SuportePage() {
  const [category, setCategory] = useState<'pix_vip' | 'bug' | 'sugestao'>('pix_vip');
  const [orderId, setOrderId] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [tickets, setTickets] = useState<TicketItem[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('bnr_support_tickets');
    if (!saved) return;
    const timer = setTimeout(() => {
      try {
        setTickets(JSON.parse(saved) as TicketItem[]);
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    const newTicket: TicketItem = {
      id: `TCK-${Date.now().toString().slice(-5)}`,
      category: category === 'pix_vip' ? 'Pix / Plano VIP' : category === 'bug' ? 'Relato de Bug' : 'Sugestão',
      orderId: orderId.trim() || undefined,
      message: message.trim(),
      createdAt: new Date().toLocaleDateString('pt-BR'),
      status: 'aberto',
    };

    const updated = [newTicket, ...tickets];
    setTickets(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bnr_support_tickets', JSON.stringify(updated));
    }

    setMessage('');
    setOrderId('');
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 4000);
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <AppHeader />
      <GuestBanner />

      <div className="flex-1 max-w-7xl w-full min-w-0 mx-auto flex flex-col md:flex-row pb-24 md:pb-8">
        <DesktopSidebar />

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 space-y-6">
          <div className="bg-zinc-900/60 p-6 rounded-2xl border border-zinc-800 flex items-center justify-between shadow-xl">
            <div>
              <div className="flex items-center gap-2">
                <LifeBuoy className="w-6 h-6 text-emerald-400" />
                <h1 className="text-xl md:text-2xl font-black">Central de Ajuda & Suporte</h1>
              </div>
              <p className="text-xs md:text-sm text-zinc-400 mt-1">
                Canal oficial de suporte e reembolso, dúvidas de Pix/PRO e registro local do seu caso.
              </p>
            </div>
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-emerald-400 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Início
            </Link>
          </div>

          {/* Canal oficial clicável — antes de qualquer formulário */}
          <div className="bg-emerald-950/40 p-5 rounded-2xl border border-emerald-500/40 space-y-3">
            <h2 className="text-sm md:text-base font-bold text-zinc-100">
              Canal oficial de suporte e reembolso: {CHANNEL_LABEL}
            </h2>
            <p className="text-xs md:text-sm text-zinc-300 leading-relaxed">
              É por aqui que a gente responde de verdade — dúvida de Pix/PRO, comprovante e
              pedido de reembolso/arrependimento em até 7 dias (<Link href="/termos" className="underline text-emerald-400 hover:text-emerald-300">ver Termos</Link>). O formulário
              abaixo é só um registro salvo neste aparelho: ele <strong>não envia nada</strong> pra gente.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs md:text-sm font-black text-zinc-950 transition active:scale-98"
              >
                <Mail className="w-4 h-4" />
                Falar por {CHANNEL_LABEL} (canal oficial)
              </a>
              <a
                href={REFUND_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-500/50 px-4 py-2.5 text-xs md:text-sm font-bold text-emerald-300 hover:bg-emerald-500/10 transition active:scale-98"
              >
                Pedir reembolso (7 dias)
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Formulário de Ticket */}
            <div className="lg:col-span-2 bg-zinc-900/70 p-6 rounded-2xl border border-zinc-800/80 space-y-5">
              <h2 className="text-sm md:text-base font-bold text-zinc-100 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                Registro local neste aparelho (não envia)
              </h2>

              <p className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Este formulário salva só neste aparelho, pra você anotar o caso. Ele não abre
                  chamado nem pede reembolso — pra isso, usa o canal oficial ({CHANNEL_LABEL}) acima.
                </span>
              </p>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs md:text-sm">
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1.5">Categoria do Problema</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as 'pix_vip' | 'bug' | 'sugestao')}
                    className="w-full p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="pix_vip">Dúvida ou Problema com Pix / VIP</option>
                    <option value="bug">Reportar Bug / Quebra no Jogo</option>
                    <option value="sugestao">Sugestão de Nova Funcionalidade</option>
                  </select>
                </div>

                {category === 'pix_vip' && (
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1.5">ID do Pedido (Opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: PIX-123456"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      className="w-full p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1.5">Descreva a Situação com Detalhes</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Explique o que aconteceu, a rodada em que estava ou o comprovante do Pix..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 placeholder-zinc-600 focus:border-emerald-500 focus:outline-none resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs md:text-sm transition flex items-center justify-center gap-2 shadow-lg"
                >
                  <Send className="w-4 h-4 fill-zinc-950" />
                  Salvar registro neste aparelho
                </button>

                {submitted && (
                  <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/50 text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Registro salvo só neste aparelho — nada foi enviado. Pra falar com a gente, usa o canal oficial no topo desta página.</span>
                  </div>
                )}
              </form>
            </div>

            {/* Dúvidas Frequentes & Histórico */}
            <div className="space-y-4">
              <div className="bg-zinc-900/60 p-5 rounded-2xl border border-zinc-800/80 space-y-3">
                <h3 className="text-xs md:text-sm font-bold text-zinc-200 flex items-center gap-2">
                  <FileQuestion className="w-4 h-4 text-amber-400" />
                  Perguntas Frequentes
                </h3>
                <div className="space-y-2 text-xs text-zinc-400 leading-relaxed">
                  <p><strong>Quanto tempo demora o Pix?</strong><br />Hoje a ativação é manual: envie o comprovante pelo canal oficial ({CHANNEL_LABEL}, no topo desta página) e aguarde a conferência e a liberação combinadas na conversa. O pagamento automático ainda está em breve.</p>
                  <p><strong>Perco meus itens se trocar de celular?</strong><br />Suas carreiras ficam salvas neste aparelho (3 slots). Antes de trocar de celular, exporte o backup da carreira e importe no aparelho novo.</p>
                </div>
              </div>

              {tickets.length > 0 && (
                <div className="bg-zinc-900/60 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <h3 className="text-xs font-bold text-zinc-300">Seus registros locais anteriores</h3>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {tickets.map((t) => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] space-y-1">
                        <div className="flex items-center justify-between text-zinc-400">
                          <span className="font-mono text-emerald-400">{t.id}</span>
                          <span>{t.createdAt}</span>
                        </div>
                        <p className="text-zinc-200 line-clamp-1">{t.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      <BugReportButton />
      <MobileBottomNav />
    </div>
  );
}
