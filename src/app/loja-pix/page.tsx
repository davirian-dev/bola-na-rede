'use client';

import React from 'react';
import Link from 'next/link';
import { salesChannel, salesContactHref } from '@/lib/whatsappSales';
import { PRICING, PRO_MONTHLY_LABEL, PRO_LIFETIME_LABEL, formatBRL, MANUAL_DELIVERY_DEADLINE } from '@/lib/pricing';
import { AppHeader } from '@/components/layout/AppHeader';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { GuestBanner } from '@/components/layout/GuestBanner';
import {
  Crown,
  Check,
  MessageCircle,
  Clock3,
  Info,
} from 'lucide-react';

// Loja em fluxo MANUAL e honesto: pagamento automático ainda não existe
// (Mercado Pago pendente, ver docs/pagamentos.md). Nada aqui gera código
// Pix, "valida" pagamento ou promete liberação instantânea: o pedido é
// feito no canal oficial (salesChannel: e-mail hoje, WhatsApp só com
// número configurado), a chave Pix é combinada na conversa e a entrega é
// manual, depois da confirmação do comprovante.
interface ShopPackage {
  id: string;
  name: string;
  price: string;
  icon: string;
  badge?: string;
  popular?: boolean;
  items: string[];
}

const PACKAGES: ShopPackage[] = [
  {
    id: 'pkg_iniciante',
    name: 'Pacote Aspirante',
    price: formatBRL(PRICING.packages.aspiranteBRL),
    icon: '⚡',
    items: ['500 Moedas no Banco', '2x Energéticos NRG Focus', 'Bônus de Moral no Vestiário'],
  },
  {
    id: 'pkg_craque',
    name: 'Pacote Craque da Rodada',
    price: formatBRL(PRICING.packages.craqueBRL),
    icon: '🔥',
    popular: true,
    badge: 'Mais Popular',
    items: ['1.500 Moedas no Banco', '5x Energéticos NRG Power', '1x Chuteira Pro Sortida', 'Badge Craque no Perfil'],
  },
  {
    id: 'pkg_lendario',
    name: 'Pacote Galáctico',
    price: formatBRL(PRICING.packages.galacticoBRL),
    icon: '👑',
    items: ['4.000 Moedas no Banco', '10x Energéticos NRG Gold', '1x Chuteira Lendária Exclusiva'],
  },
  {
    id: 'pkg_vip_mensal',
    name: 'PRO Mensal (30 Dias)',
    price: PRO_MONTHLY_LABEL,
    icon: '💎',
    badge: 'Vantagem VIP',
    items: ['Começar em qualquer clube/divisão', 'Ligas da Europa, MLS e Saudita', 'Customização de clima nos estádios', 'Selo VIP no ranking', '30 dias de acesso PRO'],
  },
  {
    id: 'pkg_vip_vitalicio',
    name: 'PRO Vitalício (pagamento único)',
    price: PRO_LIFETIME_LABEL,
    icon: '👑',
    badge: 'Pagamento único',
    items: ['Começar em qualquer clube/divisão', 'Ligas da Europa, MLS e Saudita', 'Customização de clima nos estádios', 'Selo VIP no ranking', 'Sem mensalidade: paga uma vez'],
  },
];

function whatsappOrderUrl(pkg: ShopPackage): string {
  return salesContactHref(
    `Olá! Quero comprar o ${pkg.name} (${pkg.price}) no Bola na Rede: Carreira. ` +
      'Me passa a chave Pix e como envio o comprovante? Sei que a entrega é manual, após a confirmação do pagamento.',
  );
}

// Sem número de WhatsApp de vendas configurado, o canal real é o e-mail
// da chave Pix (mesmo destino do modal PRO) — o texto não pode prometer
// WhatsApp que não existe (P0 auditoria 21/12).
const CHANNEL = salesChannel();
const CHANNEL_LABEL = CHANNEL === 'whatsapp' ? 'WhatsApp' : 'e-mail';
const ORDER_LABEL = CHANNEL === 'whatsapp' ? 'Pedir no WhatsApp' : 'Pedir por e-mail (Pix)';

