// ==============================================================================
// BOLA NA REDE: DESAFIOS (src/engine/desafios.ts)
// Cenários jogáveis de verdade: cada desafio é uma sequência curta de jogos
// em que o jogador escolhe a postura (atacar/equilibrar/defender) a cada
// partida. Nada de "simular e concluir" — a missão se ganha ou se perde no
// resultado, com progresso salvo no aparelho e um desafio do dia rotativo.
// Separado da carreira: não toca save, semana nem tabela.
// ==============================================================================

export type DesafioPosture = 'atacar' | 'equilibrar' | 'defender';
export type DesafioKind = 'pontos' | 'gols' | 'invicto';

export interface DesafioScenario {
  id: string;
  title: string;
  tag: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil' | 'Lendário';
  clubName: string;
  description: string;
  startingSituation: string;
  winCondition: string;
  /** Jogos da missão. */
  matches: number;
  kind: DesafioKind;
  /** Meta: pontos somados, gols marcados ou jogos sem perder. */
  target: number;
  /** Força do teu time e dos adversários (0–100). */
  teamStrength: number;
  opponentStrength: number;
  rewardPoints: number;
  /**
   * Chance estimada de cumprir a missão com a melhor postura, medida por
   * Monte Carlo (20 mil sims/cenário, 21/12/2026). O rótulo de
   * dificuldade deriva dela: Fácil ≥45% · Médio 25–44% · Difícil 12–24%
   * · Lendário <12%. Rótulo sem número enganava (auditoria 21/12).
   */
  winRateEstimate: number;
}

type Row = [string, string, string, DesafioScenario['difficulty'], string, string, string, string, number, DesafioKind, number, number, number, number, number];

