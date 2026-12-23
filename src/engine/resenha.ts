// ==============================================================================
// BOLA NA REDE — RESENHA: diálogos, gírias de Salvador/Brasil e linguagem
// Falas contextuais + filtro de palavrão + interpretação da situação.
// Palavrão é linguagem de vestiário/resenha/rivalidade: sem ofensa
// discriminatória, sem característica protegida, sem ameaça real.
// ==============================================================================

import type { DilemmaEvent } from '@/types/game';

export type LanguageMode = 'completa' | 'sem-palavrao';
export const DEFAULT_LANGUAGE_MODE: LanguageMode = 'completa';

export function normalizeLanguageMode(value: unknown): LanguageMode {
  return value === 'sem-palavrao' ? 'sem-palavrao' : 'completa';
}

// Troca mantém o sentido e o ritmo da frase (não vira asterisco).
const SOFTEN: [RegExp, string][] = [
  [/\bputa que (o )?pariu\b/gi, 'oxe, meu Deus'],
  [/\bfilh[oa] da puta\b/gi, 'filho da mãe'],
  [/\bvai tomar no cu\b/gi, 'vai se lascar'],
  [/\b(cuzao|cuzão|arrombado)\b/gi, 'vacilão'],
  [/\bcaralhos?\b/gi, 'caramba'],
  [/\bporras?\b/gi, 'poxa'],
  [/\bmerdas?\b/gi, 'droga'],
  [/\bdesgra[çc]ad[oa]s?\b/gi, 'danado'],
  [/\bdesgra[çc]a\b/gi, 'droga'],
  [/\bcacete\b/gi, 'caramba'],
  [/\bnem fodendo\b/gi, 'nem a pau'],
  [/\bfodendo\b/gi, 'ferrando'],
  [/\bfodid[oa]s?\b/gi, 'ferrado'],
  [/\bfoda-se\b/gi, 'dane-se'],
  [/\bfoda\b/gi, 'barril'],
  [/\bputo\b/gi, 'pistola'],
  [/\bputa\b/gi, 'danada'],
  [/\bbuceta\b/gi, 'danada'],
  [/\bbosta\b/gi, 'droga'],
  [/\bviado\b/gi, 'vacilão'],
];

/** Suaviza palavrões quando o filtro está ligado ou há menor em cena. */
export function filterProfanity(text: string, mode: LanguageMode, opts?: { minorInScene?: boolean }): string {
  if (mode === 'completa' && !opts?.minorInScene) return text;
  let out = text;
  for (const [re, sub] of SOFTEN) {
    out = out.replace(re, (m) => (m[0] === m[0].toUpperCase() ? sub[0].toUpperCase() + sub.slice(1) : sub));
  }
  return out;
}

export function hasProfanity(text: string): boolean {
  return SOFTEN.some(([re]) => new RegExp(re.source, 'i').test(text));
}

/** Aplica linguagem/idade numa cópia do diálogo (original intacto). */
export function applyLanguageToDilemma(dilemma: DilemmaEvent, mode: LanguageMode, playerAge?: number): DilemmaEvent {
  const minor = typeof playerAge === 'number' && playerAge < 18;
  if (mode === 'completa' && !minor) return dilemma;
  const f = (t?: string) => (t === undefined ? t : filterProfanity(t, mode, { minorInScene: minor }));
  return {
    ...dilemma,
    title: f(dilemma.title) as string,
    situation: f(dilemma.situation) as string,
    description: f(dilemma.description),
    options: dilemma.options.map((o) => ({
      ...o,
      text: f(o.text) as string,
      consequences: {
        ...o.consequences,
        newsHeadline: f(o.consequences.newsHeadline),
        newsBody: f(o.consequences.newsBody),
      },
    })),
  };
}

// ---------------------------------------------------------------------------
// Banco de falas por contexto/personagem (variedade, sem frase genérica)
// ---------------------------------------------------------------------------
export type ResenhaContext =
  | 'companheiro' | 'tecnico' | 'torcida' | 'rival' | 'reporter'
  | 'familia' | 'rua' | 'arena' | 'altinha' | 'vestiario';

