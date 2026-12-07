import {describe, expect, it} from 'vitest';
import {centavosDeReais, mascaraReais, reaisDeCentavos} from './reais';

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

describe('mascaraReais', () => {
  it.each([
    ['5', 'R$ 0,05'],
    ['18050', 'R$ 180,50'],
    ['R$ 1,50x', 'R$ 1,50'],
    ['150,5', 'R$ 15,05'],
    ['123456', 'R$ 1.234,56'],
    ['0001', 'R$ 0,01'],
    ['99999999999', 'R$ 99.999,99'],
    ['', ''],
    ['abc', ''],
    ['0', ''],
  ])('%j vira %j', (texto, esperado) => expect(mascaraReais(texto)).toBe(esperado));

  it('o resultado sempre volta como o mesmo valor em centavos', () => {
    for (const c of [1, 99, 100, 18050, 123456, 10_000_000]) expect(centavosDeReais(mascaraReais(String(c)))).toBe(c);
  });
});

describe('reaisDeCentavos', () => {
  it('mostra o valor já com a máscara', () => {
    expect(reaisDeCentavos(18000)).toBe('R$ 180,00');
    expect(reaisDeCentavos(18050)).toBe('R$ 180,50');
    expect(reaisDeCentavos(5)).toBe('R$ 0,05');
  });
});
