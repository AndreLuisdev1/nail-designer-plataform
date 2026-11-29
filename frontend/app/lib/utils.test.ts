import {describe, expect, it} from 'vitest';
import {cn} from './utils';

describe('cn', () => {
  it('mantém os tamanhos de texto dos tokens junto da cor do texto', () => {
    expect(cn('text-label text-secondary-foreground').split(' ')).toEqual([
      'text-label',
      'text-secondary-foreground',
    ]);
    expect(cn('text-supporting text-muted-foreground').split(' ')).toContain('text-supporting');
  });

  it('o último tamanho de texto vence, como nos tamanhos do Tailwind', () => {
    expect(cn('text-supporting font-medium', 'text-lg')).toBe('font-medium text-lg');
  });
});