export const RESENHA_LINES: Record<ResenhaContext, string[]> = {
  companheiro: [
    'Oxe, véi, tu brocou ontem. Mas se ligue: hoje o bicho pega de novo.',
    'Massa demais, pivete. Só não vai dormir no ponto, tá ligado?',
    'Resenha à parte, tu tá jogando o fino. Segura essa moral aí.',
    'Caralho, que golaço foi aquele? O vestiário inteiro gritou, porra!',
    'Se ligue, meu rei: marcação hoje vem mordendo. Toca e passa.',
    'Tu é barril dobrado, véi. Mas ó: pé no chão que a resenha cobra.',
    'A gente tá contigo, tá ligado? Errou, levanta a cabeça e bora.',
    'Porra, tu correu pra caralho hoje. Mereceu a titularidade, véi.',
  ],
  tecnico: [
    'Se ligue: talento sem disciplina é só promessa, tá ligado?',
    'Oxe, vai ficar olhando a bola passar? Acompanha, porra!',
    'Massa, garoto. É assim que se ganha confiança: treino e silêncio.',
    'Barril é perder por desatenção. Concentra, véi, concentra!',
    'Tu brocou no treino. Agora quero ver no jogo, sem medo.',
    'Não inventa moda, meu rei. Simples, rápido e pra frente.',
  ],
  torcida: [
    'É o pivete de Salvador, porra! Joga muito, véi!',
    'Oxe, esse aí é barril! A arquibancada inteira tá contigo!',
    'Se ligue, craque: a gente canta teu nome, mas cobra também!',
    'Massa demais ver tu vestindo essa camisa, meu rei!',
    'Vai, porra! Corre atrás dessa bola que a gente tá junto!',
    'Resenha na arquibancada é uma coisa, dentro de campo é guerra!',
  ],
  rival: [
    'Oxe, tu acha que aqui é pelada de bairro, é? Se ligue, pivete.',
    'Vem, véi. Quero ver tu passar por mim sem chorar depois.',
    'Resenha tua é massa, mas no campo tu some, tá ligado?',
    'Porra nenhuma, aqui quem manda sou eu. Tenta de novo, vai.',
    'Tu brocou contra os outros. Contra mim o bicho é outro, barril.',
    'Fala muito, joga pouco. Domingo a gente conversa, meu rei.',
  ],
  reporter: [
    'Oxe, a torcida quer saber: tu tá pronto pra pressão, véi?',
    'Se ligue, a manchete de amanhã depende da tua resposta agora.',
    'Massa a atuação, mas e a seca de gols? A resenha cobra, tá ligado?',
    'O rival falou que tu some em jogo grande. Responde aí, meu rei.',
  ],
  familia: [
    'Oxe, meu filho, tu brocou! A rua inteira comentando, véi.',
    'Se ligue: fama é massa, mas pé no chão, tá ligado?',
    'Orgulho da família, pivete. Só não esquece de onde tu veio.',
    'Barril foi te ver na TV, meu rei. Chorei igual criança.',
  ],
  rua: [
    'Oxe, pivete, lembra da quadra da esquina? Tu já era barril ali.',
    'Resenha da rua não perdoa, véi: jogou mal, vira meme no grupo.',
    'Massa te ver subindo, meu rei. Representa o bairro, tá ligado?',
    'Se ligue, a molecada daqui se espelha em tu. Não vacila, porra.',
  ],
  arena: [
    'Vem pro X1, véi! Aqui não tem desculpa, é tu e eu, porra!',
    'Oxe, tomou caneta e ficou puto? Levanta e tenta de novo, pivete.',
    'Barril esse teu drible, mas eu volto pra buscar, tá ligado?',
    'Resenha boa é assim: provocou, tem que sustentar, meu rei.',
  ],
  altinha: [
    'Oxe, segura essa bola, véi! Deixou cair, paga a resenha!',
    'Massa, pivete! Embaixadinha limpa, sem deixar a bola morrer.',
    'Se ligue, o vento tá barril hoje. Toca curto e concentra.',
    'Porra, que controle foi esse? A roda inteira aplaudiu!',
  ],
  vestiario: [
    'Silêncio, porra! Hoje ninguém sai daqui sem deixar tudo em campo!',
    'Oxe, a gente treinou a semana inteira pra isso, véi. Bora!',
    'Resenha acabou, meu rei. Agora é guerra, tá ligado?',
    'Massa o clima, mas se ligue: jogo grande não perdoa vacilo.',
    'Barril é o que espera lá fora. A gente é mais barril ainda!',
  ],
};

