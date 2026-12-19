// ==============================================================================
// BOLA NA REDE: MODELO DE OVR PONDERADO (src/lib/ovrModel.ts)
// Adaptado do modelo EA FC / eFootball trazido por Davi (19/12/2026):
// ninguém define OVR na mão — 6 macroatributos (RIT/CHU/PAS/DRI/DEF/FIS)
// derivados dos 14 atributos do jogo + pesos por posição calculam tudo.
// Reputação dá +1..+3 (estrela consagrada), seta de forma estilo PES mexe
// no OVR efetivo da partida, time exibe ATA/MEI/DEF + geral com bônus de
// banco, seleção tem entrosamento menor que clube.
// Adaptações anti-hierarquia (regra do jogo): forma e encaixe do técnico
// têm teto na força efetiva p/ tabela não virar determinística.
// ==============================================================================

import type { Club, Player, PlayerAttributes, Position } from '@/types/game';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export interface MacroAttributes {
  rit: number; // Ritmo
  chu: number; // Chute
  pas: number; // Passe
  dri: number; // Drible
  def: number; // Defesa
  fis: number; // Físico
}

/** 14 atributos do jogo -> 6 macroatributos estilo EA FC. */
export function macroAttributes(attrs: PlayerAttributes): MacroAttributes {
  const a = (v: number | undefined, fallback = 50) => (typeof v === 'number' && v > 0 ? v : fallback);
  const pace = a(attrs.pace);
  const dribbling = a(attrs.dribbling);
  const defending = a(attrs.defending);
  const tackling = a(attrs.tackling, defending);
  const attacking = a(attrs.attacking, a(attrs.shooting));
  const finishing = a(attrs.finishing, a(attrs.shooting));
  const passing = a(attrs.passing);
  const positioning = a(attrs.positioning, a(attrs.gkPositioning));
  const heading = a(attrs.heading, a(attrs.physical));
  const crossing = a(attrs.crossing, passing);
  const shooting = a(attrs.shooting);
  const jumping = a(attrs.jumping, a(attrs.physical));
  const playmaker = a(attrs.playmaker, a(attrs.vision));
  const physical = a(attrs.physical, (jumping + heading) / 2);
  return {
    rit: pace,
    chu: finishing * 0.45 + shooting * 0.35 + attacking * 0.2,
    pas: passing * 0.45 + playmaker * 0.35 + crossing * 0.2,
    dri: dribbling * 0.85 + pace * 0.15,
    def: defending * 0.45 + tackling * 0.35 + positioning * 0.2,
    fis: jumping * 0.4 + heading * 0.35 + physical * 0.25,
  };
}

/** Pesos por posição (modelo trazido por Davi, soma = 1 em cada linha). */
export const POSITION_WEIGHTS: Record<Exclude<Position, 'GOL'>, MacroAttributes> = {
  ATA: { rit: 0.15, chu: 0.35, pas: 0.1, dri: 0.2, def: 0.05, fis: 0.15 },
  PE: { rit: 0.25, chu: 0.2, pas: 0.15, dri: 0.3, def: 0.05, fis: 0.05 },
  PD: { rit: 0.25, chu: 0.2, pas: 0.15, dri: 0.3, def: 0.05, fis: 0.05 },
  MEI: { rit: 0.1, chu: 0.2, pas: 0.3, dri: 0.3, def: 0.05, fis: 0.05 },
  MC: { rit: 0.1, chu: 0.15, pas: 0.25, dri: 0.2, def: 0.15, fis: 0.15 },
  VOL: { rit: 0.1, chu: 0.05, pas: 0.2, dri: 0.1, def: 0.35, fis: 0.2 },
  ZAG: { rit: 0.1, chu: 0.05, pas: 0.1, dri: 0.05, def: 0.45, fis: 0.25 },
  LE: { rit: 0.25, chu: 0.05, pas: 0.2, dri: 0.15, def: 0.25, fis: 0.1 },
  LD: { rit: 0.25, chu: 0.05, pas: 0.2, dri: 0.15, def: 0.25, fis: 0.1 },
};

