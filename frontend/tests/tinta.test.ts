import {describe, expect, it} from 'vitest';
import {emMs} from '../app/utils/movimento';
import {quadrosDeTinta} from '../app/utils/tinta';

/** Acaso com semente, para a falha se repetir. */
const comSemente = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const contorno = (quadro: string) =>
  [...quadro.split('Z')[0]!.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

describe('mancha de tinta da troca de tema', () => {
  // canto do topo, celular, e um botão no meio de uma tela larga
  const casos = [
    [1300, 40, 1440, 900],
    [330, 420, 390, 844],
    [1280, 700, 2560, 1440],
  ] as const;

  it.each(casos)('a partir de (%i, %i) termina cobrindo a tela de %i × %i', (x, y, l, a) => {
    for (let s = 1; s <= 50; s++) {
      const ultimo = quadrosDeTinta(x, y, l, a, comSemente(s)).at(-1)!;
      const canto = Math.hypot(Math.max(x, l - x), Math.max(y, a - y));
      for (const [px, py] of contorno(ultimo)) expect(Math.hypot(px - x, py - y)).toBeGreaterThan(canto);
    }
  });

  it('começa do nada e todos os quadros têm os mesmos comandos, senão o navegador não interpola', () => {
    const quadros = quadrosDeTinta(100, 100, 800, 600, comSemente(7));
    const comandos = quadros.map((q) => q.replace(/[^MQAZ]/g, ''));
    expect(new Set(comandos).size).toBe(1);
    for (const [px, py] of contorno(quadros[0]!)) expect([px, py]).toEqual([100, 100]);
    expect(quadros.join('')).not.toMatch(/NaN|Infinity|e-/);
  });
});

it('lê a duração do token como está no fonte e como sai minificada', () => {
  expect([' 900ms', '.9s', '1s', '1000ms'].map(emMs)).toEqual([900, 900, 1000, 1000]);
});
