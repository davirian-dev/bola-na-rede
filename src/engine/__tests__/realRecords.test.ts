import { describe, expect, it } from 'vitest';
import { checkRecordNews, compareRealRecords, userRecordStats } from '@/engine/realRecords';
import { REAL_RECORDS } from '@/data/realRecordsSeed';
import { buildTrophyCollection } from '@/engine/trophyCollection';
import { GameState } from '@/types/game';

function state(extra: Record<string, unknown> = {}): GameState {
  return {
    mode: 'player', seasonYear: 2030, currentWeek: 20, trophies: [], clubs: {},
    playerProfile: {
      id: 'u1', name: 'Craque Teste', nickname: 'Craque', position: 'ATA', clubId: 'a',
      stats: { matchesPlayed: 30, goals: 25, assists: 18, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7.5 },
      careerStats: { matchesPlayed: 400, goals: 700, assists: 300, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7.4 },
      careerRecords: { hatTricks: 40, derbyPlayed: 0, derbyWins: 0, invincibleStreak: 5, bestInvincibleStreak: 30, promotedToSenior: true },
      momentRecords: { longestGoalM: 55, longestPassM: 72, hardestShotKmh: 130, bestDribbleChain: 5, distanceGoals: 3, shotHeatmap: [], passHeatmap: [] },
      titles: { serie_a: 20, copa: 15 },
      ...extra,
    },
  } as unknown as GameState;
}

describe('recordes reais x jogador', () => {
  it('catálogo factual completo, sem alvo zerado', () => {
    expect(REAL_RECORDS.length).toBeGreaterThanOrEqual(14);
    for (const r of REAL_RECORDS) {
      expect(r.target).toBeGreaterThan(0);
      expect(r.holder.length).toBeGreaterThan(2);
      expect(r.context.length).toBeGreaterThan(10);
    }
    const ids = REAL_RECORDS.map((r) => r.id);
    for (const id of ['gols_carreira', 'gols_ano', 'assistencias_carreira', 'invencibilidade', 'gol_mais_longe', 'titulos_carreira']) {
      expect(ids).toContain(id);
    }
  });

  it('soma temporada + carreira e calcula %/falta', () => {
    const stats = userRecordStats(state());
    expect(stats.careerGoals).toBe(725);
    expect(stats.careerAssists).toBe(318);
    const cmp = compareRealRecords(state());
    const gols = cmp.find((c) => c.def.id === 'gols_carreira')!;
    expect(gols.pct).toBe(81);
    expect(gols.status).toBe('aproximando');
    expect(gols.missing).toBe(175);
    const passe = cmp.find((c) => c.def.id === 'passe_mais_longe')!;
    expect(passe.status).toBe('quebrado');
  });

  it('goleiro vê recordes de goleiro; atacante não', () => {
    const ata = compareRealRecords(state()).map((c) => c.def.id);
    expect(ata).not.toContain('clean_sheets');
    const gol = compareRealRecords(state({ position: 'GOL' })).map((c) => c.def.id);
    expect(gol).toContain('clean_sheets');
    expect(gol).toContain('gols_goleiro');
  });

  it('notícia de aproximação e de quebra, uma vez por marco', () => {
    const first = checkRecordNews(state(), []);
    const headlines = first.news.map((n) => n.headline).join(' ');
    expect(headlines).toContain('RECORDE QUEBRADO');
    expect(headlines).toContain('DE OLHO NO RECORDE');
    expect(first.news.every((n) => n.category === 'recorde')).toBe(true);
    const second = checkRecordNews(state(), first.seenKeys);
    expect(second.news).toHaveLength(0);
  });

  it('recorde quebrado entra na coleção/vitrine', () => {
    const items = buildTrophyCollection(state());
    const recorde = items.find((i) => i.category === 'recorde');
    expect(recorde).toBeTruthy();
    expect(recorde!.name).toContain('Recorde quebrado');
  });

  it('save antigo sem campos novos não quebra', () => {
    const old = { mode: 'player', seasonYear: 2026, currentWeek: 1, trophies: [], playerProfile: { name: 'Novo', position: 'ATA', stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0 } } } as unknown as GameState;
    expect(compareRealRecords(old).every((c) => c.userValue === 0)).toBe(true);
    expect(checkRecordNews(old, []).news).toHaveLength(0);
  });
});
