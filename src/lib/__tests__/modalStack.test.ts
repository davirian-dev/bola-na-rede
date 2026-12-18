import { describe, expect, it, vi } from 'vitest';
import { createModalStack } from '../modalStack';

describe('fila de modais (Escape/voltar fecham só o topo)', () => {
  it('fecha apenas o último aberto e mantém o resto da fila', () => {
    const stack = createModalStack();
    const closeA = vi.fn();
    const closeB = vi.fn();
    const closeC = vi.fn();
    stack.register(closeA);
    stack.register(closeB);
    const unregisterC = stack.register(closeC);

    expect(stack.size()).toBe(3);
    expect(stack.closeTop()).toBe(true);
    expect(closeC).toHaveBeenCalledTimes(1);
    expect(closeA).not.toHaveBeenCalled();
    expect(closeB).not.toHaveBeenCalled();

    // O componente fechado desregistra; o próximo da fila vira o topo.
    unregisterC();
    expect(stack.closeTop()).toBe(true);
    expect(closeB).toHaveBeenCalledTimes(1);
    expect(closeA).not.toHaveBeenCalled();
  });

  it('sem modal aberto, closeTop não faz nada', () => {
    const stack = createModalStack();
    expect(stack.closeTop()).toBe(false);
    expect(stack.size()).toBe(0);
  });

  it('desregistro é idempotente e fora de ordem não quebra a fila', () => {
    const sizes: number[] = [];
    const stack = createModalStack((s) => sizes.push(s));
    const closeA = vi.fn();
    const closeB = vi.fn();
    const unregisterA = stack.register(closeA);
    stack.register(closeB);

    unregisterA();
    unregisterA();
    expect(stack.size()).toBe(1);
    expect(stack.closeTop()).toBe(true);
    expect(closeB).toHaveBeenCalledTimes(1);
    expect(closeA).not.toHaveBeenCalled();
    expect(sizes).toEqual([1, 2, 1]);
  });

  it('modal que abre outro ao fechar entra no topo da fila', () => {
    const stack = createModalStack();
    const closeNext = vi.fn();
    const unregisterFirst = stack.register(() => {
      unregisterFirst();
      stack.register(closeNext);
    });

    expect(stack.closeTop()).toBe(true);
    expect(stack.size()).toBe(1);
    expect(stack.closeTop()).toBe(true);
    expect(closeNext).toHaveBeenCalledTimes(1);
  });
});
