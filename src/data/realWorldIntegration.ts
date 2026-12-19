// Integração dos dados reais (2026.12-base1) ao mundo do jogo.
// Save-safe: clube real cujo ID já existia nos seeds antigos mantém esse ID
// (fla, pal, mci...); clube legado duplicado (mesmo clube com ID antigo,
// ex.: 'for' = Fortaleza) é removido e mapeado p/ o ID real equivalente
// ('fortaleza') — ver LEGACY_CLUB_ID_MAP. Jogador do usuário e craques
// injetados no clube legado migram junto p/ o equivalente.
// Mundo final (a partir dos seeds): 466 clubes = 425 times/seleções reais
// + 41 clubes das 2ª divisões europeias (Championship, La Liga 2, Serie B
// ITA, 2. Bundesliga, Ligue 2), que NÃO fazem parte dos 425 — são conteúdo
// pré-existente dos seeds, mantido sem duplicados. Divisões da base real
// ficam exatas (A/B/C=20, D=96, seleções=48, PL/LaLiga/Serie A=20 etc.).
// Visual: cores + iniciais + listras inspiradas. Sem escudo/foto/uniforme
// oficial e sem patrocinador/fornecedor real.
import { Club, Division, KitPattern, Player, Position, TacticalFormation } from '@/types/game';
import { calculateMarketValue, calculateOverall, calculateWeeklyWage } from '@/lib/calculations';
import { signatureTraitForStar } from '@/engine/starPower';
import { organizeRosterForFormation } from '@/engine/positionEngine';
import { applyTeamRoles } from '@/engine/teamRoles';
import { genericCoachRating } from '@/engine/coachImpact';
import { REAL_TEAMS, REAL_COACHES, REAL_YOUTH_BASES, REAL_WORLD_VERSION as SEED_WORLD_VERSION } from './realWorldSeed';

export { REAL_LEGENDS, REAL_COACHES, REAL_COACH_LEGENDS, REAL_COMPETITIONS, REAL_COUNTS } from './realWorldSeed';

/**
 * Versão do mundo integrado. O sufixo '-limpo1' marca a limpeza dos clubes
 * legados duplicados: save com versão anterior dispara a migração (mundo
 * filtrado + calendário regenerado) em initDatabaseIfEmpty.
 */
// '-papeis1': capitão/batedores reais (pênalti/falta/escanteio) aplicados
// na migração — dispara uma vez, depois a escolha do usuário fica.
// '-tecnico2': técnico do Santos (Vojvoda) entra no seed.
// '-tecnico1': OVR/estilo do técnico entram no clube (antes descartados) e
// passam a pesar na força do time e no treino.
export const REAL_WORLD_VERSION = `${SEED_WORLD_VERSION}-limpo1-papeis1-tecnico2-titulares1`;

/**
 * IDs legados (seeds pré-dados-reais) que NÃO sobrevivem no mundo limpo,
 * mapeados p/ o clube real equivalente. Dois casos:
 * 1. Duplicado: mesmo clube já existe na base real com outro ID
 *    (ex.: 'for' Fortaleza na A × 'fortaleza' na B).
 * 2. Removido sem equivalente na base (campinense, princesa_sol, hou, wehd):
 *    cai no equivalente mais próximo (mesmo estado/cidade/liga), p/ carreira
 *    salva nesse clube migrar em vez de quebrar.
 * 'xav' é o ID pré-histórico do Brasil de Pelotas (fallback já existente).
 */
