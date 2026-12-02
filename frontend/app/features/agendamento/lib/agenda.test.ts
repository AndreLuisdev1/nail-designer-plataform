import {describe, expect, it} from 'vitest';
import {formatarData, formatarDuracao, formatarPreco} from './agenda';

describe('formatação', () => {
  it('preço sem centavos e com centavos', () => {
    expect(formatarPreco(18000)).toBe('R$ 180');
    expect(formatarPreco(16250)).toBe('R$ 162,50');
    expect(formatarPreco(123456)).toBe('R$ 1.234,56');
  });
  it('duração', () => {
    expect(formatarDuracao(150)).toBe('2 h 30');
    expect(formatarDuracao(60)).toBe('1 h');
    expect(formatarDuracao(45)).toBe('45 min');
  });
  it('data curta', () => {
    expect(formatarData('2026-12-01')).toBe('ter, 01/12');
  });
});
