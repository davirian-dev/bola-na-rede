import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { coachImpact } from '@/engine/coachImpact';

// Regressão 02/01/2027: ATTACK_STYLE usava lookbehind (?<!contra-), que só
// existe no Safari/iOS 16.4+. Em versões anteriores o chunk inteiro falha
// ao ser interpretado (SyntaxError) e a página quebra.
const OLD = /press[aã]o|posse|ofensiv|(?<!contra-)ataque|protagonismo|associativo|vertical/i;
const DEF = /defes|solidez|compact|contra-ataque|organiza|pragmat|equil[ií]brio/i;

function oldClass(style: string): 'attack' | 'defense' | 'none' {
  if (OLD.test(style) && !DEF.test(style)) return 'attack';
  if (DEF.test(style) && !OLD.test(style)) return 'defense';
  return 'none';
}
function newClass(style: string): 'attack' | 'defense' | 'none' {
  const r = coachImpact(90, style);
  if (r.attack > r.defense) return 'attack';
  if (r.defense > r.attack) return 'defense';
  return 'none';
}

describe('coachImpact — estilo de ataque sem lookbehind (Safari < 16.4)', () => {
  const styles = [
    'Ataque posicional', 'ataque', 'Contra-ataque rápido', 'contra-ataque', 'CONTRA-ATAQUE',
    'Contra-ataque e ataque vertical', 'Pressão alta', 'pressao', 'Posse de bola', 'Ofensivo',
    'Protagonismo', 'Jogo associativo', 'Vertical', 'Defensivo', 'Solidez defensiva',
    'Bloco compacto', 'Organização', 'Pragmático', 'Equilíbrio', 'Equilibrio', '', 'Retranca',
    'contra ataque', 'Contra-ataque com pressão', 'Posse e solidez',
  ];

  it('mesmo comportamento da regex antiga com lookbehind', () => {
    for (const s of styles) expect(newClass(s), s).toBe(oldClass(s));
  });

  it('casos-chave', () => {
    expect(newClass('Ataque posicional')).toBe('attack');
    expect(newClass('Contra-ataque rápido')).toBe('defense');
    expect(newClass('Pressão alta')).toBe('attack');
  });

  it('código-fonte não contém lookbehind', () => {
    const src = readFileSync(path.resolve(__dirname, '../coachImpact.ts'), 'utf8');
    expect(src).not.toMatch(/\(\?<[=!]/);
  });
});
