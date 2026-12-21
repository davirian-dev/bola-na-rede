import { describe, expect, it } from 'vitest';
import { generateWeeklyNews, NEWS_VARIANT_COUNTS } from '@/engine/newsGenerator';
import type { Club, Fixture, GameState } from '@/types/game';

// Simulação longa do feed de notícias da carreira: 10 temporadas x 48 semanas,
// rodada com 10 jogos, clássicos, goleadas, hat-tricks ocasionais e Copa.
// Mede repetição do que o jogador realmente lê (manchete + corpo), não só a
// chave do template: manchete normalizada troca dígitos e nomes conhecidos
// por '#', então "Rodada 12..." e "Rodada 30..." contam como repetição.

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const CLUB_NAMES = [
  'Águia do Norte', 'Estrela do Sul', 'Porto Azul', 'Serra Verde', 'União Central',
  'Atlético do Vale', 'Real Litoral', 'Grêmio Serrano', 'Vitória do Oeste', 'Ponte Alta',
  'Ferroviário FC', 'Náutico do Rio', 'Operário EC', 'Juventude Bairrista', 'América do Planalto',
  'Comercial SC', 'Ypiranga do Campo', 'São Cristóvão FC', 'Botafogo da Serra', 'Guarani do Sul',
];
const PLAYER_NAMES = [
  'Rafael Costa', 'Bruno Almeida', 'Caio Ferreira', 'Diego Santos', 'Enzo Ribeiro',
  'Felipe Duarte', 'Gabriel Pinto', 'Henrique Melo', 'Igor Cardoso', 'João Vitor',
  'Kaique Souza', 'Lucas Prado', 'Matheus Rocha', 'Nicolas Freitas', 'Otávio Lima',
  'Pedro Sales', 'Renan Vieira', 'Samuel Barros', 'Thiago Moraes', 'Vinícius Ramos',
];

function buildClubs(): Record<string, Club> {
  const clubs: Record<string, Club> = {};
  CLUB_NAMES.forEach((name, i) => {
    const id = `club-${i}`;
    const rival = `club-${i % 2 === 0 ? i + 1 : i - 1}`;
    clubs[id] = {
      id,
      name,
      shortName: name.slice(0, 3).toUpperCase(),
      division: i < 10 ? 'A' : 'B',
      rivalClubIds: [rival],
      derbyName: i % 2 === 0 ? `Clássico ${name.split(' ')[0]}` : undefined,
    } as unknown as Club;
  });
  return clubs;
}

function goals(rng: () => number): number {
  const r = rng();
  if (r < 0.28) return 0;
  if (r < 0.58) return 1;
  if (r < 0.82) return 2;
  if (r < 0.94) return 3;
  if (r < 0.985) return 4;
  return 5;
}

interface SimResult {
  headlines: string[];
  bodies: string[];
  skeletons: string[];
  weeks: number;
}

function simulate(seed: number, seasons = 10): SimResult {
  const rng = seeded(seed);
  const originalRandom = Math.random;
  Math.random = rng;
  try {
    const clubs = buildClubs();
    const clubIds = Object.keys(clubs);
    const headlines: string[] = [];
    const bodies: string[] = [];
    let recent: string[] = [];
    let weeks = 0;

    const skeleton = (text: string) => {
      let out = text.replace(/\d+/g, '#');
      for (const name of [...CLUB_NAMES, ...PLAYER_NAMES]) out = out.split(name).join('#');
      return out;
    };

    for (let season = 0; season < seasons; season++) {
      for (let week = 1; week <= 48; week++) {
        weeks++;
        // Rodada: embaralha clubes e monta 10 confrontos; a cada ~6 semanas
        // força um clássico (par rival) na rodada, como no calendário real.
        const order = [...clubIds].sort(() => rng() - 0.5);
        if (week % 6 === 0) {
          const pair = Math.floor(rng() * 10) * 2;
          order.splice(order.indexOf(`club-${pair}`), 1);
          order.splice(order.indexOf(`club-${pair + 1}`), 1);
          order.unshift(`club-${pair}`, `club-${pair + 1}`);
        }
        const fixtures: Fixture[] = [];
        for (let m = 0; m < 10; m++) {
          const homeClubId = order[m * 2];
          const awayClubId = order[m * 2 + 1];
          const homeGoals = goals(rng);
          const awayGoals = goals(rng);
          const scorers: Fixture['scorers'] = [];
          const addScorers = (clubId: string, count: number) => {
            const clubIdx = Number(clubId.split('-')[1]);
            for (let g = 0; g < count; g++) {
              // Centroavante concentra gols: hat-trick acontece de vez em quando.
              const scorerIdx = rng() < 0.55 ? clubIdx : Math.floor(rng() * PLAYER_NAMES.length);
              scorers.push({
                playerId: `p-${scorerIdx}`,
                playerName: PLAYER_NAMES[scorerIdx],
                clubId,
                minute: 1 + Math.floor(rng() * 90),
              } as NonNullable<Fixture['scorers']>[number]);
            }
          };
          addScorers(homeClubId, homeGoals);
          addScorers(awayClubId, awayGoals);
          fixtures.push({
            id: `f-${season}-${week}-${m}`,
            week,
            competition: week % 9 === 0 && m === 0 ? 'copa_brasil' : 'brasileirao_a',
            homeClubId,
            awayClubId,
            homeGoals,
            awayGoals,
            isPlayed: true,
            scorers,
          } as unknown as Fixture);
        }

        const state = {
          currentWeek: week,
          seasonYear: 2026 + season,
          clubs,
          recentNewsTemplates: recent,
        } as unknown as GameState;
        const promoted = week === 20 && season % 3 === 0 ? PLAYER_NAMES[season % PLAYER_NAMES.length] : undefined;
        const { news, updatedRecentTemplates } = generateWeeklyNews(state, fixtures, promoted);
        recent = updatedRecentTemplates;
        for (const item of news) {
          headlines.push(item.headline);
          bodies.push(item.body);
        }
      }
    }
    return { headlines, bodies, skeletons: headlines.map(skeleton), weeks };
  } finally {
    Math.random = originalRandom;
  }
}

