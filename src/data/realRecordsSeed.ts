// ==============================================================================
// BOLA NA REDE: CARREIRA - RECORDES REAIS DO FUTEBOL (dados factuais públicos)
// Marcas históricas amplamente documentadas (imprensa/FIFA/UEFA/Guinness).
// Valores são fatos públicos; textos são nossos. Quando a contagem varia por
// critério (assistências, títulos), usamos a marca de referência conservadora
// e dizemos isso na tela. Sem copiar texto de nenhuma fonte.
// ==============================================================================

export type RealRecordScope = 'carreira' | 'temporada' | 'jogo' | 'distancia' | 'sequencia';

export interface RealRecordDef {
  id: string;
  icon: string;
  /** Nome curto do recorde. */
  label: string;
  scope: RealRecordScope;
  /** Marca real a alcançar/quebrar. */
  target: number;
  unit: string;
  /** Quem detém a marca na vida real. */
  holder: string;
  /** Contexto factual curto (ano/competição). */
  context: string;
  /** Chave da estatística do jogador comparada (engine/realRecords). */
  statKey: string;
  /** Só faz sentido p/ goleiro? (ainda aparece p/ todos, marcado). */
  goalkeeperOnly?: boolean;
  /** Lote 3A: marca real sem contador no jogo ainda (vitrine honesta). */
  displayOnly?: boolean;
}

