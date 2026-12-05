import {describe, expect, it} from 'vitest';
import {centavosDeReais, reaisDeCentavos} from './reais';

describe('centavosDeReais', () => {
  it.each([
    ['180', 18000],
    ['180,5', 18050],
    ['180,50', 18050],
    ['R$ 1.234,56', 123456],
    ['  R$  180 ', 18000],
    ['0', 0],
    ['0,00', 0],
    ['1.234', 123400],
    ['100000', 10000000],
  ])('%j vira %i', (texto, centavos) => expect(centavosDeReais(texto)).toBe(centavos));

  it.each(['', '   ', '-5', 'abc', '180,555', '1,2,3', 'R$', ',50', '1R$80', '100000,01', '100001'])('%j é recusado', (texto) =>
    expect(centavosDeReais(texto)).toBeNull(),
  );
});

describe('reaisDeCentavos', () => {
  it('formata com duas casas e vírgula', () => {
    expect(reaisDeCentavos(18000)).toBe('180,00');
    expect(reaisDeCentavos(18050)).toBe('180,50');
    expect(reaisDeCentavos(5)).toBe('0,05');
  });
});