/** Escolhe fala sem repetir as recentes (cooldown). */
export function pickResenhaLine(
  context: ResenhaContext,
  recent: string[] = [],
  rng: () => number = Math.random,
): string {
  const bank = RESENHA_LINES[context];
  const fresh = bank.filter((l) => !recent.includes(l));
  const pool = fresh.length ? fresh : bank;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

// ---------------------------------------------------------------------------
// Interpretação: mesma situação, leitura diferente conforme o momento
// ---------------------------------------------------------------------------
export type ResenhaTone = 'resenha' | 'provocador' | 'humilde' | 'puto' | 'professional';

export interface SituationInput {
  morale?: number;        // 0-100
  coachTrust?: number;    // 0-100
  fanApproval?: number;   // 0-100
  squadChemistry?: number;
  result?: 'win' | 'loss' | 'draw';
  age?: number;
  division?: string;      // ex.: 'serie_d', 'serie_a', 'base'
}

export interface SituationReading {
  tone: ResenhaTone;
  label: string;
  line: string;
}

/** Como o entorno lê o jogador agora — muda a fala e o tom sugerido. */
export function interpretSituation(input: SituationInput): SituationReading {
  const { morale = 60, coachTrust = 60, fanApproval = 60, result, age, division } = input;
  if (typeof age === 'number' && age < 18) {
    return { tone: 'humilde', label: 'Pivete da base', line: 'Oxe, pivete, calma: tu tá aprendendo. Se ligue no treino e deixa a resenha pros mais velhos.' };
  }
  if (result === 'loss' && fanApproval < 40) {
    return { tone: 'puto', label: 'Torcida pistola', line: 'Porra, véi, a arquibancada tá pistola contigo. Se ligue: ou responde em campo ou a vaia vira barril.' };
  }
  if (result === 'win' && fanApproval >= 75) {
    return { tone: 'resenha', label: 'Ídolo da resenha', line: 'Tu brocou, meu rei! A torcida canta teu nome e a resenha tá massa demais, tá ligado?' };
  }
  if (coachTrust < 40) {
    return { tone: 'professional', label: 'Técnico de olho', line: 'Se ligue: o professor tá de olho em tu. Nada de resenha fora de hora, véi — treino e silêncio.' };
  }
  if (morale < 40) {
    return { tone: 'humilde', label: 'Moral baixa', line: 'Oxe, cabeça baixa não resolve, pivete. Um jogo bom e a resenha muda, tá ligado?' };
  }
  if (division === 'serie_d' || division === 'base') {
    return { tone: 'provocador', label: 'Fome de subida', line: 'Aqui é barril, véi: ninguém te dá nada. Broca em campo que a subida vem, meu rei.' };
  }
  return { tone: 'resenha', label: 'Clima de resenha', line: 'Massa o momento, véi. Segura a moral, se ligue no próximo jogo e deixa a resenha fluir.' };
}

// ---------------------------------------------------------------------------
// Regional: identidade é Salvador/Bahia (padrão e peso maior). Outros estados
// são tempero — entram conforme origem do personagem ou clube/cidade.
// ---------------------------------------------------------------------------
export type ResenhaRegion = 'bahia' | 'rio' | 'sao-paulo' | 'minas' | 'sul' | 'nordeste' | 'norte' | 'centro-oeste';

export const REGIONAL_LINES: Record<ResenhaRegion, string[]> = {
  bahia: [
    'Oxe, véi, aqui em Salvador a resenha cobra e abraça ao mesmo tempo, tá ligado?',
    'Massa demais, meu rei. Brocou em casa, a arquibancada vira festa.',
    'Se ligue, pivete: barril é jogar aqui e não sentir a pressão da torcida.',
    'Porra, que atuação foi essa, véi? A cidade inteira comentando!',
  ],
  rio: ['Mermão, tu jogou demais hoje. A torcida tá contigo, tá ligado?', 'Qual foi, craque? Resenha aqui é forte, mas tu sustentou.'],
  'sao-paulo': ['Mano, tu foi bem demais hoje. A torcida reconhece quem corre.', 'Fala aí, craque: jogo grande, atuação grande. Sem firula.'],
  minas: ['Uai, sô, tu jogou um bolão hoje. A torcida tá feliz demais.', 'Trem bão é ver tu decidindo assim, craque. Segue firme.'],
  sul: ['Bah, tchê, que partida foi essa? A torcida tá contigo.', 'Capaz que tu não ia decidir, guri. Jogou demais hoje.'],
  nordeste: ['Oxente, macho, tu jogou demais. A torcida tá em festa contigo.', 'Eita, craque arretado! Segue assim que a arquibancada abraça.'],
  norte: ['Égua, mano, tu brocou hoje. A torcida tá orgulhosa demais.', 'Pai d\u2019égua, que atuação! Segue firme, craque.'],
  'centro-oeste': ['Uai, goiano, tu decidiu hoje. A torcida tá contigo demais.', 'Bão demais te ver jogando assim, craque. Segue firme.'],
};

const REGION_BY_UF: Record<string, ResenhaRegion> = {
  BA: 'bahia', RJ: 'rio', SP: 'sao-paulo', MG: 'minas',
  RS: 'sul', SC: 'sul', PR: 'sul',
  PE: 'nordeste', CE: 'nordeste', RN: 'nordeste', PB: 'nordeste', AL: 'nordeste', SE: 'nordeste', PI: 'nordeste', MA: 'nordeste',
  PA: 'norte', AM: 'norte', AC: 'norte', RO: 'norte', RR: 'norte', AP: 'norte', TO: 'norte',
  GO: 'centro-oeste', DF: 'centro-oeste', MT: 'centro-oeste', MS: 'centro-oeste',
};

/** Região pelo clube/cidade/UF; sem pista, Salvador/Bahia é o padrão. */
export function regionFromClub(clubIdOrName?: string): ResenhaRegion {
  if (!clubIdOrName) return 'bahia';
  const s = clubIdOrName.toLowerCase();
  const uf = s.match(/[_-](ba|rj|sp|mg|rs|sc|pr|pe|ce|rn|pb|al|se|pi|ma|pa|am|ac|ro|rr|ap|to|go|df|mt|ms)\b/);
  if (uf) return REGION_BY_UF[uf[1].toUpperCase()];
  if (/bahia|vitoria|salvador|juazeirense|jacuipe|galicia/.test(s)) return 'bahia';
  if (/flamengo|fluminense|botafogo|vasco|rio/.test(s)) return 'rio';
  if (/corinthians|palmeiras|sao_paulo|santos|ponte|guarani|bragantino|mirassol|novorizontino/.test(s)) return 'sao-paulo';
  if (/atletico_mg|atletico-mg|cruzeiro|america_mg|tombense|villa_nova|pouso/.test(s)) return 'minas';
  if (/gremio|internacional|juventude|coritiba|athletico|chapecoense|avai|criciuma|figueirense|parana|londrina|operario_pr/.test(s)) return 'sul';
  if (/sport|nautico|santa_cruz|fortaleza|ceara|bahia_de_feira|crb|csa|abc|america_rn|confianca|sergipe|sampaio|moto|botafogo_pb|treze|campinense/.test(s)) return 'nordeste';
  if (/remo|paysandu|manaus|amazonas|aguia|tocantinopolis|porto_velho|humaita/.test(s)) return 'norte';
  if (/goias|goianiense|vila_nova|brasiliense|gama|cuiaba|operario_mt|novoperario|dourados/.test(s)) return 'centro-oeste';
  return 'bahia';
}

/**
 * Fala regional com peso de Salvador: fora da Bahia, ~1 em 3 falas é local
 * e o resto segue baiano (identidade do jogo), salvo origem explícita.
 */
export function pickRegionalLine(opts: {
  clubIdOrName?: string; origin?: ResenhaRegion; recent?: string[]; rng?: () => number;
} = {}): string {
  const rng = opts.rng ?? Math.random;
  const region = opts.origin ?? regionFromClub(opts.clubIdOrName);
  const useLocal = region === 'bahia' || !!opts.origin || rng() < 0.34;
  const bank = useLocal ? REGIONAL_LINES[region] : REGIONAL_LINES.bahia;
  const fresh = bank.filter((l) => !(opts.recent ?? []).includes(l));
  const pool = fresh.length ? fresh : bank;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}
