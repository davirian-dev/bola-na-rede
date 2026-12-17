'use client';

// Botão de compartilhar resultado/carreira: Web Share API quando o aparelho
// oferece (folha nativa inclui o WhatsApp), senão abre wa.me com o texto
// pronto — sem nenhum número pessoal embutido.

import React from 'react';
import { MessageCircle } from 'lucide-react';
import { shareResultText } from '@/lib/shareResult';

interface WhatsAppShareButtonProps {
  /** Texto pronto que vai pra conversa/grupo. */
  text: string;
  title?: string;
  label?: string;
  className?: string;
}

export function WhatsAppShareButton({
  text,
  title = 'Bola na Rede: Carreira',
  label = 'Compartilhar no WhatsApp',
  className = '',
}: WhatsAppShareButtonProps) {
  return (
    <button
      type="button"
      onClick={() => {
        void shareResultText({ title, text });
      }}
      className={`py-2.5 px-5 rounded-xl bg-[#25D366] hover:bg-[#1fb857] text-zinc-950 font-black text-xs flex items-center justify-center gap-2 shadow-md transition-transform active:scale-95 cursor-pointer ${className}`}
    >
      <MessageCircle className="w-4 h-4" />
      {label}
    </button>
  );
}
