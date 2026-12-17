# Notificações push (PWA) — infraestrutura e estado atual

## Estado atual: desligado, de forma honesta

Não há par de chaves VAPID configurado nem lugar no servidor para guardar
assinaturas. Por isso:

- A UI de opt-in (modal "Baixar Bola na Rede", `NotificationOptIn`) mostra
  **"Indisponível por enquanto"** com o botão desabilitado.
- `Notification.requestPermission()` **nunca** é chamado nesse estado.
- `GET/POST/DELETE /api/push/subscribe` respondem `501` com
  `{ available: false, reason: "not_configured" }`.
- O service worker (`public/sw.js`) já tem os handlers `push`,
  `notificationclick` e `pushsubscriptionchange`, mas sem assinatura eles
  nunca disparam.

Nenhuma chave foi inventada ou commitada. As variáveis estão documentadas
(vazias) em `.env.example`.

## O que já está pronto

| Peça | Onde |
| --- | --- |
| Handler `push` (título/corpo truncados, URL só do próprio site) | `public/sw.js` |
| `notificationclick` (foca aba aberta ou abre a rota) | `public/sw.js` |
| Validação da chave pública (formato P-256, placeholder recusado) | `src/lib/push.ts` |
| Opt-in só no clique, com desligar no mesmo lugar | `src/components/layout/NotificationOptIn.tsx` |
| Endpoint de assinatura (stub honesto 501) | `src/app/api/push/subscribe/route.ts` |
| Testes da validação de chave | `src/lib/__tests__/push.test.ts` |

Se o servidor recusar guardar a assinatura depois do `subscribe()`, o
cliente desfaz a assinatura no aparelho — ninguém fica "assinado" sem
ninguém do outro lado.

## Para ligar de verdade (passo a passo)

1. Gerar o par VAPID uma única vez (guardar a privada como segredo):

   ```bash
   npx web-push generate-vapid-keys
   ```

2. Configurar no ambiente de produção (ex.: Vercel), **sem colar a privada
   em chat/print/commit**:

   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` — chave pública (vai para o cliente).
   - `VAPID_PRIVATE_KEY` — chave privada, só servidor.
   - `VAPID_SUBJECT` — contato, ex.: `mailto:voce@exemplo.com`.

3. Criar onde guardar as assinaturas (sugestão: tabela no Supabase com
   `endpoint` único, `keys_p256dh`, `keys_auth`, `user_id` opcional,
   `created_at`; RLS sem leitura pública).

4. Implementar em `src/app/api/push/subscribe/route.ts`: `GET` retorna
   `{ available: true }`, `POST` faz upsert da assinatura, `DELETE` remove
   pelo `endpoint`. Remover os `501`.

5. Enviar com a lib `web-push` a partir do servidor, payload JSON
   `{ "title": "...", "body": "...", "url": "/dashboard", "tag": "..." }`,
   tratando `404/410` removendo a assinatura morta.

6. Regras de uso: só para quem deu opt-in, conteúdo do jogo (rodada,
   desafios, novidades), frequência baixa, e o desligar continua na UI.

## Observações de plataforma

- iPhone/iPad: push web só funciona com o PWA instalado na tela de início
  (iOS 16.4+). A UI avisa isso quando o navegador não suporta.
- A permissão negada no navegador não pode ser revertida pelo site; a UI
  orienta ajustar nas configurações do site.