export const REAL_RECORDS: RealRecordDef[] = [
  {
    id: 'gols_carreira', icon: '⚽', label: 'Gols na carreira', scope: 'carreira',
    target: 900, unit: 'gols', holder: 'Cristiano Ronaldo',
    context: 'Passou dos 900 gols oficiais por clubes e seleção em 2024, maior marca documentada.',
    statKey: 'careerGoals',
  },
  {
    id: 'gols_ano', icon: '🔥', label: 'Gols num ano/temporada', scope: 'temporada',
    target: 91, unit: 'gols', holder: 'Lionel Messi',
    context: '91 gols em 2012 por clube e seleção, recorde reconhecido do ano civil.',
    statKey: 'seasonGoals',
  },
  {
    id: 'gols_um_clube', icon: '🏟️', label: 'Gols por um só clube', scope: 'carreira',
    target: 672, unit: 'gols', holder: 'Lionel Messi',
    context: '672 gols oficiais pelo Barcelona, maior marca de um jogador num único clube.',
    statKey: 'careerGoals',
  },
  {
    id: 'assistencias_carreira', icon: '👟', label: 'Assistências na carreira', scope: 'carreira',
    target: 400, unit: 'assistências', holder: 'Lionel Messi',
    context: 'Maior garçom da era moderna; a contagem varia por critério, referência pública passa de 400.',
    statKey: 'careerAssists',
  },
  {
    id: 'assistencias_temporada', icon: '🎯', label: 'Assistências numa temporada de liga', scope: 'temporada',
    target: 20, unit: 'assistências', holder: 'Thierry Henry / Kevin De Bruyne',
    context: '20 assistências numa temporada da Premier League, recorde da competição.',
    statKey: 'seasonAssists',
  },
  {
    id: 'hat_tricks_carreira', icon: '🎩', label: 'Hat-tricks na carreira', scope: 'carreira',
    target: 66, unit: 'hat-tricks', holder: 'Cristiano Ronaldo',
    context: 'Líder entre os jogadores da era moderna em jogos com 3+ gols.',
    statKey: 'hatTricks',
  },
  {
    id: 'titulos_carreira', icon: '🏆', label: 'Títulos na carreira', scope: 'carreira',
    target: 44, unit: 'títulos', holder: 'Lionel Messi',
    context: 'Jogador mais titulado da história, acima dos 43 de Daniel Alves.',
    statKey: 'titles',
  },
  {
    id: 'invencibilidade', icon: '🛡️', label: 'Sequência invicta', scope: 'sequencia',
    target: 37, unit: 'jogos sem perder', holder: 'Seleção da Itália',
    context: '37 jogos sem derrota entre 2018 e 2021, recorde de seleções reconhecido pela UEFA.',
    statKey: 'bestUnbeaten',
  },
  {
    id: 'clean_sheets', icon: '🧤', label: 'Jogos sem sofrer gol (liga)', scope: 'carreira',
    target: 202, unit: 'clean sheets', holder: 'Petr Čech',
    context: '202 jogos sem sofrer gol na Premier League, recorde da competição.',
    statKey: 'careerCleanSheets', goalkeeperOnly: true,
  },
  {
    id: 'defesas_temporada', icon: '🧱', label: 'Defesas numa temporada', scope: 'temporada',
    target: 150, unit: 'defesas', holder: 'Goleiros das grandes ligas',
    context: 'Referência pública: os goleiros mais exigidos das ligas top passam de 150 defesas por temporada.',
    statKey: 'seasonSaves', goalkeeperOnly: true,
  },
  {
    id: 'gols_goleiro', icon: '🥅', label: 'Gols de goleiro na carreira', scope: 'carreira',
    target: 131, unit: 'gols', holder: 'Rogério Ceni',
    context: '131 gols marcados como goleiro, recorde mundial da posição.',
    statKey: 'careerGoals', goalkeeperOnly: true,
  },
  {
    id: 'gol_mais_longe', icon: '🚀', label: 'Gol mais longe', scope: 'distancia',
    target: 101, unit: 'metros', holder: 'Leandro Requena',
    context: 'Gol de 101 metros no Chile em 2023, maior distância registrada em jogo profissional.',
    statKey: 'longestGoalM',
  },
  {
    id: 'passe_mais_longe', icon: '📏', label: 'Passe/assistência mais longe', scope: 'distancia',
    target: 70, unit: 'metros', holder: 'Sem recorde oficial',
    context: 'Não existe recorde oficial de passe; 70m é a referência interna do jogo p/ lançamento de outro campo.',
    statKey: 'longestPassM',
  },
  {
    id: 'desarmes_temporada', icon: '✂️', label: 'Desarmes numa temporada', scope: 'temporada',
    target: 130, unit: 'desarmes', holder: 'Volantes das grandes ligas',
    context: 'Referência pública: os maiores ladrões de bola das ligas top passam de 130 desarmes por temporada.',
    statKey: 'seasonTackles',
  },
  {
    id: 'passes_chave_temporada', icon: '🔑', label: 'Passes-chave numa temporada', scope: 'temporada',
    target: 100, unit: 'passes-chave', holder: 'Meias criadores das grandes ligas',
    context: 'Referência pública: os maiores criadores das ligas top passam de 100 passes-chave por temporada.',
    statKey: 'seasonKeyPasses',
  },
  {
    id: 'jogos_carreira', icon: '👕', label: 'Jogos na carreira', scope: 'carreira',
    target: 1000, unit: 'jogos', holder: 'Clube dos 1.000 jogos',
    context: 'Pouquíssimos jogadores na história passaram de 1.000 jogos oficiais.',
    statKey: 'careerMatches',
  },
  // ---- Lote 3A: recordes femininos (fontes FIFA/CBF conferidas 23/12/2026) ----
  {
    id: 'gols_selecao', icon: '🌎', label: 'Gols por seleção', scope: 'carreira',
    target: 190, unit: 'gols', holder: 'Christine Sinclair',
    context: '190 gols em 331 jogos pelo Canadá (2000-2023): maior marca de seleções entre mulheres e homens. Fonte: FIFA.',
    statKey: 'nationalGoals',
  },
  {
    id: 'gols_copas', icon: '🏆', label: 'Gols em Copas do Mundo', scope: 'carreira',
    target: 17, unit: 'gols', holder: 'Marta',
    context: '17 gols em 5 edições de Copa (jogou 6): recorde entre homens e mulheres, acima dos 16 de Klose. Fonte: FIFA.',
    statKey: 'worldCupGoals', displayOnly: true,
  },
  {
    id: 'copas_disputadas', icon: '🗓️', label: 'Copas do Mundo disputadas', scope: 'carreira',
    target: 7, unit: 'Copas', holder: 'Formiga',
    context: '7 Copas (1995-2019) e 7 Olimpíadas: recorde absoluto entre homens e mulheres. Fonte: FIFA.',
    statKey: 'worldCupEditions', displayOnly: true,
  },
  {
    id: 'gols_olimpicos', icon: '🥇', label: 'Gols olímpicos', scope: 'carreira',
    target: 14, unit: 'gols', holder: 'Cristiane',
    context: 'Maior artilheira do futebol olímpico entre mulheres e homens (5+5+2+2). Fonte: FIFA/CBF. Teu contador entra quando o jogo tiver Olimpíada.',
    statKey: 'olympicGoals', displayOnly: true,
  },
  {
    id: 'melhor_do_mundo', icon: '👑', label: 'Vezes melhor do mundo (FIFA)', scope: 'carreira',
    target: 6, unit: 'vezes', holder: 'Marta',
    context: '6x melhor do mundo pela FIFA: 2006-2010 seguidos + The Best 2018. Nenhuma outra jogadora passou de 3. Fonte: FIFA.',
    statKey: 'bestPlayerAwards', displayOnly: true,
  },
];

export const REAL_RECORD_SCOPE_LABEL: Record<RealRecordScope, string> = {
  carreira: 'Carreira',
  temporada: 'Temporada',
  jogo: 'Um jogo',
  distancia: 'Distância',
  sequencia: 'Sequência',
};
