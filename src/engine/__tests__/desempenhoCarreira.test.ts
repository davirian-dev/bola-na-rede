import { describe, expect, it } from 'vitest';
import {
  MODE_CAREER_FOCUS,
  arenaCareerTraining,
  freestyleCareerReward,
  modeCareerFocus,
} from '../desempenhoCarreira';
import { TRAINING_SKILL_TO_ATTRIBUTE, TRAINING_WEEKLY_GAIN_LIMIT } from '../economyRules';

const base = { rewardScore: 6000, rewardChain: 6 };

describe('desempenho→carreira: atributo específico por modo', () => {
  it('cada modo treina o fundamento dele, com skill válida na store', () => {
    expect(modeCareerFocus('altinha').trainingSkill).toBe('controle');
    expect(modeCareerFocus('equilibrio').attributeLabel).toBe('Posicionamento');
    expect(modeCareerFocus('circuito').attributeLabel).toBe('Velocidade');
    expect(modeCareerFocus('rua').attributeLabel).toBe('Passe');
    expect(modeCareerFocus('x2').attributeLabel).toBe('Passe');
    expect(modeCareerFocus('modo-inexistente').trainingSkill).toBe('dribbling');
    // Nenhum modo aponta pra skill que a store rejeitaria.
    for (const focus of Object.values(MODE_CAREER_FOCUS)) {
      expect(TRAINING_SKILL_TO_ATTRIBUTE[focus.trainingSkill]).toBeTruthy();
    }
    expect(TRAINING_SKILL_TO_ATTRIBUTE.controle).toBe('dribbling');
    expect(TRAINING_SKILL_TO_ATTRIBUTE.equilibrio).toBe('positioning');
  });

  it('fraco não ganha nada; bom qualifica; excelente dá moral extra', () => {
    const fraco = freestyleCareerReward({ ...base, mode: 'altinha', score: 900, bestChain: 2 });
    expect(fraco.tier).toBe('fraco');
    expect(fraco.eligible).toBe(false);
    expect(fraco.moraleExtra).toBe(0);
    expect(fraco.reputation).toBe(0);

    const bom = freestyleCareerReward({ ...base, mode: 'altinha', score: 6200, bestChain: 4 });
    expect(bom.tier).toBe('bom');
    expect(bom.eligible).toBe(true);
    expect(bom.trainingSkill).toBe('controle');
    expect(bom.reputation).toBe(1);
    expect(bom.moraleExtra).toBe(0);

    const excelente = freestyleCareerReward({ ...base, mode: 'equilibrio', score: 10000, bestChain: 4 });
    expect(excelente.tier).toBe('excelente');
    expect(excelente.moraleExtra).toBe(3);
    expect(excelente.attributeLabel).toBe('Posicionamento');

    // Combo longo também é desempenho, mesmo com score modesto.
    expect(freestyleCareerReward({ ...base, mode: 'embaixadinha', score: 1500, bestChain: 12 }).tier)
      .toBe('excelente');
  });

  it('vencer duelo qualifica mesmo com score modesto; vencer bem é excelente', () => {
    const won = freestyleCareerReward({ ...base, mode: 'x1', score: 2000, bestChain: 3, won: true });
    expect(won.eligible).toBe(true);
    expect(won.tier).toBe('bom');
    const wonBig = freestyleCareerReward({ ...base, mode: 'rua', score: 6500, bestChain: 3, won: true });
    expect(wonBig.tier).toBe('excelente');
    expect(wonBig.attributeLabel).toBe('Passe');
    const lost = freestyleCareerReward({ ...base, mode: 'x1', score: 2000, bestChain: 3, won: false });
    expect(lost.eligible).toBe(false);
  });
});

describe('desempenho→carreira: Arena com teto anti-farm', () => {
  it('vitória paga no Modo Jogador treina; fora do teto/treinador não', () => {
    const paid = arenaCareerTraining({ result: 'win', mode: 'player', rewardsThisWeek: 0, winStreak: 1 });
    expect(paid.trains).toBe(true);
    expect(paid.attributeLabel).toBe('Drible');
    expect(paid.moraleExtra).toBe(0);

    const streak = arenaCareerTraining({ result: 'win', mode: 'player', rewardsThisWeek: 2, winStreak: 3 });
    expect(streak.trains).toBe(true);
    expect(streak.moraleExtra).toBe(2);

    // Teto semanal da Arena: 4ª vitória não treina nem dá moral extra.
    const capped = arenaCareerTraining({ result: 'win', mode: 'player', rewardsThisWeek: 3, winStreak: 9 });
    expect(capped.trains).toBe(false);
    expect(capped.moraleExtra).toBe(0);

    expect(arenaCareerTraining({ result: 'win', mode: 'manager', rewardsThisWeek: 0, winStreak: 5 }).trains).toBe(false);
    expect(arenaCareerTraining({ result: 'loss', mode: 'player', rewardsThisWeek: 0, winStreak: 0 }).trains).toBe(false);
    expect(arenaCareerTraining({ result: 'draw', mode: 'player', rewardsThisWeek: 0, winStreak: 0 }).trains).toBe(false);
  });

  it('pool semanal de treino continua sendo o teto único de atributo', () => {
    // O ganho de atributo de qualquer modo sai deste pool (store); o
    // desempenho excelente não cria ganho fora dele.
    expect(TRAINING_WEEKLY_GAIN_LIMIT).toBe(3);
  });
});
