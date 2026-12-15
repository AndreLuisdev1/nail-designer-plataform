import {describe, expect, it} from 'vitest';
import {LIMIAR_PX, MAXIMO_PX, puxada} from '../app/utils/puxar';

describe('puxe para atualizar', () => {
  it('o indicador anda metade do dedo e para no máximo', () => {
    expect(puxada(-30)).toBe(0);
    expect(puxada(40)).toBe(20);
    expect(puxada(LIMIAR_PX * 2)).toBe(LIMIAR_PX);
    expect(puxada(1000)).toBe(MAXIMO_PX);
  });
});