// id, título, tag, dificuldade (derivada da chance), clube, descrição, situação, missão, jogos, tipo, meta, força time, força rival, recompensa, chance estimada %
const ROWS: Row[] = [
  ['degola-serie-a', 'Milagre Contra a Degola', 'Série A • Salvação', 'Difícil', 'Vasco da Gama', 'Afundado no Z4 a 8 rodadas do fim, torcida em desespero. Cada ponto é oxigênio.', '18º lugar • 31 pontos', 'Somar 13 pontos em 8 jogos e sair do Z4', 8, 'pontos', 13, 72, 76, 120, 22],
  ['virada-final-copa', 'Virada Histórica na Final', 'Copa do Brasil • Decisão', 'Lendário', 'Flamengo', 'Final em casa, rival forte e a taça a 3 jogos de distância no mata-mata curto.', 'Quartas de final • jogo único', 'Vencer os 3 jogos do mata-mata (9 pontos)', 3, 'pontos', 9, 84, 83, 200, 8],
  ['garoto-copinha', 'O Garoto de Ouro da Copinha', 'Base Sub-20 • Oportunidade', 'Fácil', 'Palmeiras Sub-20', '16 anos e titular nas últimas rodadas da Copinha. Olheiro de clube europeu na arquibancada.', 'Fase final da Copinha', 'Marcar 4 gols em 5 jogos', 5, 'gols', 4, 70, 66, 90, 76],
  ['g4-serie-b', 'Arrancada do Acesso', 'Série B • Subida', 'Difícil', 'Sport Recife', 'A 4 pontos do G4 com 5 rodadas restantes. Tropeço em casa é proibido.', '5º lugar • 5 rodadas', 'Somar 11 pontos em 5 jogos e subir', 5, 'pontos', 11, 74, 72, 110, 20],
  ['baiano-classico', 'Ba-Vi da Vida', 'Baiano • Clássico', 'Médio', 'Bahia', 'Semifinal do Baiano em dois jogos contra o rival. Salvador para.', 'Semifinal • ida e volta', 'Somar 4 pontos nos 2 clássicos', 2, 'pontos', 4, 76, 76, 100, 38],
  ['serie-d-peneira', 'Da Poeira da Série D', 'Série D • Raiz', 'Médio', 'Águia de Marabá', 'Elenco curto, viagem longa e campo pesado. É vencer ou voltar pra casa cedo.', 'Fase de grupos • 6 jogos', 'Somar 12 pontos em 6 jogos', 6, 'pontos', 12, 62, 58, 80, 41],
  ['muralha-serie-c', 'Muralha da Série C', 'Série C • Defesa', 'Difícil', 'Remo', 'O acesso passa pela defesa: o time não pode perder na reta final.', 'Reta final • 6 jogos', 'Passar 6 jogos invicto', 6, 'invicto', 6, 68, 68, 110, 12],
  ['artilheiro-serie-b', 'Artilheiro da Série B', 'Série B • Gols', 'Fácil', 'Goiás', 'Briga pela artilharia a 6 rodadas do fim: faltam 5 gols pro troféu.', '6 rodadas restantes', 'Marcar 5 gols em 6 jogos', 6, 'gols', 5, 75, 74, 130, 67],
  ['liberta-grupo-morte', 'Grupo da Morte', 'Libertadores • Grupo', 'Difícil', 'Botafogo', 'Grupo com dois gigantes do continente. Classificar é façanha.', 'Fase de grupos • 6 jogos', 'Somar 11 pontos em 6 jogos', 6, 'pontos', 11, 82, 85, 190, 18],
  ['sulamericana-fora', 'Noite de Sul-Americana', 'Sul-Americana • Fora de casa', 'Médio', 'Fortaleza', 'Altitude, torcida hostil e mata-mata curto no continente.', 'Oitavas • ida e volta + quartas', 'Somar 7 pontos em 4 jogos', 4, 'pontos', 7, 78, 80, 140, 34],
  ['paulistao-zebra', 'Zebra do Paulistão', 'Paulistão • Interior', 'Lendário', 'Mirassol', 'Interior contra os grandes da capital na fase final do estadual.', 'Quartas, semi e final', 'Somar 7 pontos em 3 jogos', 3, 'pontos', 7, 74, 80, 150, 7],
  ['carioca-flu-fla', 'Fla-Flu Decisivo', 'Carioca • Clássico', 'Médio', 'Fluminense', 'Semifinal do Carioca contra o maior rival, Maracanã dividido.', 'Semifinal • 2 jogos', 'Somar 4 pontos nos 2 jogos', 2, 'pontos', 4, 80, 81, 110, 34],
  ['gauchao-grenal', 'Grenal da Final', 'Gaúcho • Clássico', 'Fácil', 'Grêmio', 'Final do Gauchão em dois Grenais. Quem perde, ouve o ano inteiro.', 'Final • 2 jogos', 'Não perder nenhum dos 2 Grenais', 2, 'invicto', 2, 79, 79, 110, 49],
  ['mineiro-atletico', 'Mineiro Pegado', 'Mineiro • Reta final', 'Fácil', 'Atlético Mineiro', 'Favorito no estadual, mas tropeço vira crise na imprensa.', 'Reta final • 5 jogos', 'Somar 12 pontos em 5 jogos', 5, 'pontos', 12, 81, 70, 80, 57],
  ['selecao-eliminatorias', 'Rumo à Copa', 'Seleção • Eliminatórias', 'Médio', 'Seleção do Brasil', 'Data Fifa dupla contra rivais sul-americanos. Convocação em jogo.', '2 jogos de Eliminatórias', 'Somar 6 pontos nos 2 jogos', 2, 'pontos', 6, 86, 82, 160, 26],
  ['sub20-mundial', 'Mundial Sub-20', 'Base • Seleção', 'Fácil', 'Brasil Sub-20', 'Mata-mata do Mundial Sub-20: cada jogo é vitrine pra Europa.', 'Mata-mata • 4 jogos', 'Marcar 4 gols em 4 jogos', 4, 'gols', 4, 76, 77, 150, 48],
  ['salvar-serie-b', 'Fugir da Série C', 'Série B • Degola', 'Médio', 'Ponte Preta', 'Z4 da Série B a 6 rodadas do fim. Cair é desastre financeiro.', '17º lugar • 6 rodadas', 'Somar 10 pontos em 6 jogos', 6, 'pontos', 10, 68, 71, 120, 28],
  ['invicto-casa', 'Fortaleza em Casa', 'Série A • Mandante', 'Lendário', 'Athletico Paranaense', 'Sequência de jogos em casa contra times do G6. A torcida cobra invencibilidade.', '5 jogos em casa', 'Passar 5 jogos invicto', 5, 'invicto', 5, 78, 80, 120, 11],
  ['hat-trick-classico', 'Noite de Hat-Trick', 'Clássico • Gols', 'Médio', 'Corinthians', 'Três clássicos seguidos no calendário. A torcida quer gol, não empate.', '3 clássicos seguidos', 'Marcar 4 gols em 3 clássicos', 3, 'gols', 4, 79, 80, 180, 28],
  ['acesso-serie-c', 'Acesso da Série C', 'Série C • Mata-mata', 'Médio', 'Náutico', 'Quadrangular do acesso: 6 jogos pra voltar à Série B.', 'Quadrangular • 6 jogos', 'Somar 11 pontos em 6 jogos', 6, 'pontos', 11, 69, 68, 110, 35],
];

export const DESAFIO_SCENARIOS: DesafioScenario[] = ROWS.map(
  ([id, title, tag, difficulty, clubName, description, startingSituation, winCondition, matches, kind, target, teamStrength, opponentStrength, rewardPoints, winRateEstimate]) => ({
    id, title, tag, difficulty, clubName, description, startingSituation, winCondition,
    matches, kind, target, teamStrength, opponentStrength, rewardPoints, winRateEstimate,
  }),
);