export const LEGACY_CLUB_ID_MAP: Record<string, string> = {
  // Brasil — duplicados dos seeds antigos
  for: 'fortaleza', cui: 'cuiaba', cric: 'criciuma', spo: 'sport',
  cori: 'coritiba', nov: 'novorizontino', mir: 'mirassol', ope: 'operario_pr',
  pay: 'paysandu', ama: 'amazonas', gua: 'guarani', cha: 'chapecoense',
  itu: 'ituano', bru: 'brusque', botpb: 'botafogo_pb', rem: 'remo',
  nau: 'nautico', csa: 'csa_al', lond: 'londrina', apa: 'aparecidense',
  saoj: 'sao_jose_rs', tom: 'tombense', abc: 'abc_rn',
  ame_rn: 'america_de_natal', ferr_ce: 'ferroviario', saober: 'sao_bernardo',
  athlet_pr: 'athletic', inter_limeira: 'inter_de_limeira', mar_pr: 'maringa',
  asa_arap: 'asa_al',
  // Europa — duplicados (incl. EUROPA dor/juv_ita)
  dor: 'bvb', juv_ita: 'juv', bha: 'brighton',
  lee: 'leeds_united', bur: 'burnley', sun: 'sunderland',
  ovi: 'real_oviedo', elc: 'elche',
  acm: 'mil', sas: 'sassuolo', cre: 'cremonese', pis: 'pisa',
  hsv: 'hamburger_sv', koe: '1_fc_koln',
  fcm: 'metz', fcl: 'lorient', sco: 'angers',
  // MLS / Saudi — duplicados
  mia: 'inter_miami', lag: 'la_galaxy', col_crew: 'columbus_crew',
  cin: 'fc_cincinnati', sea: 'seattle_sounders', nyrb: 'ny_red_bulls',
  atl: 'atlanta_united', orl: 'orlando_city', por: 'portland_timbers',
  aln: 'al_nassr', hil: 'al_hilal', itt: 'al_ittihad', ahl: 'al_ahli_sa',
  ett: 'al_ettifaq', shb: 'al_shabab', taa: 'al_taawoun', fat: 'al_fateh',
  khd: 'al_kholood',
  // Removidos sem equivalente na base real → equivalente mais próximo
  campinense: 'treze_pb', // PB, Série D
  princesa_sol: 'manaus_am', // AM, Série D
  hou: 'austin_fc', // Texas, MLS
  wehd: 'al_ahli_sa', // Jeddah, Saudi Pro
  xav: 'brasil_pel',
};

/**
 * Rebaixados da temporada anterior: nos seeds antigos estavam na 1ª divisão,
 * mas a base real (temporada atual) já traz os promovidos no lugar deles
 * (Leeds/Burnley/Sunderland na PL, Oviedo/Elche na La Liga etc.). Mantêm o
 * ID antigo (save-compatível) e descem p/ a 2ª divisão correspondente,
 * que é extra legítimo fora dos 425.
 */
export const LEGACY_RELEGATED_TO_SECOND_DIVISION: Record<string, Division> = {
  lei: 'CHAMPIONSHIP', sou: 'CHAMPIONSHIP', ips: 'CHAMPIONSHIP',
  lpa: 'SEGUNDA_ESP',
  mon: 'SERIE_B_ITA',
  sdr: 'LIGUE_2', mhsc: 'LIGUE_2',
};

/** Resolve um ID de clube de save antigo p/ o ID vigente no mundo limpo. */
export function resolveLegacyClubId(clubId: string | undefined | null): string | undefined {
  if (!clubId) return undefined;
  return LEGACY_CLUB_ID_MAP[clubId] || clubId;
}

/**
 * True se o mundo ainda carrega clube legado duplicado/removido.
 * Rebaixado (lei, lpa...) NÃO conta: depois da limpeza ele pode subir de
 * divisão jogando, e isso não pode disparar migração de novo.
 */
export function hasLegacyClubs(clubs: Record<string, Club> | undefined | null): boolean {
  if (!clubs) return false;
  return Object.values(clubs).some((club) => club.id in LEGACY_CLUB_ID_MAP);
}

