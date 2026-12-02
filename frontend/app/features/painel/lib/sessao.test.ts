import {describe, expect, it} from 'vitest';
import {sessaoVencida} from './sessao';

const DIA = 24 * 60 * 60 * 1000;
const agora = Date.UTC(2026, 11, 10, 12);

describe('sessaoVencida', () => {
  it('sem registro de entrada: vencida', () => expect(sessaoVencida(null, agora)).toBe(true));
  it('registro ilegível: vencida', () => expect(sessaoVencida(Number.NaN, agora)).toBe(true));
  it('data no futuro: vencida', () => expect(sessaoVencida(agora + 1, agora)).toBe(true));
  it('recém-entrada: vale', () => expect(sessaoVencida(agora, agora)).toBe(false));
  it('exatamente 7 dias: ainda vale', () => expect(sessaoVencida(agora - 7 * DIA, agora)).toBe(false));
  it('7 dias e 1 ms: vencida', () => expect(sessaoVencida(agora - 7 * DIA - 1, agora)).toBe(true));
});
