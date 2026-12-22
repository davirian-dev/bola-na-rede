// ==============================================================================
// BOLA NA REDE: CARREIRA - COMPARTILHAR RESULTADO (WhatsApp)
// Texto pronto + link wa.me SEM número pessoal (quem recebe escolhe a conversa)
// e Web Share API quando o aparelho oferece (folha nativa inclui o WhatsApp).
// O link no texto é o quick-start /jogar: quem clica já cai jogando.
// ==============================================================================

import { QUICK_PLAY_URL } from './quickStart';

/** Link de compartilhamento do WhatsApp só com texto — nenhum número embutido. */
export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export interface RoundResultShareInput {
  week: number;
  homeName?: string;
  awayName?: string;
  homeGoals?: number;
  awayGoals?: number;
  competitionLabel?: string;
  playerName?: string;
  userGoals?: number;
  userAssists?: number;
  rating?: number;
  gameUrl?: string;
}

/** Texto do resultado da rodada (partida do clube do jogador ou folga). */
export function buildRoundResultShareText(input: RoundResultShareInput): string {
  const gameUrl = input.gameUrl || QUICK_PLAY_URL;
  const lines: string[] = [];

  if (input.homeName && input.awayName) {
    const competition = input.competitionLabel ? ` (${input.competitionLabel})` : '';
    lines.push(
      `⚽ Semana ${input.week}${competition} no Bola na Rede: ${input.homeName} ${input.homeGoals ?? 0} x ${input.awayGoals ?? 0} ${input.awayName}`,
    );
  } else {
    lines.push(`⚽ Semana ${input.week} no Bola na Rede: meu clube folgou nesta rodada.`);
  }

  const performance: string[] = [];
  if (input.userGoals) performance.push(`${input.userGoals} gol(s)`);
  if (input.userAssists) performance.push(`${input.userAssists} assistência(s)`);
  if (typeof input.rating === 'number') performance.push(`nota ${input.rating.toFixed(1)}`);
  if (performance.length > 0) {
    const who = input.playerName ? `${input.playerName}: ` : 'Minha atuação: ';
    lines.push(`⭐ ${who}${performance.join(' • ')}`);
  }

  lines.push(`Joga também, sem cadastro: ${gameUrl}`);
  return lines.join('\n');
}

const DIVISION_LABELS: Record<string,string> = { A:'Série A', B:'Série B', C:'Série C', D:'Série D', BASE:'Base', SUB20:'Sub-20', EUROPA:'Europa' };
export function divisionLabel(division?: string): string | undefined {
  if (!division) return undefined;
  return DIVISION_LABELS[division] ?? division.replace(/_/g,' ');
}
/** Gancho de história do cartão: 1 linha comparável, sem poluição. */
export function buildCareerHook(input:{division?:string;age?:number;trophies?:number;generation?:number}): string {
  const parts:string[]=[];
  const div=divisionLabel(input.division); if(div) parts.push(div);
  if(typeof input.age==='number') parts.push(`${input.age} anos`);
  if(typeof input.trophies==='number'&&input.trophies>0) parts.push(`${input.trophies} título(s)`);
  if(typeof input.generation==='number'&&input.generation>1) parts.push(`geração ${input.generation} do legado`);
  return parts.length?parts.join(' • '):'Da rua pro profissional';
}
export function buildCareerChallenge(division?:string): string {
  const div=divisionLabel(division);
  return div?`Alguém faz melhor na ${div}?`:'Alguém faz uma carreira melhor?';
}

export interface CareerShareInput {
  name: string;
  clubName?: string;
  roleLabel?: string;
  seasonYear?: number;
  trophies?: number;
  goals?: number;
  assists?: number;
  matches?: number;
  hook?: string;
  challenge?: string;
  gameUrl?: string;
}

/** Texto da carreira (cartinha) pra mandar no grupo. */
export function buildCareerShareText(input: CareerShareInput): string {
  const gameUrl = input.gameUrl || QUICK_PLAY_URL;
  const season = input.seasonYear ? ` na temporada ${input.seasonYear}` : '';
  const club = input.clubName ? ` pelo ${input.clubName}` : '';
  const lines: string[] = [`🏆 Minha carreira no Bola na Rede${season}: ${input.name}${club}`];

  const details: string[] = [];
  if (input.roleLabel) details.push(input.roleLabel);
  if (typeof input.matches === 'number') details.push(`${input.matches} jogo(s)`);
  if (typeof input.goals === 'number') details.push(`${input.goals} gol(s)`);
  if (typeof input.assists === 'number') details.push(`${input.assists} assistência(s)`);
  if (typeof input.trophies === 'number') details.push(`${input.trophies} título(s)`);
  if (details.length > 0) lines.push(details.join(' • '));
  if (input.hook) lines.push(input.hook);
  if (input.challenge) lines.push(input.challenge);

  lines.push(`Começa a tua em segundos, sem cadastro: ${gameUrl}`);
  return lines.join('\n');
}

export type ShareResultOutcome = 'shared' | 'cancelled' | 'whatsapp';

export interface ShareResultDeps {
  /** Web Share API (navigator.share), quando disponível. */
  share?: (data: { title?: string; text: string }) => Promise<void>;
  /** Abre o link wa.me (fallback sem Web Share ou se ela falhar). */
  openWhatsApp?: (url: string) => void;
}

function defaultDeps(): ShareResultDeps {
  return {
    share:
      typeof navigator !== 'undefined' && typeof navigator.share === 'function'
        ? (data) => navigator.share(data)
        : undefined,
    openWhatsApp: (url) => {
      if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer');
    },
  };
}

/**
 * Compartilha o texto: Web Share API primeiro (no celular a folha nativa
 * inclui o WhatsApp); sem ela — ou se ela falhar — abre o wa.me com o texto.
 * Cancelar a folha nativa NÃO abre o WhatsApp por cima.
 */
export async function shareResultText(
  input: { title?: string; text: string },
  deps: ShareResultDeps = {},
): Promise<ShareResultOutcome> {
  const fallback = defaultDeps();
  const share = 'share' in deps ? deps.share : fallback.share;
  const openWhatsApp = deps.openWhatsApp ?? fallback.openWhatsApp;

  if (typeof share === 'function') {
    try {
      await share({ title: input.title, text: input.text });
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
      // Falha da Web Share (ex.: sem gesto do usuário) cai pro wa.me abaixo.
    }
  }

  openWhatsApp?.(buildWhatsAppShareUrl(input.text));
  return 'whatsapp';
}
