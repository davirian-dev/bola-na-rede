import { describe, expect, it } from 'vitest';
import {
  ALTINHA_DAILY_REWARD,
  ALTINHA_GOOD_WINDOW,
  ALTINHA_MIN_PERIOD_MS,
  ALTINHA_PERFECT_WINDOW,
  ALTINHA_START_LIVES,
  ALTINHA_START_PERIOD_MS,
  ALTINHA_URL,
  EMPTY_DAILY_CLAIM,
  altinhaDailyChallenge,
  altinhaDateKey,
  altinhaShareText,
  altinhaWhatsAppUrl,
  applyTimeout,
  applyTouch,
  claimDailyReward,
  comboMultiplier,
  createAltinhaGame,
  dailyProgress,
  evaluateTouch,
  isDailyCompleted,
  ringPeriodMs,
  updateRecord,
} from '../altinhaTiming';

describe('altinha timing: calibração S23+/Monte Carlo 21/12/2026', () => {
  it('piso mais rápido e janelas recalibradas (topo não é infinito)', () => {
    expect(ALTINHA_MIN_PERIOD_MS).toBe(460);
    expect(ALTINHA_PERFECT_WINDOW).toBe(0.10);
    expect(ALTINHA_GOOD_WINDOW).toBe(0.19);
    // Piso alcançado aos 33 acertos (1500 - 33*32 = 444 -> piso 460).
    expect(ringPeriodMs(32)).toBe(476);
    expect(ringPeriodMs(33)).toBe(460);
    expect(evaluateTouch(0.10)).toBe('perfeito');
    expect(evaluateTouch(0.19)).toBe('bom');
    expect(evaluateTouch(0.20)).toBe('erro');
  });
});

describe('altinha timing: avaliação do toque', () => {
  it('perfeito no centro e na borda da janela perfeita', () => {
    expect(evaluateTouch(0)).toBe('perfeito');
    expect(evaluateTouch(ALTINHA_PERFECT_WINDOW)).toBe('perfeito');
    expect(evaluateTouch(-ALTINHA_PERFECT_WINDOW)).toBe('perfeito');
  });

  it('bom entre a janela perfeita e a boa; erro fora dela', () => {
    expect(evaluateTouch(ALTINHA_PERFECT_WINDOW + 0.01)).toBe('bom');
    expect(evaluateTouch(ALTINHA_GOOD_WINDOW)).toBe('bom');
    expect(evaluateTouch(-ALTINHA_GOOD_WINDOW)).toBe('bom');
    expect(evaluateTouch(ALTINHA_GOOD_WINDOW + 0.01)).toBe('erro');
    expect(evaluateTouch(0.9)).toBe('erro');
    expect(evaluateTouch(Number.NaN)).toBe('erro');
  });
});

describe('altinha timing: combo, multiplicador, vidas e fim', () => {
  it('multiplicador sobe a cada 5 de combo com teto de 5x', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(4)).toBe(1);
    expect(comboMultiplier(5)).toBe(2);
    expect(comboMultiplier(10)).toBe(3);
    expect(comboMultiplier(20)).toBe(5);
    expect(comboMultiplier(99)).toBe(5);
  });

  it('perfeito vale 100 e bom 50, vezes o multiplicador do combo', () => {
    let state = createAltinhaGame();
    let result = applyTouch(state, 0);
    expect(result.grade).toBe('perfeito');
    expect(result.pointsEarned).toBe(100);
    state = result.state;
    result = applyTouch(state, 0.15);
    expect(result.grade).toBe('bom');
    expect(result.pointsEarned).toBe(50);
    expect(result.state.score).toBe(150);
    expect(result.state.combo).toBe(2);
    expect(result.state.bestCombo).toBe(2);
    expect(result.state.lives).toBe(ALTINHA_START_LIVES);

    // No 5º acerto seguido o multiplicador já é 2x.
    state = createAltinhaGame();
    for (let i = 0; i < 4; i += 1) state = applyTouch(state, 0).state;
    result = applyTouch(state, 0);
    expect(result.state.combo).toBe(5);
    expect(result.state.multiplier).toBe(2);
    expect(result.pointsEarned).toBe(200);
  });

  it('erro e timeout zeram combo e custam vida; sem vidas o jogo acaba', () => {
    let state = createAltinhaGame();
    state = applyTouch(state, 0).state;
    state = applyTouch(state, 0).state;
    const missed = applyTouch(state, 0.8);
    expect(missed.grade).toBe('erro');
    expect(missed.pointsEarned).toBe(0);
    expect(missed.state.combo).toBe(0);
    expect(missed.state.bestCombo).toBe(2);
    expect(missed.state.lives).toBe(ALTINHA_START_LIVES - 1);
    expect(missed.state.over).toBe(false);

    state = applyTimeout(missed.state);
    expect(state.lives).toBe(ALTINHA_START_LIVES - 2);
    state = applyTimeout(state);
    expect(state.lives).toBe(0);
    expect(state.over).toBe(true);

    // Depois do fim, toque não pontua nem ressuscita (anti-farm).
    const after = applyTouch(state, 0);
    expect(after.pointsEarned).toBe(0);
    expect(after.state).toBe(state);
    expect(applyTimeout(state)).toBe(state);
  });

  it('velocidade acelera com os acertos e estaciona no piso', () => {
    expect(ringPeriodMs(0)).toBe(ALTINHA_START_PERIOD_MS);
    expect(ringPeriodMs(10)).toBeLessThan(ringPeriodMs(0));
    expect(ringPeriodMs(20)).toBeLessThan(ringPeriodMs(10));
    expect(ringPeriodMs(500)).toBe(ALTINHA_MIN_PERIOD_MS);
    expect(ringPeriodMs(-3)).toBe(ALTINHA_START_PERIOD_MS);
  });

  it('recorde só sobe e sinaliza recorde novo', () => {
    expect(updateRecord(0, 300)).toEqual({ record: 300, isNewRecord: true });
    expect(updateRecord(500, 300)).toEqual({ record: 500, isNewRecord: false });
    expect(updateRecord(500, 500)).toEqual({ record: 500, isNewRecord: false });
    expect(updateRecord(0, 0)).toEqual({ record: 0, isNewRecord: false });
  });
});

