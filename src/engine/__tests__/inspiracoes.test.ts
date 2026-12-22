import { describe, expect, it } from 'vitest';
import { gestureSpinFromPath } from '../momentPhysics';
import { shortLevel } from '../freestyle';
import { relationshipHeadline } from '../newsGenerator';
describe('inspirações', () => {
  it('gesto curvo gera efeito, reto não', () => {
    expect(gestureSpinFromPath([{x:0,y:0},{x:50,y:100},{x:100,y:0}])).not.toBe(0);
    expect(gestureSpinFromPath([{x:0,y:0},{x:50,y:0},{x:100,y:0}])).toBe(0);
  });
  it('nível curto 30s com meta', () => { expect(shortLevel('x',2).seconds).toBe(30); expect(shortLevel('x',2).targetScore).toBe(1300); });
  it('manchete de relação só fora do neutro', () => {
    expect(relationshipHeadline('Davi',90,50)).toContain('queridinho');
    expect(relationshipHeadline('Davi',50,50)).toBeNull();
  });
});
