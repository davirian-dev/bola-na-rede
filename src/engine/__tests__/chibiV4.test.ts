import { describe, expect, it } from 'vitest';
import { CHIBI_ACTIONS, CHIBI_BACK_ACTIONS, chibiActionForMoment, chibiBackAction, chibiFacingForFreestyle, chibiFacingForMoment, chibiFrame, chibiFramePath, chibiPackForQuality, chibiPreviewFrame } from '../chibiV4';
import { readFileSync } from 'node:fs';

describe('chibi v4 — pacote por qualidade', () => {
  it('Básico não baixa nada; Equilibrado 256; Alto/Ultra 384', () => {
    expect(chibiPackForQuality('basico')).toBeNull();
    expect(chibiPackForQuality('equilibrado')).toBe('256');
    expect(chibiPackForQuality('alto')).toBe('384');
    expect(chibiPackForQuality('ultra')).toBe('384');
  });
  it('caminho do frame com índice circular', () => {
    expect(chibiFramePath('256', 'corrida', 3)).toBe('/chibi/256/corrida_3.webp');
    expect(chibiFramePath('384', 'truque', 8)).toBe('/chibi/384/truque_0.webp');
    expect(chibiFramePath('384', 'chute', -1)).toBe('/chibi/384/chute_7.webp');
  });
  it('estado escolhe ação; índice sempre 0–7', () => {
    expect(chibiFrame(0, { celebrating: true }).action).toBe('comemoracao');
    expect(chibiFrame(0, { balancing: true }).action).toBe('equilibrio');
    expect(chibiFrame(0, { tricking: true }).action).toBe('truque');
    expect(chibiFrame(0, { shooting: true }).action).toBe('chute');
    expect(chibiFrame(0, {}).action).toBe('corrida');
    for (const action of CHIBI_ACTIONS) expect(action.length).toBeGreaterThan(0);
    for (let t = 0; t < 100000; t += 137) {
      const f = chibiFrame(t, {}, 1.7);
      expect(f.index).toBeGreaterThanOrEqual(0);
      expect(f.index).toBeLessThan(8);
    }
  });
  it('prévia respira e pisca', () => {
    const seen = new Set<string>();
    for (let t = 0; t < 160 * 24; t += 160) seen.add(chibiPreviewFrame(t).action);
    expect(seen.has('respiracao')).toBe(true);
    expect(seen.has('piscar')).toBe(true);
  });
});

import { chibiPose } from '../chibiV4';
describe('chibiPose — silhueta distinta por ação', () => {
  it('truque gira (scaleX cai), comemoração pula mais que corrida, chute arqueia', () => {
    const minScaleX = Math.min(...[0,1,2,3,4,5,6,7].map(i => chibiPose('truque', i).scaleX));
    expect(minScaleX).toBeLessThan(0.75);
    const jump = (a: 'corrida'|'comemoracao') => Math.min(...[0,1,2,3,4,5,6,7].map(i => chibiPose(a, i).dy));
    expect(jump('comemoracao')).toBeLessThan(jump('corrida') - 15);
    expect(chibiPose('chute', 0).rot).toBeLessThan(0);
    expect(chibiPose('chute', 7).rot).toBeGreaterThan(0);
    const corridaDy = new Set([0,1,2,3,4,5,6,7].map(i => Math.round(chibiPose('corrida', i).dy)));
    expect(corridaDy.size).toBeGreaterThanOrEqual(3);
  });
});

describe('chibi em todos os modos', () => {
  it('cada minijogo de momento tem ação própria', () => {
    expect(chibiActionForMoment('penalty_minigame')).toBe('chute');
    expect(chibiActionForMoment('dribble_minigame')).toBe('akka');
    expect(chibiActionForMoment('pass_minigame')).toBe('passe');
    expect(chibiActionForMoment('goalkeeper_shot')).toBe('goleiro');
    expect(chibiActionForMoment('defense_tackle')).toBe('carrinho');
    expect(chibiActionForMoment('rpg_decision')).toBe('respiracao');
  });
});

describe('orientação — costas pra câmera encarando o gol', () => {
  it('modos que avançam pro gol usam costas; vitrine/altinha usa rosto', () => {
    for (const m of ['circuito', 'batalha', 'x1', 'x2', 'rua', 'torneio', 'panna']) expect(chibiFacingForFreestyle(m)).toBe('goal');
    for (const m of ['embaixadinha', 'altinha', 'equilibrio']) expect(chibiFacingForFreestyle(m)).toBe('camera');
  });
  it('cobrador encara o gol; goleiro/defesa encara a câmera', () => {
    expect(chibiFacingForMoment('penalty_minigame')).toBe('goal');
    expect(chibiFacingForMoment('free_kick_minigame')).toBe('goal');
    expect(chibiFacingForMoment('goalkeeper_shot')).toBe('camera');
    expect(chibiFacingForMoment('defense_tackle')).toBe('camera');
  });
  it('pacote de costas tem corrida/truque/chute/respiração; resto cai em respiração', () => {
    expect([...CHIBI_BACK_ACTIONS]).toEqual(['corrida', 'truque', 'chute', 'respiracao']);
    expect(chibiBackAction('chute')).toBe('chute');
    expect(chibiBackAction('comemoracao')).toBe('respiracao');
    expect(chibiBackAction('equilibrio')).toBe('respiracao');
  });
  it('primeiro lance desenha o cobrador de costas (não volta o frontal)', () => {
    const moment = readFileSync('src/components/game/MomentPlayMinigame.tsx', 'utf8');
    expect(moment).toContain("useChibiPack('goal')");
    expect(moment).toContain("facing: 'goal'");
    expect(moment).not.toContain("{ balancing: true }");
    const arena = readFileSync('src/components/online/OnlinePvPArena.tsx', 'utf8');
    expect(arena).toContain('facing="goal"');
  });
});

import { CHIBI_EXTRA_ACTIONS, chibiFallbackAction, isChibiExtraAction } from '../chibiV4';
import { CHIBI_MOVES } from '../chibiAge';
describe('sprites extras Colab + movimentos 3D', () => {
  it('8 ações extras com fallback base (Básico/Equilibrado não baixam)', () => {
    expect(CHIBI_EXTRA_ACTIONS).toHaveLength(8);
    for (const a of CHIBI_EXTRA_ACTIONS) {
      expect(isChibiExtraAction(a)).toBe(true);
      expect(isChibiExtraAction(chibiFallbackAction(a))).toBe(false);
    }
    expect(chibiFrame(0, { juggling: true }).action).toBe('embaixadinha');
    expect(chibiActionForMoment('header_minigame')).toBe('cabecada');
  });
  it('18 movimentos 3D autorais + parado', () => {
    expect(CHIBI_MOVES).toHaveLength(27);
    expect(CHIBI_MOVES.map((m) => m.id)).toContain('elastico');
    expect(CHIBI_MOVES.map((m) => m.id)).toContain('goleiro');
    for (const id of ['around', 'clipper', 'rainbow', 'danca', 'bicicleta', 'voleio', 'akka', 'tristeza', 'lateral', 'penalti', 'dominio', 'queda', 'cartao', 'pegada', 'lancamento', 'chuteforte'])
      expect(CHIBI_MOVES.map((m) => m.id)).toContain(id);
  });
});
