'use client';

// Última linha de defesa: se até o layout raiz quebrar, esta tela substitui
// o documento inteiro. Por isso é autossuficiente — estilos inline na
// identidade do jogo, sem depender de CSS global, fontes ou componentes.

import React, { useEffect } from 'react';

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const handleRetry = () => {
    if (retry) retry();
    else if (reset) reset();
    else window.location.reload();
  };

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
          boxSizing: 'border-box',
          backgroundColor: '#09130d',
          color: '#f4fbf6',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <title>Erro inesperado | Bola na Rede: Carreira</title>
        <main
          role="alert"
          style={{
            width: '100%',
            maxWidth: '448px',
            boxSizing: 'border-box',
            borderRadius: '24px',
            backgroundColor: '#0f1f15',
            border: '1px solid #1f3d2a',
            padding: '32px',
            textAlign: 'center',
          }}
        >
          <p
            style={{
              margin: '0 0 8px',
              fontSize: '11px',
              fontWeight: 900,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#fbbf24',
            }}
          >
            Erro inesperado
          </p>
          <h1 style={{ margin: '0 0 12px', fontSize: '30px', fontWeight: 900 }}>
            A bola saiu pela lateral
          </h1>
          <p style={{ margin: '0 0 24px', fontSize: '14px', lineHeight: 1.6, color: '#8aa393' }}>
            Algo deu errado ao abrir o jogo. Sua carreira continua salva neste navegador —
            tente de novo.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            style={{
              border: 0,
              borderRadius: '12px',
              backgroundColor: '#10b981',
              color: '#042918',
              padding: '12px 20px',
              fontSize: '12px',
              fontWeight: 900,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            Tentar de novo
          </button>
          <p
            style={{
              margin: '24px 0 0',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#8aa393',
            }}
          >
            Bola na Rede: Carreira
          </p>
        </main>
      </body>
    </html>
  );
}