/** Fração de itens que repetem um item visto dentro da janela anterior. */
function duplicateRateInWindow(items: string[], window: number): number {
  let dup = 0;
  for (let i = 0; i < items.length; i++) {
    if (items.slice(Math.max(0, i - window), i).includes(items[i])) dup++;
  }
  return items.length ? dup / items.length : 0;
}

function minRepeatGap(items: string[]): number {
  const lastSeen = new Map<string, number>();
  let min = Infinity;
  items.forEach((item, i) => {
    const prev = lastSeen.get(item);
    if (prev !== undefined) min = Math.min(min, i - prev);
    lastSeen.set(item, i);
  });
  return min;
}

describe('notícias da carreira: repetição em simulação longa', () => {
  it('mede e limita duplicatas em janela (10 temporadas)', () => {
    const sim = simulate(20261221);
    const metrics = {
      semanas: sim.weeks,
      noticias: sim.headlines.length,
      manchetesUnicas: new Set(sim.headlines).size,
      corposUnicos: new Set(sim.bodies).size,
      esqueletosUnicos: new Set(sim.skeletons).size,
      dupMancheteExataJanela20: duplicateRateInWindow(sim.headlines, 20),
      dupEsqueletoJanela20: duplicateRateInWindow(sim.skeletons, 20),
      dupCorpoJanela20: duplicateRateInWindow(sim.bodies, 20),
      dupEsqueletoJanela10: duplicateRateInWindow(sim.skeletons, 10),
      dupCorpoJanela10: duplicateRateInWindow(sim.bodies, 10),
      menorIntervaloEsqueleto: minRepeatGap(sim.skeletons),
      menorIntervaloCorpo: minRepeatGap(sim.bodies),
    };
    console.log('[news-repetition]', JSON.stringify(metrics, null, 2));

    expect(sim.headlines.length).toBeGreaterThan(400);
    // Antes (21/12/2026): 26 esqueletos únicos, dup. esqueleto janela20 =
    // 90,7%, corpo = 78,0%, janela10 = 8,5%, intervalo mínimo = 1.
    // Teto de repetição percebida: nada repetindo dentro das 20 notícias
    // anteriores e intervalo mínimo acima da janela.
    expect(metrics.dupEsqueletoJanela10).toBe(0);
    expect(metrics.dupCorpoJanela10).toBe(0);
    expect(metrics.dupEsqueletoJanela20).toBe(0);
    expect(metrics.dupCorpoJanela20).toBe(0);
    expect(metrics.menorIntervaloEsqueleto).toBeGreaterThan(20);
    expect(metrics.esqueletosUnicos).toBeGreaterThanOrEqual(70);
    expect(metrics.corposUnicos).toBeGreaterThanOrEqual(120);
    // Baralhos mínimos por pauta (engordar, nunca encolher sem revisar a métrica).
    expect(NEWS_VARIANT_COUNTS.standard).toBeGreaterThanOrEqual(30);
    expect(NEWS_VARIANT_COUNTS.goleada).toBeGreaterThanOrEqual(8);
    expect(NEWS_VARIANT_COUNTS.derbyWin).toBeGreaterThanOrEqual(6);
    expect(NEWS_VARIANT_COUNTS.hatTrick).toBeGreaterThanOrEqual(6);
    expect(NEWS_VARIANT_COUNTS.zebra).toBeGreaterThanOrEqual(6);
    expect(NEWS_VARIANT_COUNTS.promotion).toBeGreaterThanOrEqual(5);
  });

  it('segura a repetição em outras sementes de simulação', () => {
    for (const seed of [1, 7, 99, 424242]) {
      const sim = simulate(seed, 6);
      expect(duplicateRateInWindow(sim.skeletons, 10)).toBe(0);
      expect(duplicateRateInWindow(sim.bodies, 10)).toBe(0);
      expect(duplicateRateInWindow(sim.skeletons, 20)).toBeLessThan(0.02);
      expect(duplicateRateInWindow(sim.bodies, 20)).toBeLessThan(0.02);
    }
  });

  it('não repete a mesma manchete em semanas seguidas nem com pool esgotado', () => {
    // Semana sem nenhum evento especial, várias seguidas: o baralho precisa
    // girar sem repetir esqueleto até esgotar, e reembaralhar sem colar na última.
    const clubs = buildClubs();
    const quiet: Fixture[] = [{
      id: 'q1', week: 1, competition: 'brasileirao_a',
      homeClubId: 'club-0', awayClubId: 'club-4',
      homeGoals: 1, awayGoals: 1, isPlayed: true, scorers: [],
    } as unknown as Fixture];
    let recent: string[] = [];
    const seen: string[] = [];
    for (let week = 1; week <= 40; week++) {
      const state = {
        currentWeek: week, seasonYear: 2026, clubs, recentNewsTemplates: recent,
      } as unknown as GameState;
      const out = generateWeeklyNews(state, quiet);
      recent = out.updatedRecentTemplates;
      expect(out.news).toHaveLength(1);
      seen.push(out.news[0].headline.replace(/\d+/g, '#'));
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
    expect(duplicateRateInWindow(seen, 10)).toBe(0);
    expect(new Set(seen).size).toBeGreaterThanOrEqual(28);
  });

  it('evento especial recorrente (goleada) varia a manchete em vez de sumir ou repetir', () => {
    const clubs = buildClubs();
    let recent: string[] = [];
    const headlines: string[] = [];
    for (let week = 1; week <= 12; week++) {
      const fixtures: Fixture[] = [{
        id: `g${week}`, week, competition: 'brasileirao_a',
        homeClubId: 'club-0', awayClubId: 'club-4',
        homeGoals: 4, awayGoals: 0, isPlayed: true,
        scorers: [0, 1, 2, 3].map((i) => ({
          playerId: `p-${i}`, playerName: PLAYER_NAMES[i], clubId: 'club-0', minute: 10 + i * 15,
        })),
      } as unknown as Fixture];
      const state = {
        currentWeek: week, seasonYear: 2026, clubs, recentNewsTemplates: recent,
      } as unknown as GameState;
      const out = generateWeeklyNews(state, fixtures);
      recent = out.updatedRecentTemplates;
      expect(out.news.length).toBeGreaterThanOrEqual(1);
      headlines.push(out.news[0].headline);
    }
    // 12 goleadas seguidas do mesmo clube: ritmo por categoria espaça a pauta
    // (não domina o feed), mas quando ela volta, volta com manchete nova do
    // baralho — nunca a mesma abertura repetida.
    const goleadaHeadlines = headlines.filter((h) => h.includes('Águia do Norte'));
    expect(goleadaHeadlines.length).toBeGreaterThanOrEqual(2);
    expect(new Set(goleadaHeadlines).size).toBe(goleadaHeadlines.length);
    for (let i = 1; i < headlines.length; i++) expect(headlines[i]).not.toBe(headlines[i - 1]);
    expect(duplicateRateInWindow(headlines.map((h) => h.replace(/\d+/g, '#')), 10)).toBe(0);
  });

  it('save antigo com recentNewsTemplates curto/legado continua funcionando', () => {
    const clubs = buildClubs();
    const fixtures: Fixture[] = [{
      id: 'old1', week: 30, competition: 'brasileirao_a',
      homeClubId: 'club-0', awayClubId: 'club-4',
      homeGoals: 2, awayGoals: 2, isPlayed: true, scorers: [],
    } as unknown as Fixture];
    for (const legacy of [undefined, [], ['tpl_std_fever', 'tpl_goleada_atropelo']]) {
      const state = {
        currentWeek: 30, seasonYear: 2028, clubs, recentNewsTemplates: legacy,
      } as unknown as GameState;
      const out = generateWeeklyNews(state, fixtures);
      expect(out.news).toHaveLength(1);
      expect(out.news[0].headline.length).toBeGreaterThan(10);
      expect(Array.isArray(out.updatedRecentTemplates)).toBe(true);
    }
  });
});
