# Pagamentos — estado atual e caminho para o Mercado Pago

## Estado atual: manual, sem fingimento

- A **loja** (`/loja-pix`) não gera código Pix copia-e-cola, não simula
  "validação" de pagamento e não promete liberação instantânea. O botão de
  cada pacote chama no WhatsApp com o pedido pronto; a chave Pix é combinada
  na conversa, o comprador envia o comprovante e a **entrega é manual, após
  a confirmação** de quem vende.
- O **PRO** (modal PRO, modal de doação e aba de apoio em `/online`) também
  não é mais ativado por clique em "já fiz o Pix". A chave Pix exibida é a
  mesma de antes (`NEXT_PUBLIC_PIX_KEY` ou o padrão já público no código) e
  a ativação é manual, depois da conferência do comprovante no WhatsApp.
- Nenhuma cobrança automática existe hoje. `src/lib/payments.ts` é o ponto
  único onde ela vai nascer e, por enquanto, sempre recusa de forma
  explícita (`not_configured` / `disabled` / `not_implemented`).

Limitação conhecida: o plano PRO ainda vive no estado do cliente
(`planTier` no store/save local). Isso é uma trava de interface, não de
segurança — a liberação de verdade precisa ser decidida no servidor quando
o pagamento automático entrar.

## Variáveis (documentadas vazias em `.env.example`)

- `MERCADO_PAGO_ACCESS_TOKEN` — segredo **só de servidor**, nunca
  `NEXT_PUBLIC_`, nunca em chat/print/commit.
- `MERCADO_PAGO_ENABLED` — só `true` quando o fluxo abaixo estiver pronto
  e testado. Token + flag sem fluxo implementado continuam no manual.

## Para ligar a cobrança automática (checklist)

1. Criar a aplicação no Mercado Pago e guardar o token pelo caminho seguro
   (variável de ambiente do servidor).
2. Implementar `createAutomaticPixCharge` em `src/lib/payments.ts` chamando
   a API de pagamentos Pix do Mercado Pago a partir de uma rota de servidor
   (nunca do cliente), com chave de idempotência por pedido.
3. Guardar o pedido no servidor (pacote, valor, status `pending`, id da
   cobrança) antes de mostrar o código Pix ao comprador.
4. Webhook do Mercado Pago com verificação de assinatura: só marcar
   `approved` e entregar o item/PRO quando o pagamento estiver aprovado de
   verdade. Expiração/cancelamento também tratados.
5. Testar em sandbox de ponta a ponta (pago, expirado, webhook repetido,
   valor divergente) antes de `MERCADO_PAGO_ENABLED=true`.
6. Só então trocar os textos da loja/PRO de "entrega manual" para o fluxo
   automático — e apenas para o que estiver comprovadamente funcionando.