/** Reputação (0-100) vira +1..+3 de OVR, igual estrela consagrada no EA FC. */
export function reputationBonus(reputation?: number): number {
  if (!reputation) return 0;
  if (reputation >= 92) return 3;
  if (reputation >= 84) return 2;
  if (reputation >= 75) return 1;
  return 0;
}

/**
 * OVR ponderado por posição. Goleiro usa 5 atributos próprios (20% cada):
 * elasticidade, manejo, chute (saída com os pés), reflexos, posicionamento.
 */
export function weightedOverall(
  position: Position,
  attrs: PlayerAttributes,
  reputation?: number,
): number {
  let score: number;
  if (position === 'GOL') {
    // Goleiro separado e à prova de NaN: atributo ausente/inválido vira 50,
    // nunca contamina o OVR (save antigo sem campos de goleiro).
    const safe = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 50);
    const elasticity = safe(attrs.elasticity ?? attrs.gkReflexes);
    const handling = typeof attrs.gkHandling === 'number' && Number.isFinite(attrs.gkHandling)
      ? attrs.gkHandling
      : (safe(attrs.tackling) + safe(attrs.defending)) / 2;
    const kicking = safe(attrs.passing);
    const reflexes = safe(attrs.gkReflexes ?? attrs.elasticity);
    const positioning = safe(attrs.gkPositioning ?? attrs.positioning);
    score = (elasticity + handling + kicking + reflexes + positioning) / 5;
  } else {
    const macro = macroAttributes(attrs);
    const w = POSITION_WEIGHTS[position];
    score = macro.rit * w.rit + macro.chu * w.chu + macro.pas * w.pas
      + macro.dri * w.dri + macro.def * w.def + macro.fis * w.fis;
  }
  return clamp(Math.round(score + reputationBonus(reputation)), 30, 99);
}

/** Faixa realista do OVR (escala EA FC / vida real). */
export function overallTier(overall: number): string {
  if (overall >= 90) return 'Craque geracional';
  if (overall >= 85) return 'Classe mundial';
  if (overall >= 80) return 'Estrela de liga top';
  if (overall >= 75) return 'Titular sólido Série A';
  if (overall >= 70) return 'Reserva bom / promessa';
  if (overall >= 60) return 'Base / Série B-C';
  return 'Em desenvolvimento';
}

// ---------------------------------------------------------------------------
// Seta de forma (estilo PES/eFootball): fase do dia sorteada por partida,
// determinística por jogador+partida (não rerola ao recarregar a tela).
// Distribuição adaptada p/ média ~0: excelente 12% · boa 28% · normal 38%
// · ruim 16% · péssima 6%. Gestão de elenco do técnico desloca a sorte.
// ---------------------------------------------------------------------------

export type FormArrow = 'excelente' | 'boa' | 'normal' | 'ruim' | 'pessima';

export const FORM_ARROW_BONUS: Record<FormArrow, number> = {
  excelente: 3, boa: 1, normal: 0, ruim: -2, pessima: -4,
};

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function formArrow(playerId: string, matchSeed: string | number, gestaoElenco?: number): FormArrow {
  // Técnico gestor (85+) empurra a distribuição p/ cima; fraco, p/ baixo.
  const shift = gestaoElenco ? clamp((gestaoElenco - 75) * 0.004, -0.06, 0.08) : 0;
  const roll = clamp(hashSeed(`${playerId}@${matchSeed}`) - shift, 0, 0.9999);
  if (roll < 0.12) return 'excelente';
  if (roll < 0.4) return 'boa';
  if (roll < 0.78) return 'normal';
  if (roll < 0.94) return 'ruim';
  return 'pessima';
}

export function formBonus(playerId: string, matchSeed: string | number, gestaoElenco?: number): number {
  return FORM_ARROW_BONUS[formArrow(playerId, matchSeed, gestaoElenco)];
}

// ---------------------------------------------------------------------------
// Time por setor: só os 11 titulares (júnior não derruba a nota), ATA/MEI/DEF
// + geral, bônus +1 se os 5 melhores reservas média > 75. Estrelas FIFA.
// ---------------------------------------------------------------------------

export interface TeamSectors {
  ata: number;
  mei: number;
  def: number;
  geral: number;
  benchBonus: number;
  stars: number;
}

