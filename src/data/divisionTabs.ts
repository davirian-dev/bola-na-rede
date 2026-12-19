import { CompetitionType, Division } from '@/types/game';

// Fonte única das abas/rótulos de divisão (Brasil A-D + base, ligas famosas,
// seleções e mundo). Adicionar liga nova = adicionar aqui + no calendar.
export const DIVISION_TABS: { id: Division; label: string; shortLabel: string }[] = [
  { id: 'D', label: 'Série D (Grátis)', shortLabel: 'Série D' },
  { id: 'C', label: 'Série C', shortLabel: 'Série C' },
  { id: 'B', label: 'Série B', shortLabel: 'Série B' },
  { id: 'A', label: 'Série A', shortLabel: 'Série A' },
  { id: 'PL', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League', shortLabel: 'Premier League' },
  { id: 'CHAMPIONSHIP', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Championship', shortLabel: 'Championship' },
  { id: 'LALIGA', label: '🇪🇸 La Liga', shortLabel: 'La Liga' },
  { id: 'SEGUNDA_ESP', label: '🇪🇸 La Liga 2', shortLabel: 'La Liga 2' },
  { id: 'SERIE_A_ITA', label: '🇮🇹 Serie A', shortLabel: 'Serie A ITA' },
  { id: 'SERIE_B_ITA', label: '🇮🇹 Serie B', shortLabel: 'Serie B ITA' },
  { id: 'BUNDESLIGA', label: '🇩🇪 Bundesliga', shortLabel: 'Bundesliga' },
  { id: 'BUNDESLIGA_2', label: '🇩🇪 2. Bundesliga', shortLabel: '2. Bundesliga' },
  { id: 'LIGUE_1', label: '🇫🇷 Ligue 1', shortLabel: 'Ligue 1' },
  { id: 'LIGUE_2', label: '🇫🇷 Ligue 2', shortLabel: 'Ligue 2' },
  { id: 'PORTUGAL', label: '🇵🇹 Primeira Liga', shortLabel: 'Primeira Liga' },
  { id: 'HOLANDA', label: '🇳🇱 Eredivisie', shortLabel: 'Eredivisie' },
  { id: 'ARGENTINA', label: '🇦🇷 Argentina', shortLabel: 'Liga Argentina' },
  { id: 'MEXICO', label: '🇲🇽 Liga MX', shortLabel: 'Liga MX' },
  { id: 'MLS', label: '🇺🇸 MLS (Messi)', shortLabel: 'MLS' },
  { id: 'SAUDI_PRO', label: '🇸🇦 Saudita (CR7)', shortLabel: 'Saudita' },
  { id: 'SELECOES', label: '🌍 Seleções', shortLabel: 'Seleções' },
  { id: 'MUNDO', label: '🌐 Mundo', shortLabel: 'Mundo' },
  { id: 'EUROPA', label: '👑 Champions', shortLabel: 'Champions League' },
];

export const DIVISION_LABEL: Record<Division, string> = Object.fromEntries(
  DIVISION_TABS.map((t) => [t.id, t.shortLabel])
) as Record<Division, string>;

export const DIVISION_COMPETITION: Record<Division, CompetitionType> = {
  A: 'serie_a', B: 'serie_b', C: 'serie_c', D: 'serie_d', EUROPA: 'champions_league',
  PL: 'premier_league', CHAMPIONSHIP: 'championship', LALIGA: 'la_liga', SEGUNDA_ESP: 'segunda_division',
  SERIE_A_ITA: 'serie_a_ita', SERIE_B_ITA: 'serie_b_ita', BUNDESLIGA: 'bundesliga', BUNDESLIGA_2: 'bundesliga_2',
  LIGUE_1: 'ligue_1', LIGUE_2: 'ligue_2', MLS: 'mls', SAUDI_PRO: 'saudi_pro',
  PORTUGAL: 'primeira_liga_pt', HOLANDA: 'eredivisie_nl', ARGENTINA: 'argentina_primera',
  MEXICO: 'liga_mx', SELECOES: 'selecoes', MUNDO: 'mundo',
};

export const COMPETITION_LABEL: Partial<Record<CompetitionType, string>> = {
  serie_a: 'Brasileirão Série A', serie_b: 'Brasileirão Série B', serie_c: 'Brasileirão Série C',
  serie_d: 'Brasileirão Série D', sub_20: 'Copinha / Sub-20', copa_brasil: 'Copa do Brasil', estadual: '🏟️ Estadual',
  champions_league: '👑 Champions League', libertadores: '🏆 Libertadores',
  premier_league: 'Premier League', championship: 'Championship', la_liga: 'La Liga',
  segunda_division: 'La Liga 2', serie_a_ita: 'Serie A ITA', serie_b_ita: 'Serie B ITA',
  bundesliga: 'Bundesliga', bundesliga_2: '2. Bundesliga', ligue_1: 'Ligue 1', ligue_2: 'Ligue 2',
  mls: 'MLS', saudi_pro: 'Saudita', primeira_liga_pt: 'Primeira Liga', eredivisie_nl: 'Eredivisie',
  argentina_primera: 'Liga Argentina', liga_mx: 'Liga MX', selecoes: '🌍 Mundial de Seleções', mundo: 'Clubes do Mundo',
};

/** Busca sem acento: "sao paulo" acha "São Paulo". */
export function normalizeSearch(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
