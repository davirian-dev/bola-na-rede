'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ChevronRight, ChevronLeft, X } from 'lucide-react';
import { useModalDismiss } from '@/hooks/useModalDismiss';
import { useGameStore } from '@/store/gameStore';

interface QuickTutorialProps {
  forceOpen?: boolean;
  /** Primeiro lance: não bloqueia a entrada; tutorial aparece na próxima visita. */
  suppressAutoOpen?: boolean;
  onClose?: () => void;
}

const STEPS = [
  {
    title: 'Da rua pra Europa!',
    subtitle: 'Sua jornada começa criança, com um sonho',
    icon: '🌱',
    text: 'Você começa na rua, na quadra e no campo de terra. Passa na peneira, entra na base (Copinha/Sub-20), vira profissional e pode chegar à Europa e à seleção. Ou comanda o time como treinador, da Série D à elite.',
  },
  {
    title: 'Um dedo decide o lance',
    subtitle: 'Gesto simples, feito pro celular',
    icon: '👆',
    text: 'Arraste pra mirar e solte pra chutar ou passar. Deslize sem soltar pra tabelar com os companheiros até o gol. Toque sozinho não executa — e sempre tem botão alternativo se preferir.',
  },
  {
    title: 'Na partida, os 22 se mexem',
    subtitle: 'Bloco, pressão e saída de bola',
    icon: '🏟️',
    text: 'O anel dourado é você, com nome e fôlego. O losango azul marca o companheiro mais perto da bola (próxima troca), o time inteiro desloca com a bola e o defensor mais próximo contém sem dar bote seco. Depois de gol, a bola volta pro centro: saída de bola travada por um instante.',
  },
  {
    title: 'Freestyle, X1 e altinha',
    subtitle: 'Criatividade vale mais que repetição',
    icon: '🔥',
    text: 'No Centro de Treinamento tem Circuito da Praia, X1, X2, Rua 4x4, campeonato de freestyle e altinha. Varie os truques pra subir o combo, desbloqueie dribles e comemorações com conchas.',
  },
  {
    title: 'Do celular básico ao top',
    subtitle: 'Qualidade você escolhe',
    icon: '📱',
    text: 'Em Qualidade, deixe Automático ou escolha Básico pra economizar bateria e Ultra pra ver tudo no máximo. Seu save fica guardado no aparelho — exporte no painel pra não perder a carreira.',
  },
];

const MANAGER_STEPS = [
  {
    title: 'Você é o treinador',
    subtitle: 'Da Série D à elite, a prancheta é tua',
    icon: '👔',
    text: 'Escale o time, escolha formação e postura, e comande as substituições. Resultado ruim derruba a confiança da diretoria — demissão existe.',
  },
  {
    title: 'Mercado e olheiros',
    subtitle: 'Contratar e vender é teu papel',
    icon: '💼',
    text: 'No Mercado da Bola você contrata reforços e vende atletas do seu clube, dentro da janela (semanas 1–6 e 22–26). Olheiros mostram joias reais de outros clubes — proposta abaixo de 80% do valor é recusada.',
  },
  {
    title: 'Semana sem jogo? Pula',
    subtitle: 'Série D tem muita folga',
    icon: '⏩',
    text: 'Quando o clube folga, o botão principal atravessa as semanas vazias até a semana do jogo de uma vez — e para se aparecer decisão pra você.',
  },
  {
    title: 'Save neste aparelho',
    subtitle: 'Backup é tua rede de segurança',
    icon: '📱',
    text: 'A carreira fica salva neste aparelho (visitante sem nuvem). Exporte o backup no painel antes de trocar de celular ou limpar o navegador.',
  },
];

export function QuickTutorial({ forceOpen = false, suppressAutoOpen = false, onClose }: QuickTutorialProps) {
  const mode = useGameStore((s) => s.mode);
  const STEPS_ACTIVE = mode === 'manager' ? MANAGER_STEPS : STEPS;
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const nextButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const seen = localStorage.getItem('bnr_tutorial_seen');
    if (forceOpen || (!seen && !suppressAutoOpen)) {
      const timer = setTimeout(() => setIsOpen(true), 0);
      return () => clearTimeout(timer);
    }
  }, [forceOpen, suppressAutoOpen]);

  const handleDismiss = () => {
    setIsOpen(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bnr_tutorial_seen', 'true');
    }
    if (onClose) onClose();
  };

  useModalDismiss(isOpen, handleDismiss);

  const handleNext = () => {
    if (currentStep < STEPS_ACTIVE.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      handleDismiss();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    }
  };

// Acessibilidade: foco no botão principal ao abrir e setas navegam.
  useEffect(() => {
    if (!isOpen) return;
    nextButtonRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // handleNext/handlePrev dependem do passo atual; re-registra a cada passo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentStep]);

  if (!isOpen) return null;

  const step = STEPS_ACTIVE[currentStep];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div role="dialog" aria-modal="true" aria-labelledby="bnr-tutorial-title" className="bnr-card relative w-full max-w-md border-emerald-500/40 rounded-[1.75rem] p-5 sm:p-6 shadow-2xl flex flex-col items-center text-center space-y-4">
        {/* Botão fechar */}
        <button
          onClick={handleDismiss}
          className="absolute top-3 right-3 p-2.5 min-w-[44px] min-h-[44px] rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary transition"
          aria-label="Fechar tutorial"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Indicador de Passos */}
        <div className="flex gap-1.5 mb-1" role="progressbar" aria-label="Progresso do tutorial" aria-valuemin={1} aria-valuemax={STEPS_ACTIVE.length} aria-valuenow={currentStep + 1}>
          {STEPS_ACTIVE.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === currentStep ? 'w-6 bg-emerald-400' : 'w-2 bg-secondary'
              }`}
            />
          ))}
        </div>

        {/* Ícone */}
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-3xl shadow-lg">
          {step.icon}
        </div>

        {/* Textos */}
        <div className="space-y-1.5">
          <span className="bnr-eyebrow">
            Passo {currentStep + 1} de {STEPS_ACTIVE.length} · menos de 1 min
          </span>
          <h2 id="bnr-tutorial-title" className="font-display text-xl md:text-2xl font-black text-foreground">{step.title}</h2>
          <p className="text-sm text-muted-foreground font-semibold">{step.subtitle}</p>
        </div>

        <p className="text-sm text-foreground/90 leading-relaxed bg-secondary/60 p-4 rounded-2xl border border-border">
          {step.text}
        </p>

        {/* Navegação */}
        <div className="w-full flex items-center justify-between pt-2">
          {currentStep > 0 ? (
            <button
              onClick={handlePrev}
              className="px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground transition flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </button>
          ) : (
            <button onClick={handleDismiss} className="px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground transition">Pular</button>
          )}

          <button
            ref={nextButtonRef}
            onClick={handleNext}
            className="px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-black text-sm shadow-md transition flex items-center gap-1.5 active:scale-95"
          >
            {currentStep === STEPS_ACTIVE.length - 1 ? 'Começar a Jogar!' : 'Próximo'}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
