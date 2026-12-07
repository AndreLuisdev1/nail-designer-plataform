import {describe, expect, it} from 'vitest';
import {proximaOrdem, urlDaFoto} from './portfolio';

describe('urlDaFoto', () => {
  it('aponta para o bucket público, com ou sem barra no fim da URL', () => {
    const esperado = 'https://x.supabase.co/storage/v1/object/public/portfolio/a.webp';
    expect(urlDaFoto('https://x.supabase.co', 'a.webp')).toBe(esperado);
    expect(urlDaFoto('https://x.supabase.co/', 'a.webp')).toBe(esperado);
  });
});

describe('proximaOrdem', () => {
  it('vai para o fim da fila', () => {
    expect(proximaOrdem([])).toBe(1);
    expect(proximaOrdem([{ordem: 3}, {ordem: 7}, {ordem: 1}])).toBe(8);
  });
});
