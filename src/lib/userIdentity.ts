// Identidade do usuário em eventos de partida (gol/assistência/cartão).
//
// Bug 28/12/2026: no modo técnico não existe playerProfile, então
// `s.assistPlayerId === playerProfile?.id` comparava undefined === undefined
// e todo gol sem assistência ganhava selo "Sua Assist!". Evento só é do
// usuário no modo jogador, com id real dos dois lados.

export type CareerMode = 'player' | 'manager';

export function isUserPlayerEvent(
  mode: CareerMode,
  userPlayerId: string | undefined | null,
  eventPlayerId: string | undefined | null,
): boolean {
  return mode === 'player' && !!userPlayerId && !!eventPlayerId && eventPlayerId === userPlayerId;
}

export function countUserPlayerEvents(
  mode: CareerMode,
  userPlayerId: string | undefined | null,
  scorers: readonly { playerId?: string; assistPlayerId?: string }[] | undefined,
  kind: 'goal' | 'assist',
): number {
  if (!scorers) return 0;
  return scorers.filter((s) =>
    isUserPlayerEvent(mode, userPlayerId, kind === 'goal' ? s.playerId : s.assistPlayerId),
  ).length;
}