const SECTOR_OF: Record<Position, 'ata' | 'mei' | 'def'> = {
  ATA: 'ata', PE: 'ata', PD: 'ata',
  MEI: 'mei', MC: 'mei', VOL: 'mei',
  ZAG: 'def', LE: 'def', LD: 'def', GOL: 'def',
};

export function teamStars(geral: number): number {
  if (geral >= 82) return 5;
  if (geral >= 78) return 4.5;
  if (geral >= 74) return 4;
  if (geral >= 70) return 3.5;
  if (geral >= 66) return 3;
  if (geral >= 62) return 2.5;
  return 2;
}

export function teamSectors(lineup: Player[], bench: Player[] = []): TeamSectors {
  const sums = { ata: 0, mei: 0, def: 0 };
  const counts = { ata: 0, mei: 0, def: 0 };
  for (const p of lineup) {
    const sector = SECTOR_OF[p.position];
    sums[sector] += p.overall;
    counts[sector] += 1;
  }
  const avg = (sector: 'ata' | 'mei' | 'def') =>
    counts[sector] ? Math.round(sums[sector] / counts[sector]) : 0;
  const ata = avg('ata');
  const mei = avg('mei');
  const def = avg('def');
  const topBench = [...bench]
    .filter((p) => !lineup.some((s) => s.id === p.id))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 5);
  const benchAvg = topBench.length
    ? topBench.reduce((acc, p) => acc + p.overall, 0) / topBench.length
    : 0;
  const benchBonus = benchAvg > 75 ? 1 : 0;
  const present = [ata, mei, def].filter((v) => v > 0);
  const geral = present.length
    ? Math.round(present.reduce((a, b) => a + b, 0) / present.length) + benchBonus
    : 0;
  return { ata, mei, def, geral, benchBonus, stars: teamStars(geral) };
}

// ---------------------------------------------------------------------------
// Entrosamento: clube treina junto o ano todo (base 85), seleção treina
// pouco (base 70) e sobe quando o XI tem blocos do mesmo clube/liga.
// ---------------------------------------------------------------------------

export const CLUB_CHEMISTRY_BASE = 85;
export const NATIONAL_CHEMISTRY_BASE = 70;

/**
 * Entrosamento da seleção a partir dos clubes de origem do XI
 * (originClubIds na mesma ordem da escalação; undefined = origem desconhecida).
 * Cada par do mesmo clube soma, com teto — bloco do Flamengo/Real ajuda,
 * mas não iguala clube.
 */
export function nationalChemistry(originClubIds: (string | undefined)[]): number {
  const counts = new Map<string, number>();
  for (const id of originClubIds) {
    if (id) counts.set(id, (counts.get(id) || 0) + 1);
  }
  let pairs = 0;
  for (const n of counts.values()) pairs += (n * (n - 1)) / 2;
  return Math.round(clamp(NATIONAL_CHEMISTRY_BASE + pairs * 1.5, NATIONAL_CHEMISTRY_BASE, 88));
}

/** Entrosamento vira OVR efetivo: 85 = neutro, 70 ≈ -0,9, 88 ≈ +0,18. */
export function chemistryEffectiveBonus(chemistry: number): number {
  return Number(clamp((chemistry - CLUB_CHEMISTRY_BASE) * 0.06, -1.2, 0.5).toFixed(2));
}

// ---------------------------------------------------------------------------
// Seleção dinâmica (modelo EA FC adaptado): o convocado da seleção é a
// MESMA pessoa do clube — se o craque evolui/decai/aposenta no clube, a
// seleção acompanha (casamento por nome normalizado). Convocação de 26
// respeita cota por setor: 3 goleiros, 8 defensores, 8 meias, 7 atacantes.
// ---------------------------------------------------------------------------

const normName = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim();

export interface SyncedNationalSquad {
  club: Club;
  /** Clube de origem de cada jogador do elenco (p/ entrosamento). */
  originClubIdByPlayerId: Map<string, string>;
}


const clubVersionCache = new WeakMap<object, Map<string, { player: Player; clubId: string }>>();