// 23 = 11 titulares + 7 banco + 5 reservas (antes 18: banco sem sobra p/ lesão/suspensão).
const ROSTER_POSITIONS: Position[] = ['GOL','GOL','GOL','ZAG','ZAG','ZAG','ZAG','LD','LD','LE','LE','VOL','VOL','MC','MC','MC','MEI','MEI','PD','PD','PE','PE','ATA','ATA'];
const YOUTH_POSITIONS: Position[] = ['GOL','LD','ZAG','ZAG','LE','VOL','MC','MEI','PD','ATA','PE'];

// Nomes neutros p/ completar elenco procedural (sem inventar jogador real).
const FIRST = ['Rafael','Thiago','Lucas','Gabriel','Matheus','Pedro','João','Carlos','André','Felipe','Diego','Bruno','Marco','Luca','Tomás','Santiago','Mateo','James','Liam','Noah'];
const LAST = ['Almeida','Costa','Ribeiro','Cardoso','Teixeira','Moreira','Correia','Pinto','Gomes','Martins','Fernández','González','Rodríguez','López','Smith','Johnson','Brown','Müller','Rossi','Dubois'];

function hash(s: string): number { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function norm(s: string): string { return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim(); }

function attrsFor(position: Position, rating: number, seed: number) {
  const v = (delta: number, spread = 6) => Math.max(30, Math.min(97, rating + delta + ((seed >> (Math.abs(delta) % 12)) % spread) - Math.floor(spread / 2)));
  const atk = ['ATA','PD','PE','MEI'].includes(position);
  const def = ['ZAG','LD','LE','VOL'].includes(position);
  return {
    pace: v(atk ? 3 : def ? -4 : 0), dribbling: v(atk ? 4 : def ? -12 : 0),
    tackling: v(def ? 4 : atk ? -28 : -8), defending: v(def ? 5 : atk ? -30 : -10),
    attacking: v(atk ? 5 : def ? -22 : 0), finishing: v(position === 'ATA' ? 5 : atk ? 0 : -18),
    passing: v(position === 'MEI' || position === 'MC' ? 5 : 0), positioning: v(2),
    heading: v(position === 'ZAG' || position === 'ATA' ? 3 : -6), crossing: v(['LD','LE','PD','PE'].includes(position) ? 4 : -4),
    shooting: v(atk ? 3 : -14), jumping: v(0), playmaker: v(position === 'MEI' ? 6 : atk ? -2 : -12),
    elasticity: position === 'GOL' ? v(5) : v(-35),
  };
}

function makePlayer(clubId: string, idx: number, name: string, position: Position, age: number, rating: number, isYouth = false): Player {
  const potential = Math.min(97, rating + (age <= 21 ? 10 : age <= 25 ? 5 : age <= 29 ? 2 : 0));
  const rawAttrs = attrsFor(position, rating, hash(clubId + name));
  // Calibra: OVR exibido bate com atributos ponderados (±1), sem craque oco.
  const delta = Math.max(-8, Math.min(8, rating - calculateOverall(position, rawAttrs)));
  const attributes = Object.fromEntries(Object.entries(rawAttrs).map(([k,v])=>[k,Math.max(30,Math.min(99,v+delta))])) as typeof rawAttrs;
  const trait = isYouth ? undefined : signatureTraitForStar(name, position, rating, attributes);
  return {
    id: `${clubId}-${isYouth ? 'youth' : 'real'}-${idx}`,
    name, age, position,
    attributes,
    signatureTraits: trait ? [trait] : undefined,
    overall: rating, potential,
    energy: 100, morale: 75,
    marketValue: calculateMarketValue(rating, potential, age),
    wage: calculateWeeklyWage(rating, isYouth),
    contractWeeks: 104, isYouth,
  };
}

const SUPPORTED_FORMATIONS: TacticalFormation[] = ['4-3-3','4-4-2','3-5-2','4-2-3-1','5-3-2','4-1-4-1'];
export function nearestFormation(f?: string): TacticalFormation {
  if (SUPPORTED_FORMATIONS.includes(f as TacticalFormation)) return f as TacticalFormation;
  if (f?.startsWith('3-')) return '3-5-2'; if (f?.startsWith('5-')) return '5-3-2';
  if (f?.startsWith('4-2')) return '4-2-3-1'; if (f?.startsWith('4-4')) return '4-4-2';
  return '4-3-3';
}
function fillRoster(clubId: string, short: string, reputation: number, real: Player[], formation = '4-3-3'): Player[] {
  const roster = [...real];
  const usedPos = new Map<Position, number>();
  roster.forEach((p) => usedPos.set(p.position, (usedPos.get(p.position) || 0) + 1));
  let i = 0;
  for (const pos of ROSTER_POSITIONS) {
    if (roster.length >= 23) break;
    const need = ROSTER_POSITIONS.filter((p) => p === pos).length;
    if ((usedPos.get(pos) || 0) >= need) continue;
    usedPos.set(pos, (usedPos.get(pos) || 0) + 1);
    const h = hash(clubId + pos + i);
    // Filler acompanha o nível do clube: titular procedural de seleção/
    // gigante nasce ~78-84 (não 71 ao lado de craque 89), Série D segue
    // ~56-62. Escala própria, referência geral de jogo de futebol.
    const rating = Math.max(48, Math.min(86, Math.round(20 + reputation * 0.66) + (h % 7) - 3));
    roster.push(makePlayer(clubId, 100 + i, `${FIRST[h % FIRST.length]} ${LAST[(h >>> 5) % LAST.length]}`, pos, 19 + (h % 15), rating));
    i++;
  }
  while (roster.length < 23) {
    const h = hash(clubId + 'extra' + roster.length);
    roster.push(makePlayer(clubId, 200 + roster.length, `${FIRST[h % FIRST.length]} ${LAST[(h >>> 5) % LAST.length]}`, 'MC', 20 + (h % 12), Math.max(48, Math.round(32 + reputation * 0.41))));
  }
  void short;
  return organizeRosterForFormation(roster.slice(0, 23), nearestFormation(formation));
}

function youthRoster(clubId: string, reputation: number): Player[] {
  return YOUTH_POSITIONS.map((pos, i) => {
    const h = hash(clubId + 'y' + i);
    return makePlayer(clubId, i, `${FIRST[h % FIRST.length]} ${LAST[(h >>> 4) % LAST.length]}`, pos, 16 + (h % 5), Math.max(44, Math.min(72, Math.round(30 + reputation * 0.34) + (h % 8))), true);
  });
}

// Seleção na tabela vem "Seleção do Brasil", clube é só "Brasil" — sem tirar
// o prefixo, Ancelotti/Scaloni/etc. nunca casavam e a seleção ficava sem técnico.
const COACH_TEAM_ALIAS: Record<string, string> = {
  newcastle: 'newcastle united',
  tottenham: 'tottenham hotspur',
  'olympique de marselha': 'olympique de marseille',
  stuttgart: 'vfb stuttgart',
  sporting: 'sporting cp',
  psv: 'psv eindhoven',
};
const coachByTeam = new Map(REAL_COACHES.map(([name, team, formation, style, rating]) => {
  const key = norm(team).replace(/^selecao d[aoe]s? /, '');
  return [COACH_TEAM_ALIAS[key] || key, { name, formation, style, rating }] as const;
}));
const academyByClub = new Map(REAL_YOUTH_BASES.map(([clubId, , rep]) => [clubId, rep]));

function isKeeperPlayer(p: Player): boolean {
  // Jogador do usuário e craques injetados (famousStarRosters/rosterPatch)
  // sobrevivem à troca de elenco; o resto é regenerado da base real.
  return p.id.startsWith('player-user-') || p.id.includes('-star-') || p.id.includes('-patch-');
}

/**
 * Mescla os 425 times/seleções reais no mundo existente, preservando IDs de
 * save, e limpa os legados: duplicado/removido sai (keepers migram p/ o
 * equivalente), rebaixado desce p/ a 2ª divisão, 2ª divisões europeias e
 * clubes customizados (pack da comunidade/editor) ficam como estão.
 */
export function applyRealWorldData(clubs: Record<string, Club>): Record<string, Club> {
  const result: Record<string, Club> = { ...clubs };

  // 1. Coleta keepers dos clubes legados que vão sair, por clube destino.
  const legacySeniorKeepers = new Map<string, Player[]>();
  const legacyYouthKeepers = new Map<string, Player[]>();
  const collect = (map: Map<string, Player[]>, targetId: string, players: Player[]) => {
    const list = map.get(targetId) || [];
    for (const p of players) {
      if (!list.some((q) => q.id === p.id)) list.push(p);
    }
    map.set(targetId, list);
  };
  for (const club of Object.values(clubs)) {
    const targetId = LEGACY_CLUB_ID_MAP[club.id];
    if (!targetId) continue;
    collect(legacySeniorKeepers, targetId, (club.roster || []).filter(isKeeperPlayer));
    collect(legacyYouthKeepers, targetId, (club.youthRoster || []).filter(isKeeperPlayer));
    delete result[club.id];
  }

  // 2. Rebaixados legados descem p/ a 2ª divisão (mesmo ID) — só na
  // limpeza de mundo legado (com duplicados). Em mundo já limpo, clube que
  // subiu de divisão jogando não é rebaixado de volta pela integração.
  const isLegacyWorld = Object.values(clubs).some((club) => club.id in LEGACY_CLUB_ID_MAP);
  if (isLegacyWorld) {
    for (const [clubId, division] of Object.entries(LEGACY_RELEGATED_TO_SECOND_DIVISION)) {
      const club = result[clubId];
      if (club && club.division !== division) {
        result[clubId] = { ...club, division };
      }
    }
  }

  // Remove patrocinador real de qualquer kit herdado dos seeds antigos.
  for (const club of Object.values(result)) {
    if (club.customKits?.home?.sponsorText) {
      result[club.id] = { ...club, customKits: { ...club.customKits, home: { ...club.customKits.home, sponsorText: undefined, sponsorLogoUrl: undefined, badgeUrl: undefined } } };
    }
  }

  for (const [gameId, name, short, country, divisionRaw, c1, c2, reputation, pattern, players] of REAL_TEAMS) {
    const division = divisionRaw as Division;
    const existing = result[gameId];
    const realPlayers = players.map(([pName, pos, age, rating], i) =>
      makePlayer(gameId, i, pName, pos as Position, age, rating));
    const coach = coachByTeam.get(norm(name));
    const kits = {
      home: { primaryColor: c1, secondaryColor: c2, pattern: pattern as KitPattern, collarType: 'round' as const },
      away: { primaryColor: c2 === '#ffffff' || c2 === '#FFFFFF' ? '#18181b' : '#ffffff', secondaryColor: c1, pattern: 'solid' as KitPattern, collarType: 'v_neck' as const },
    };

    // Preserva jogador do usuário e craques já injetados que não duplicam
    // nome real — inclusive os que estavam no clube legado duplicado.
    const realNames = realPlayers.map((p) => norm(p.name));
    const samePerson = (name: string) => {
      const n = norm(name);
      return realNames.some((real) => {
        if (real === n) return true;
        const [short, long] = real.length < n.length ? [real, n] : [n, real];
        // Nome curto contido no completo com token distintivo (≥5 letras):
        // "arrascaeta" ⊂ "giorgian de arrascaeta", "bento" ⊂ "bento krepski".
        return short.length >= 5 && long.split(' ').includes(short);
      });
    };
    const dedupeKeepers = (players: Player[]) => {
      const seen = new Set<string>();
      return players.filter((p) => {
        if (seen.has(p.id)) return false;
        seen.add(p.id);
        return p.id.startsWith('player-user-') || !samePerson(p.name);
      });
    };
    const seniorKeep = dedupeKeepers([
      ...(existing?.roster || []).filter(isKeeperPlayer),
      ...(legacySeniorKeepers.get(gameId) || []),
    ]);
    const youthKeep = dedupeKeepers([
      ...(existing?.youthRoster || []).filter(isKeeperPlayer),
      ...(legacyYouthKeepers.get(gameId) || []),
    ]);
    const mergeYouth = (base: Player[]) => [
      ...youthKeep,
      ...base.filter((p) => !youthKeep.some((q) => q.id === p.id)),
    ];

    if (existing) {
      const merged = fillRoster(gameId, short, reputation, [...seniorKeep, ...realPlayers], coach?.formation || existing.tactics?.formation || '4-3-3');
      result[gameId] = {
        ...existing,
        name, shortName: short, country,
        primaryColor: c1, secondaryColor: c2,
        division, reputation,
        roster: merged,
        youthRoster: mergeYouth(existing.youthRoster?.length ? existing.youthRoster : youthRoster(gameId, academyByClub.get(gameId) ?? reputation)),
        lineup: merged.slice(0, 11).map((p) => p.id),
        captainPlayerId: merged[2]?.id || merged[0]?.id,
        customKits: kits,
        coachName: coach?.name ?? existing.coachName,
        coachRating: coach?.rating ?? existing.coachRating ?? genericCoachRating(gameId, reputation),
        coachStyle: coach?.style ?? existing.coachStyle,
        tactics: coach ? { ...(existing.tactics||{}), formation: nearestFormation(coach.formation), philosophy: existing.tactics?.philosophy || 'balanced' } : existing.tactics,
        isNationalTeam: division === 'SELECOES',
      };
    } else {
      const roster = fillRoster(gameId, short, reputation, [...seniorKeep, ...realPlayers], coach?.formation || '4-3-3');
      const budget = Math.round(Math.pow(Math.max(30, reputation - 35), 2.6) * 900);
      result[gameId] = {
        id: gameId, name, shortName: short,
        primaryColor: c1, secondaryColor: c2,
        division, country, reputation,
        budget, transferBudget: Math.round(budget * 0.4),
        wageBudget: Math.max(30000, Math.round(budget / 55)),
        stadiumName: division === 'SELECOES' ? `Estádio Nacional (${country})` : `Estádio do ${name}`,
        stadiumCapacity: reputation >= 88 ? 60000 : reputation >= 78 ? 35000 : reputation >= 65 ? 18000 : 8000,
        stadiumLevel: reputation >= 88 ? 5 : reputation >= 78 ? 4 : reputation >= 62 ? 3 : reputation >= 50 ? 2 : 1,
        roster,
        youthRoster: mergeYouth(youthRoster(gameId, academyByClub.get(gameId) ?? reputation)),
        lineup: roster.slice(0, 11).map((p) => p.id),
        captainPlayerId: roster[2]?.id || roster[0]?.id,
        penaltyTakerPlayerId: roster[9]?.id || roster[8]?.id,
        freeKickTakerPlayerId: roster[7]?.id || roster[10]?.id,
        tactics: { formation: (coach?.formation as Club['tactics'] extends { formation?: infer F } ? F : never) || '4-3-3', philosophy: reputation >= 85 ? 'attacking' : 'balanced' },
        customKits: kits,
        coachName: coach?.name,
        coachRating: coach?.rating ?? genericCoachRating(gameId, reputation),
        coachStyle: coach?.style,
        isNationalTeam: division === 'SELECOES',
      };
    }
  }
  // Clube fora da base real (2ª divisões europeias, customizado) também ganha
  // OVR de técnico derivado — nenhum banco fica neutro por falta de mapeamento.
  for (const club of Object.values(result)) {
    if (!club.coachRating) {
      result[club.id] = { ...club, coachRating: genericCoachRating(club.id, club.reputation) };
    }
  }
  // Capitão e batedores (pênalti/falta/escanteio): nome real nos famosos,
  // melhor atributo no resto. Papel do jogador do usuário é preservado.
  return applyTeamRoles(result);
}
