import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Scale, FileText } from 'lucide-react';
import { salesChannel, salesContactHref } from '@/lib/whatsappSales';

// Canal oficial único: o mesmo da Loja Pix e do Suporte (salesChannel).
// Hoje é e-mail; se o número de vendas for configurado, vira WhatsApp
// em todas as páginas ao mesmo tempo.
const CHANNEL_LABEL = salesChannel() === 'whatsapp' ? 'WhatsApp' : 'e-mail';
const SUPPORT_URL = salesContactHref('Olá! Preciso de suporte no Bola na Rede: Carreira. Meu caso é: ');
const REFUND_URL = salesContactHref(
  'Olá! Quero pedir reembolso/arrependimento (7 dias) de uma compra no Bola na Rede: Carreira. O item e a data da compra são: ',
);

export const metadata: Metadata = {
  title: 'Termos de Uso | Bola na Rede: Carreira',
  description: 'Termos de uso e condições gerais do jogo Bola na Rede: Carreira.',
  robots: { index: true, follow: true },
  alternates: { canonical: 'https://bolanarede.davirian.live/termos' },
};

export default function TermosPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center p-4 md:p-8 font-sans">
      <div className="w-full max-w-3xl space-y-8 my-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o Início
        </Link>

        <div className="flex items-center gap-3 border-b border-zinc-800 pb-5">
          <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400">
            <Scale className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Termos de Uso</h1>
            <p className="text-xs md:text-sm text-zinc-400 mt-0.5">Última atualização: 26 de Dezembro de 2026</p>
          </div>
        </div>

        <div className="space-y-6 text-sm text-zinc-300 leading-relaxed bg-zinc-900/60 p-6 md:p-8 rounded-2xl border border-zinc-800/80 shadow-xl">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">1.</span> Natureza do Serviço e Jogo Virtual
            </h2>
            <p>
              O <strong>Bola na Rede: Carreira</strong> é um simulador interativo de carreira futebolística gratuito com compras opcionais no modelo Freemium/Pro. Todas as moedas, energéticos (NRG), chuteiras, bolas e troféus conquistados no jogo constituem ativos estritamente virtuais, sem valor monetário, de troca ou resgate no mundo real.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">2.</span> Plano VIP & Transações Digitais via Pix
            </h2>
            <p>
              O PRO custa R$ 4,90/mês ou R$ 9,90 vitalício (pagamento único); pacotes de itens têm preço exibido na Loja Pix. Enquanto o pagamento automático não estiver disponível, a compra é manual pelo canal oficial de vendas (hoje: {CHANNEL_LABEL}, o mesmo da Loja Pix e da página de Suporte): você pede por esse canal, recebe a chave Pix, paga no seu banco e envia o comprovante pelo mesmo canal. A entrega/ativação é manual, em até 24h úteis após a confirmação do comprovante — não é instantânea. Confira sempre o nome do recebedor no app do banco antes de confirmar o Pix.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">3.</span> Idade Mínima e Contas
            </h2>
            <p>
              O acesso é recomendado para usuários a partir de 13 anos. Para compras ou transações por menores de 18 anos, é necessária a supervisão ou autorização expressa dos responsáveis legais.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">4.</span> Conduta no Ranking e na Arena
            </h2>
            <p>
              É estritamente vedado o uso de scripts maliciosos, exploração de brechas de rede ou engenharia reversa para manipulação de pontuação de ELO ou do placar da Arena X1 (contra a CPU). Violações resultarão em reinicialização do cartel online ou suspensão permanente do acesso.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">5.</span> Propriedade Intelectual e Isenção de Marcas
            </h2>
            <p>
              Os nomes de clubes, atletas e marcas fictícias inseridos no projeto destinam-se ao contexto lúdico de simulação esportiva sob os preceitos de uso justo. Nomes de equipamentos como chuteiras utilizam identificadores autorais e autônomos.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">6.</span> Arrependimento e Reembolso
            </h2>
            <p>
              Conforme o art. 49 do Código de Defesa do Consumidor, você pode desistir da compra em até 7 dias corridos contados da contratação, pelo canal oficial (hoje: {CHANNEL_LABEL} — o mesmo canal da compra), com reembolso integral do valor pago via Pix. É só chamar por esse canal: <a href={REFUND_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-emerald-400 underline">pedir reembolso pelo canal oficial</a> ou abrir a <Link href="/suporte" className="font-bold text-emerald-400 underline">página de Suporte</Link>, que traz esse mesmo canal clicável no topo. Atenção: o formulário da página de Suporte é só um registro salvo no seu aparelho e não envia o pedido — o reembolso é pedido pelo canal oficial. Se o item já tiver sido entregue e consumido por completo dentro desse prazo, fale com o suporte pelo <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-emerald-400 underline">canal oficial</a>: a gente resolve caso a caso, sem letra miúda. Se a entrega manual atrasar além de 24h úteis após o comprovante confirmado, você pode pedir o reembolso integral a qualquer momento.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">7.</span> Save, Ranking e Limites do Serviço
            </h2>
            <p>
              A carreira fica salva neste aparelho (visitante sem nuvem), em até 3 slots, com backup exportável. Aba anônima/privada apaga o save ao fechar; limpar dados do navegador também. A Arena X1 é contra a CPU, sem PvP online. Pontos do ranking são calculados no aparelho e enviados à nuvem sem validação de servidor nesta versão — o placar é da comunidade, não prova oficial de desempenho.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <span className="text-emerald-400 font-mono">8.</span> Foro de Resolução de Conflitos
            </h2>
            <p>
              Estes termos são regidos pelas leis da República Federativa do Brasil, elegendo-se o foro da comarca de São Paulo/SP para dirimir eventuais controvérsias.
            </p>
          </section>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-400 pt-4 border-t border-zinc-800/80">
          <span>Bola na Rede: Carreira &copy; 2026</span>
          <Link href="/privacidade" className="text-emerald-400 hover:underline">
            Ver Política de Privacidade
          </Link>
        </div>
      </div>
    </div>
  );
}
