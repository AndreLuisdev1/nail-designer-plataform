import {describe, expect, it} from 'vitest';
import {slugDe} from './servicos';

describe('slugDe', () => {
  it.each([
    ['Alongamento em Gel!', 'alongamento-em-gel'],
    ['  Esmaltação   Tradicional ', 'esmaltacao-tradicional'],
    ['Pé & Mão (spa)', 'pe-mao-spa'],
    ['!!!', ''],
  ])('%s -> %s', (nome, slug) => expect(slugDe(nome)).toBe(slug));

  it('corta em 40 sem deixar hífen na ponta', () => {
    const s = slugDe('a'.repeat(39) + ' bbbb');
    expect(s).toBe('a'.repeat(39));
    expect(s.length).toBeLessThanOrEqual(40);
  });
});