export interface DesafioMatchResult {
  posture: DesafioPosture;
  outcome: 'win' | 'draw' | 'loss';
  goalsFor: number;
  goalsAgainst: number;
  /** Gols teus na partida (missões de artilharia). */
  yourGoals: number;
  points: number;
}

const POSTURE = {
  atacar: { attack: 0.45, concede: 0.35, yourShare: 0.16 },
  equilibrar: { attack: 0, concede: 0, yourShare: 0.1 },
  defender: { attack: -0.4, concede: -0.45, yourShare: 0.04 },
} as const;

function poisson(lambda: number, rng: () => number): number {
  const limit = Math.exp(-Math.max(0.05, lambda));
  let k = 0;
  let p = 1;
  do { k += 1; p *= rng(); } while (p > limit && k < 8);
  return k - 1;
}

/**
 * Um jogo da missão. Postura muda o jogo de verdade: atacar marca mais e
 * sofre mais (bom pra missão de gols/pontos), defender segura o invicto.
 * `playerOverall` (carreira) dá um empurrão pequeno e com teto.
 */
export function playDesafioMatch(
  scenario: DesafioScenario,
  posture: DesafioPosture,
  rng: () => number = Math.random,
  playerOverall?: number,
): DesafioMatchResult {
  const edge = (scenario.teamStrength - scenario.opponentStrength) / 18;
  const careerBoost = playerOverall ? Math.max(-0.15, Math.min(0.25, (playerOverall - 70) / 120)) : 0;
  const p = POSTURE[posture];
  const goalsFor = poisson(1.25 + edge + p.attack + careerBoost, rng);
  const goalsAgainst = poisson(1.2 - edge + p.concede, rng);
  const outcome = goalsFor > goalsAgainst ? 'win' : goalsFor === goalsAgainst ? 'draw' : 'loss';
  let yourGoals = 0;
  for (let i = 0; i < goalsFor; i += 1) {
    if (rng() < 0.38 + p.yourShare) yourGoals += 1;
  }
  return {
    posture, outcome, goalsFor, goalsAgainst, yourGoals,
    points: outcome === 'win' ? 3 : outcome === 'draw' ? 1 : 0,
  };
}

export interface DesafioProgress {
  played: number;
  points: number;
  yourGoals: number;
  unbeaten: number;
  /** Valor que conta pra meta, conforme o tipo da missão. */
  value: number;
  finished: boolean;
  won: boolean;
  /** Ainda dá pra cumprir a meta com os jogos que faltam. */
  alive: boolean;
}

export function evaluateDesafio(scenario: DesafioScenario, results: DesafioMatchResult[]): DesafioProgress {
  const points = results.reduce((acc, r) => acc + r.points, 0);
  const yourGoals = results.reduce((acc, r) => acc + r.yourGoals, 0);
  const unbeaten = results.filter((r) => r.outcome !== 'loss').length;
  const value = scenario.kind === 'pontos' ? points : scenario.kind === 'gols' ? yourGoals : unbeaten;
  const played = results.length;
  const finished = played >= scenario.matches;
  const remaining = scenario.matches - played;
  const maxGain = scenario.kind === 'pontos' ? remaining * 3 : scenario.kind === 'gols' ? remaining * 3 : remaining;
  const alive = scenario.kind === 'invicto'
    ? unbeaten === played
    : value + maxGain >= scenario.target;
  return {
    played, points, yourGoals, unbeaten, value,
    finished,
    won: finished && value >= scenario.target && (scenario.kind !== 'invicto' || unbeaten === scenario.matches),
    alive,
  };
}

/** Desafio do dia: gira pelo calendário, mesmo pra todo mundo no aparelho. */
export function dailyDesafio(dateKey: string): DesafioScenario {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  return DESAFIO_SCENARIOS[hash % DESAFIO_SCENARIOS.length];
}

export interface DesafioSave {
  completed: string[];
  attempts: Record<string, number>;
  points: number;
  dailyDoneOn?: string;
}

export const EMPTY_DESAFIO_SAVE: DesafioSave = { completed: [], attempts: {}, points: 0 };

export function parseDesafioSave(raw: string | null): DesafioSave {
  if (!raw) return { ...EMPTY_DESAFIO_SAVE };
  try {
    const data = JSON.parse(raw) as Partial<DesafioSave>;
    return {
      completed: Array.isArray(data.completed) ? data.completed.filter((id) => DESAFIO_SCENARIOS.some((s) => s.id === id)) : [],
      attempts: data.attempts && typeof data.attempts === 'object' ? data.attempts : {},
      points: typeof data.points === 'number' && data.points >= 0 ? data.points : 0,
      dailyDoneOn: typeof data.dailyDoneOn === 'string' ? data.dailyDoneOn : undefined,
    };
  } catch {
    return { ...EMPTY_DESAFIO_SAVE };
  }
}
