import { describe, expect, it, vi } from 'vitest';
import {
  buildCareerShareText,
  buildRoundResultShareText,
  buildWhatsAppShareUrl,
  shareResultText,
} from '../shareResult';

describe('buildWhatsAppShareUrl', () => {
  it('gera wa.me só com texto, sem número pessoal', () => {
    const url = buildWhatsAppShareUrl('Olá, grupo! ⚽');
    expect(url).toBe(`https://wa.me/?text=${encodeURIComponent('Olá, grupo! ⚽')}`);
    // Nenhum telefone no caminho: wa.me/<número> não pode aparecer.
    expect(url).not.toMatch(/wa\.me\/\d/);
  });

  it('escapa quebras de linha e caracteres especiais', () => {
    const url = buildWhatsAppShareUrl('linha 1\nlinha 2 & fim');
    expect(url).toContain('linha%201%0Alinha%202%20%26%20fim');
  });
});

describe('buildRoundResultShareText', () => {
  it('monta placar, atuação e link do quick-start', () => {
    const text = buildRoundResultShareText({
      week: 7,
      homeName: 'Clube da Casa',
      awayName: 'Visitante FC',
      homeGoals: 3,
      awayGoals: 1,
      competitionLabel: 'Série D',
      playerName: 'Craque',
      userGoals: 2,
      userAssists: 1,
      rating: 8.74,
    });
    expect(text).toContain('Semana 7 (Série D)');
    expect(text).toContain('Clube da Casa 3 x 1 Visitante FC');
    expect(text).toContain('Craque: 2 gol(s) • 1 assistência(s) • nota 8.7');
    expect(text).toContain('https://bolanarede.davirian.live/jogar');
  });

  it('sem partida (folga) e sem atuação, não inventa placar', () => {
    const text = buildRoundResultShareText({ week: 3 });
    expect(text).toContain('folgou');
    expect(text).not.toContain(' x ');
    expect(text).toContain('/jogar');
  });

  it('modo treinador: placar sem linha de atuação individual', () => {
    const text = buildRoundResultShareText({
      week: 10,
      homeName: 'Meu Clube',
      awayName: 'Rival',
      homeGoals: 0,
      awayGoals: 0,
    });
    expect(text).toContain('Meu Clube 0 x 0 Rival');
    expect(text).not.toContain('⭐');
  });
});

describe('buildCareerShareText', () => {
  it('monta carreira com clube, números e link do quick-start', () => {
    const text = buildCareerShareText({
      name: 'Craque',
      clubName: 'Clube da Casa',
      roleLabel: 'ATA • Overall 72',
      seasonYear: 2026,
      trophies: 2,
      goals: 15,
      assists: 6,
      matches: 30,
    });
    expect(text).toContain('temporada 2026');
    expect(text).toContain('Craque pelo Clube da Casa');
    expect(text).toContain('ATA • Overall 72');
    expect(text).toContain('15 gol(s)');
    expect(text).toContain('2 título(s)');
    expect(text).toContain('https://bolanarede.davirian.live/jogar');
  });

  it('carreira recém-criada (zeros) não quebra', () => {
    const text = buildCareerShareText({ name: 'Novo Craque', goals: 0, assists: 0, matches: 0, trophies: 0 });
    expect(text).toContain('Novo Craque');
    expect(text).toContain('0 gol(s)');
  });
});

describe('shareResultText', () => {
  it('usa Web Share API quando disponível', async () => {
    const share = vi.fn(async () => undefined);
    const openWhatsApp = vi.fn();
    const outcome = await shareResultText({ title: 'Resultado', text: 'oi' }, { share, openWhatsApp });
    expect(outcome).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Resultado', text: 'oi' });
    expect(openWhatsApp).not.toHaveBeenCalled();
  });

  it('cancelar a folha nativa não abre o WhatsApp por cima', async () => {
    const abort = new Error('cancelado');
    abort.name = 'AbortError';
    const share = vi.fn(async () => { throw abort; });
    const openWhatsApp = vi.fn();
    const outcome = await shareResultText({ text: 'oi' }, { share, openWhatsApp });
    expect(outcome).toBe('cancelled');
    expect(openWhatsApp).not.toHaveBeenCalled();
  });

  it('sem Web Share, abre wa.me com o texto', async () => {
    const openWhatsApp = vi.fn();
    const outcome = await shareResultText(
      { text: 'placar 2 x 0' },
      { share: undefined, openWhatsApp },
    );
    expect(outcome).toBe('whatsapp');
    expect(openWhatsApp).toHaveBeenCalledWith(buildWhatsAppShareUrl('placar 2 x 0'));
  });

  it('falha da Web Share (não-cancelamento) cai pro wa.me', async () => {
    const share = vi.fn(async () => { throw new Error('NotAllowedError'); });
    const openWhatsApp = vi.fn();
    const outcome = await shareResultText({ text: 'oi' }, { share, openWhatsApp });
    expect(outcome).toBe('whatsapp');
    expect(openWhatsApp).toHaveBeenCalledTimes(1);
  });
});

import { buildCareerChallenge, buildCareerHook, divisionLabel } from '../shareResult';
describe('cartão de carreira', () => {
  it('gancho com divisão, idade e títulos', () => {
    expect(buildCareerHook({ division: 'D', age: 32, trophies: 2 })).toBe('Série D • 32 anos • 2 título(s)');
    expect(divisionLabel('A')).toBe('Série A');
    expect(buildCareerChallenge('D')).toBe('Alguém faz melhor na Série D?');
  });
  it('texto leva gancho, desafio e link', () => {
    const t = buildCareerShareText({ name: 'Craque', hook: 'Série D • 32 anos', challenge: 'Alguém faz melhor na Série D?' });
    expect(t).toContain('Série D • 32 anos'); expect(t).toContain('Alguém faz melhor'); expect(t).toContain('/jogar');
  });
});