describe('altinha timing: desafio diário determinístico', () => {
  it('mesma data = mesma meta pra todo mundo; datas variam', () => {
    expect(altinhaDailyChallenge('2026-12-21')).toEqual(altinhaDailyChallenge('2026-12-21'));
    const labels = new Set(
      Array.from({ length: 30 }, (_, i) => altinhaDailyChallenge(`2026-12-${String(i + 1).padStart(2, '0')}`).label),
    );
    expect(labels.size).toBeGreaterThan(5);
    const kinds = new Set(
      Array.from({ length: 30 }, (_, i) => altinhaDailyChallenge(`2026-12-${String(i + 1).padStart(2, '0')}`).kind),
    );
    expect(kinds).toEqual(new Set(['pontos', 'combo']));
  });

  it('metas dentro de faixa jogável', () => {
    for (let d = 1; d <= 28; d += 1) {
      const challenge = altinhaDailyChallenge(`2027-01-${String(d).padStart(2, '0')}`);
      if (challenge.kind === 'pontos') {
        expect(challenge.target).toBeGreaterThanOrEqual(1200);
        expect(challenge.target).toBeLessThanOrEqual(3200);
      } else {
        expect(challenge.target).toBeGreaterThanOrEqual(10);
        expect(challenge.target).toBeLessThanOrEqual(20);
      }
      expect(challenge.label.length).toBeGreaterThan(0);
    }
  });

  it('progresso lê pontos ou combo conforme a meta do dia', () => {
    const byPoints = { dateKey: '2026-12-21', kind: 'pontos' as const, target: 2000, label: 'x' };
    expect(dailyProgress(byPoints, { score: 1000, bestCombo: 30 })).toEqual({
      current: 1000, target: 2000, completed: false, percent: 50,
    });
    expect(dailyProgress(byPoints, { score: 2500, bestCombo: 3 }).completed).toBe(true);
    expect(dailyProgress(byPoints, { score: 9999, bestCombo: 3 }).percent).toBe(100);

    const byCombo = { dateKey: '2026-12-21', kind: 'combo' as const, target: 12, label: 'x' };
    expect(dailyProgress(byCombo, { score: 9999, bestCombo: 11 }).completed).toBe(false);
    expect(dailyProgress(byCombo, { score: 0, bestCombo: 12 }).completed).toBe(true);
  });

  it('chave do dia é local e com zero à esquerda', () => {
    expect(altinhaDateKey(new Date(2026, 11, 21))).toBe('2026-12-21');
    expect(altinhaDateKey(new Date(2027, 0, 5))).toBe('2027-01-05');
  });
});

describe('altinha timing: anti-farm do dia', () => {
  it('conclusão e recompensa só 1x por dia; repetir não acumula', () => {
    const first = claimDailyReward(EMPTY_DAILY_CLAIM, '2026-12-21', true);
    expect(first.granted).toBe(true);
    expect(first.reward).toBe(ALTINHA_DAILY_REWARD);
    expect(first.state.totalCompletions).toBe(1);
    expect(isDailyCompleted(first.state, '2026-12-21')).toBe(true);

    const again = claimDailyReward(first.state, '2026-12-21', true);
    expect(again.granted).toBe(false);
    expect(again.reward).toBe(0);
    expect(again.state).toBe(first.state);
    expect(again.state.totalReward).toBe(ALTINHA_DAILY_REWARD);
  });

  it('sem completar não resgata; no dia seguinte libera de novo', () => {
    const incomplete = claimDailyReward(EMPTY_DAILY_CLAIM, '2026-12-21', false);
    expect(incomplete.granted).toBe(false);
    expect(incomplete.state).toBe(EMPTY_DAILY_CLAIM);

    const day1 = claimDailyReward(EMPTY_DAILY_CLAIM, '2026-12-21', true).state;
    const day2 = claimDailyReward(day1, '2026-12-22', true);
    expect(day2.granted).toBe(true);
    expect(day2.state.totalCompletions).toBe(2);
    expect(day2.state.totalReward).toBe(ALTINHA_DAILY_REWARD * 2);
    expect(isDailyCompleted(day2.state, '2026-12-21')).toBe(false);
  });
});

describe('altinha timing: compartilhamento', () => {
  it('texto pronto traz resultado, meta e link; wa.me codifica', () => {
    const challenge = altinhaDailyChallenge('2026-12-21');
    const text = altinhaShareText({ score: 2450, bestCombo: 14, challenge, dailyCompleted: true });
    expect(text).toContain('2.450 pontos');
    expect(text).toContain('combo de 14');
    expect(text).toContain('Meta de hoje cumprida');
    expect(text).toContain(ALTINHA_URL);

    const url = altinhaWhatsAppUrl(text);
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(text);
  });

  it('sem desafio, texto segue completo só com resultado e link', () => {
    const text = altinhaShareText({ score: 0, bestCombo: 0 });
    expect(text).toContain('0 pontos');
    expect(text).toContain(ALTINHA_URL);
  });
});
