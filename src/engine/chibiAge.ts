import type { CharacterAvatar } from '@/types/game';
import type { GraphicsQualityPreset } from '@/engine/momentPhysics';

export type ChibiAgePhase = 'crianca' | 'base' | 'adulto' | 'auge' | 'veterano' | 'lenda';
export type Chibi3dScene =
  | 'campo'
  | 'apresentacao'
  | 'terno'
  | 'chute'
  | 'comemoracao'
  | 'embaixadinha'
  | 'volta-ao-mundo'
  | 'arco-iris'
  | 'giro-pe'
  | 'sole-stall'
  | 'bola-cabeca';
/** Movimentos 3D autorais (public/chibi3d/movimentos.js), camada sobre o Idle. */
export const CHIBI_MOVES = [
  { id: '', label: 'Parado' },
  { id: 'corrida', label: 'Corrida' },
  { id: 'conducao', label: 'Condução' },
  { id: 'passe', label: 'Passe' },
  { id: 'cabecada', label: 'Cabeçada' },
  { id: 'comemoracao', label: 'Comemoração' },
  { id: 'embaixadinha', label: 'Embaixadinha' },
  { id: 'elastico', label: 'Elástico' },
  { id: 'drible', label: 'Drible' },
  { id: 'chapeu', label: 'Chapéu' },
  { id: 'goleiro', label: 'Goleiro' },
  { id: 'carrinho', label: 'Carrinho' },
  { id: 'around', label: 'Around' },
  { id: 'clipper', label: 'Clipper' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'danca', label: 'Dança' },
  { id: 'bicicleta', label: 'Bicicleta' },
  { id: 'voleio', label: 'Voleio' },
  { id: 'akka', label: 'Akka' },
  { id: 'tristeza', label: 'Tristeza' },
  { id: 'lateral', label: 'Lateral' },
  { id: 'penalti', label: 'Pênalti' },
  { id: 'dominio', label: 'Domínio' },
  { id: 'queda', label: 'Queda' },
  { id: 'cartao', label: 'Cartão' },
  { id: 'pegada', label: 'Pegada' },
  { id: 'lancamento', label: 'Lançamento' },
  { id: 'chuteforte', label: 'Chute forte' },
] as const;
export type ChibiMove = (typeof CHIBI_MOVES)[number]['id'];

export const CHIBI_AGE_PHASES: { id: ChibiAgePhase; label: string; age: number }[] = [
  { id: 'crianca', label: 'Rua', age: 10 },
  { id: 'base', label: 'Base', age: 16 },
  { id: 'adulto', label: 'Adulto', age: 21 },
  { id: 'auge', label: 'Auge', age: 28 },
  { id: 'veterano', label: 'Veterano', age: 35 },
  { id: 'lenda', label: 'Lenda', age: 40 },
];

/** Fase visual acompanha a idade da carreira (criança da rua -> lenda). */
export function chibiAgePhase(age: number | undefined): ChibiAgePhase {
  const a = Number.isFinite(age) ? Number(age) : 21;
  if (a <= 13) return 'crianca';
  if (a <= 18) return 'base';
  if (a <= 24) return 'adulto';
  if (a <= 32) return 'auge';
  if (a <= 37) return 'veterano';
  return 'lenda';
}

export function chibiAgeLabel(age: number | undefined): string {
  const phase = chibiAgePhase(age);
  return CHIBI_AGE_PHASES.find((p) => p.id === phase)?.label ?? 'Adulto';
}

/** Básico nunca baixa o pacote 3D; Equilibrado/Alto/Ultra carregam. */
export function shouldLoadChibi3d(preset: GraphicsQualityPreset): boolean {
  return preset !== 'basico';
}

/**
 * Ação do sprite antigo -> movimento do chibi 3D personalizado.
 * Causa raiz do boneco genérico (cabelo claro) na Altinha/Arena: o DOM
 * usava o pacote sprite assado, que só recolore o kit — pele/cabelo/barba
 * do avatar nunca chegavam. Todo DOM agora passa por este mapa pro 3D.
 */
export function chibiMoveForAction(action: string | undefined): ChibiMove {
  switch (action) {
    case 'corrida': return 'corrida';
    case 'chute': return 'chuteforte';
    case 'comemoracao': return 'comemoracao';
    case 'embaixadinha': return 'embaixadinha';
    case 'truque': return 'drible';
    case 'equilibrio': return 'dominio';
    case 'piscar': case 'respiracao': case undefined: return '';
    default: {
      const hit = CHIBI_MOVES.find((m) => m.id === action);
      return hit ? hit.id : '';
    }
  }
}

export interface Chibi3dState {
  scene: Chibi3dScene;
  age: ChibiAgePhase;
  name: string;
  number: string;
  kit: string;
  hair: 'cornrows' | 'fade' | 'moicano' | 'none';
  hairColor: string;
  skin: string;
  beard: 'none' | 'cavanhaque' | 'cheia';
  tattoo: boolean;
  move: ChibiMove;
}

/** Corte 2D -> cabelo do boneco 3D: as duas seções do modal andam juntas. */
export function chibiHairForHairStyle(hairStyle: string | undefined): 'cornrows' | 'fade' | 'moicano' | 'none' {
  if (hairStyle === 'dreads' || hairStyle === 'afro' || hairStyle === 'tranca') return 'cornrows';
  if (hairStyle === 'bald') return 'none';
  return 'fade';
}

export function chibi3dState(
  avatar: CharacterAvatar | undefined,
  opts: { age?: number; name?: string; number?: number; kitColor?: string; scene?: Chibi3dScene; move?: ChibiMove } = {},
): Chibi3dState {
  const legacyHair = chibiHairForHairStyle(avatar?.hairStyle);
  return {
    scene: opts.scene ?? (avatar?.clothingStyle === 'suit' ? 'terno' : 'campo'),
    age: chibiAgePhase(opts.age),
    name: (opts.name || 'JOGADOR').toUpperCase().slice(0, 12),
    number: String(Math.max(1, Math.min(99, Math.round(opts.number || avatar?.jerseyNumber || 10)))),
    kit: avatar?.kitColor || opts.kitColor || '#16a34a',
    hair: avatar?.chibiHair ?? legacyHair,
    hairColor: avatar?.hairColor || '#140d08',
    skin: avatar?.skinTone || '#c68642',
    beard: avatar?.facialHair === 'beard'
      ? 'cheia'
      : avatar?.facialHair === 'none' || !avatar?.facialHair
        ? 'none'
        : 'cavanhaque',
    tattoo: avatar?.tattoo ?? true,
    move: opts.move ?? '',
  };
}
