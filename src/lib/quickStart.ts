// ==============================================================================
// BOLA NA REDE: CARREIRA - COMEÇAR RÁPIDO (reel -> jogar)
// Lógica pura do quick-start: quem chega por /jogar ou /?play=1 cai no jogo em
// segundos, sem cadastro. Se já existe carreira salva, ela é preservada e o
// jogador só continua; carreira nova só é criada quando não há save nenhum.
// ==============================================================================

import type { Club, PlayerSpecialty, Position } from '@/types/game';

/** Rota curta pra divulgar em reel/story/bio: cria carreira padrão ou continua a salva. */
export const QUICK_PLAY_PATH = '/jogar';

/** URL pública do quick-start (usada também no texto de compartilhamento). */
export const QUICK_PLAY_URL = 'https://bolanarede.davirian.live/jogar';

/** Parâmetros da carreira rápida padrão (mesmos defaults do /new-career). */
export interface QuickStartCareerParams {
  name: string;
  nickname: string;
  age: number;
  position: Position;
  style: 'artilheiro';
  clubId: string;
  jerseyNumber: number;
  specialties: PlayerSpecialty[];
}

export type QuickStartDecision =
  | { action: 'continue' }
  | { action: 'create'; params: QuickStartCareerParams };

/**
 * Clube inicial da carreira rápida: primeiro clube da Série D da base
 * (plano grátis começa na D, igual ao /new-career). Sem Série D na base,
 * cai no primeiro clube disponível; base vazia usa o fallback histórico.
 */
export function pickQuickStartClubId(clubs: Record<string, Club> | undefined | null): string {
  const list = clubs ? Object.values(clubs) : [];
  const serieD = list.find((club) => club.division === 'D');
  return serieD?.id || list[0]?.id || 'agu_mar';
}

/**
 * Decide o que o quick-start faz com o estado atual.
 * Save existente (jogador ou treinador) NUNCA é sobrescrito: só continua.
 */
export function decideQuickStart(state: {
  playerProfile?: unknown;
  managerProfile?: unknown;
  clubs?: Record<string, Club> | null;
}): QuickStartDecision {
  if (state.playerProfile || state.managerProfile) {
    return { action: 'continue' };
  }
  return {
    action: 'create',
    params: {
      name: 'Novo Craque',
      nickname: 'Craque',
      age: 17,
      position: 'ATA',
      style: 'artilheiro',
      clubId: pickQuickStartClubId(state.clubs),
      jerseyNumber: 9,
      specialties: ['finishing', 'speed', 'dribbling'],
    },
  };
}

/** Aceita /?play=1 (link de reel) e variações óbvias: play, play=true, play=sim. */
export function isQuickPlaySearch(search: string | URLSearchParams): boolean {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const value = params.get('play');
  if (value === null) return false;
  return ['', '1', 'true', 'sim'].includes(value.trim().toLowerCase());
}