function buildClubVersionMap(
  allClubs: Record<string, Club>,
): Map<string, { player: Player; clubId: string }> {
  const map = new Map<string, { player: Player; clubId: string }>();
  for (const club of Object.values(allClubs)) {
    if (club.isNationalTeam || club.division === 'SELECOES') continue;
    for (const player of club.roster || []) {
      const key = normName(player.name);
      const current = map.get(key);
      if (!current || player.overall > current.player.overall) {
        map.set(key, { player, clubId: club.id });
      }
    }
  }
  clubVersionCache.set(allClubs, map);
  return map;
}

/** Sincroniza elenco da seleção com a versão de clube de cada convocado. */
export function syncNationalSquad(
  nationalClub: Club,
  allClubs: Record<string, Club>,
): SyncedNationalSquad {
  const clubVersionByName = clubVersionCache.get(allClubs) ?? buildClubVersionMap(allClubs);
  const originClubIdByPlayerId = new Map<string, string>();
  const roster = (nationalClub.roster || []).map((player) => {
    const clubVersion = clubVersionByName.get(normName(player.name));
    if (!clubVersion) return player;
    originClubIdByPlayerId.set(player.id, clubVersion.clubId);
    // Evolução do clube manda: OVR/atributos/idade atuais, identidade da seleção.
    return {
      ...player,
      age: clubVersion.player.age,
      attributes: clubVersion.player.attributes,
      overall: clubVersion.player.overall,
      potential: clubVersion.player.potential,
      signatureTraits: clubVersion.player.signatureTraits ?? player.signatureTraits,
    };
  });
  return { club: { ...nationalClub, roster }, originClubIdByPlayerId };
}

const SQUAD_QUOTA: { positions: Position[]; count: number }[] = [
  { positions: ['GOL'], count: 3 },
  { positions: ['ZAG', 'LE', 'LD'], count: 8 },
  { positions: ['VOL', 'MC', 'MEI'], count: 8 },
  { positions: ['ATA', 'PE', 'PD'], count: 7 },
];

/** Convocação dinâmica: 26 melhores respeitando cota por setor. */
export function selectNationalSquad(pool: Player[], size = 26): Player[] {
  const available = pool.filter((p) => !p.isInjured && !p.isSuspended);
  const source = available.length >= 11 ? available : pool;
  const sorted = [...source].sort((a, b) => b.overall - a.overall);
  const chosen: Player[] = [];
  const used = new Set<string>();
  for (const quota of SQUAD_QUOTA) {
    const target = Math.round((quota.count / 26) * size);
    for (const player of sorted) {
      if (chosen.filter((p) => quota.positions.includes(p.position)).length >= target) break;
      if (used.has(player.id) || !quota.positions.includes(player.position)) continue;
      chosen.push(player);
      used.add(player.id);
    }
  }
  for (const player of sorted) {
    if (chosen.length >= size) break;
    if (!used.has(player.id)) {
      chosen.push(player);
      used.add(player.id);
    }
  }
  return chosen.slice(0, size);
}

/** Entrosamento da seleção a partir dos blocos de mesmo clube no XI. */
export function nationalTeamChemistry(
  lineup: Player[],
  originClubIdByPlayerId: Map<string, string>,
): number {
  return nationalChemistry(lineup.map((p) => originClubIdByPlayerId.get(p.id)));
}

/**
 * Calibra atributos p/ o OVR calculado bater com o OVR alvo (±1): desloca
 * todos os atributos pela diferença, sem mudar o formato do jogador.
 * Usado nas fontes de elenco real (craque não nasce oco nem inflado).
 */
export function calibrateAttributes(
  position: Position,
  attrs: PlayerAttributes,
  targetOverall: number,
): PlayerAttributes {
  let current: PlayerAttributes = { ...attrs };
  for (let pass = 0; pass < 2; pass++) {
    const diff = targetOverall - weightedOverall(position, current);
    if (diff === 0) break;
    current = Object.fromEntries(
      Object.entries(current).map(([key, value]) => [
        key,
        typeof value === 'number' && Number.isFinite(value)
          ? clamp(Math.round(value + diff), 30, 99)
          : value,
      ]),
    ) as PlayerAttributes;
  }
  return current;
}
