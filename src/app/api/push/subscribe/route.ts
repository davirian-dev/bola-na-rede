// Endpoint de assinaturas push — estrutura pronta, envio AINDA NÃO ligado.
//
// Estado honesto atual: não há par de chaves VAPID configurado nem tabela
// para guardar assinaturas, então este endpoint responde 501
// "not_configured" e a UI mostra as notificações como indisponíveis sem
// pedir permissão ao usuário. Nenhuma assinatura é aceita e descartada em
// silêncio.
//
// Para ligar de verdade (ver docs/push-notifications.md):
// 1. Gerar o par VAPID e configurar NEXT_PUBLIC_VAPID_PUBLIC_KEY (cliente),
//    VAPID_PRIVATE_KEY e VAPID_SUBJECT (só servidor, nunca NEXT_PUBLIC_).
// 2. Criar onde guardar as assinaturas (ex.: tabela no Supabase com
//    endpoint único + keys p256dh/auth + user_id opcional).
// 3. Implementar POST (upsert), DELETE (remover) e o envio com a lib
//    `web-push`, removendo os 501 abaixo.

function pushServerConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim() &&
      process.env.VAPID_SUBJECT?.trim(),
  );
}

function notConfigured() {
  return Response.json(
    {
      available: false,
      reason: pushServerConfigured() ? 'storage_not_implemented' : 'not_configured',
    },
    { status: 501 },
  );
}

/** A UI consulta antes de oferecer o opt-in. */
export async function GET() {
  return notConfigured();
}

export async function POST() {
  return notConfigured();
}

export async function DELETE() {
  return notConfigured();
}