export default function LojaPixPage() {
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <AppHeader />
      <GuestBanner />

      <div className="flex-1 max-w-7xl w-full min-w-0 mx-auto flex flex-col md:flex-row pb-24 md:pb-8">
        <DesktopSidebar />

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 space-y-6">
          {/* Topo da Loja */}
          <div className="bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-zinc-900 p-6 rounded-2xl border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
            <div>
              <div className="flex items-center gap-2">
                <Crown className="w-6 h-6 text-amber-400" />
                <h1 className="text-xl md:text-2xl font-black">Loja de Itens & Passe VIP</h1>
              </div>
              <p className="text-xs md:text-sm text-zinc-400 mt-1">
                Pagamento automático em breve. Por enquanto a compra é manual pelo {CHANNEL_LABEL},
                com entrega {MANUAL_DELIVERY_DEADLINE}.
              </p>
            </div>

            <div className="flex items-center gap-2 bg-zinc-950/80 px-3 py-1.5 rounded-xl border border-zinc-800 text-xs text-zinc-400 shrink-0">
              <Clock3 className="w-4 h-4 text-amber-400" />
              <span>Entrega manual</span>
            </div>
          </div>

          {/* Aviso honesto do fluxo atual */}
          <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs md:text-sm text-amber-200">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
            <p>
              <strong>Pagamento em breve, entrega manual pelo {CHANNEL_LABEL}:</strong> esta página não
              gera código Pix nem libera itens automaticamente. Toque em um pacote para pedir pelo {CHANNEL_LABEL},
              combine a chave Pix na conversa, envie o comprovante e aguarde a entrega manual
              após a confirmação — prazo: {MANUAL_DELIVERY_DEADLINE}. Arrependimento em até 7 dias: <Link href="/termos" className="underline text-emerald-400 hover:text-emerald-300">ver Termos</Link>.
            </p>
          </div>

          {/* Grid de Pacotes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className={`relative flex flex-col justify-between p-5 rounded-2xl border transition-all ${
                  pkg.popular
                    ? 'bg-gradient-to-b from-zinc-900 to-emerald-950/30 border-emerald-500/60 shadow-lg shadow-emerald-950/40'
                    : 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                {pkg.badge && (
                  <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-zinc-950 shadow">
                    {pkg.badge}
                  </span>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-3xl p-2 rounded-xl bg-zinc-950 border border-zinc-800">{pkg.icon}</span>
                    <span className="font-extrabold text-lg md:text-xl text-emerald-400 font-mono">{pkg.price}</span>
                  </div>

                  <h3 className="font-bold text-sm md:text-base text-zinc-100 mt-3">{pkg.name}</h3>

                  <ul className="mt-3 space-y-1.5 text-xs text-zinc-300">
                    {pkg.items.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={whatsappOrderUrl(pkg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-5 w-full py-2.5 px-4 rounded-xl ${CHANNEL === 'whatsapp' ? 'bg-[#25D366] hover:bg-[#20ba5a]' : 'bg-emerald-500 hover:bg-emerald-400'} text-zinc-950 font-bold text-xs shadow-md transition active:scale-98 flex items-center justify-center gap-1.5`}
                >
                  <MessageCircle className="w-4 h-4" />
                  {ORDER_LABEL}
                </a>
              </div>
            ))}
          </div>

          {/* Como funciona */}
          <div className="bg-zinc-900/50 p-5 rounded-2xl border border-zinc-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-200">Como funciona a compra manual</h2>
              <Link href="/suporte" className="text-xs text-emerald-400 hover:underline">
                Precisa de ajuda?
              </Link>
            </div>

            <ol className="space-y-2.5 text-xs md:text-sm text-zinc-300">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black flex items-center justify-center shrink-0 text-[11px]">1</span>
                <span>Toque em <strong>{ORDER_LABEL}</strong> no pacote escolhido — a mensagem já vai pronta.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black flex items-center justify-center shrink-0 text-[11px]">2</span>
                <span>Na resposta, você recebe a chave Pix, paga no seu banco e envia o comprovante pelo mesmo canal.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black flex items-center justify-center shrink-0 text-[11px]">3</span>
                <span>Após a confirmação do pagamento, a entrega é feita manualmente {MANUAL_DELIVERY_DEADLINE}, pelo mesmo canal. Não é instantânea.</span>
              </li>
            </ol>
          </div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
