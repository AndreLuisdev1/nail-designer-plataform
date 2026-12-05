import {describe, expect, it} from 'vitest';
import {codigoTotp} from './totp';

const ascii = (s: string) => Buffer.from(s);

describe('codigoTotp', () => {
  // RFC 6238, apêndice B (SHA-1): segredo "12345678901234567890", 8 dígitos; aqui são 6, os últimos.
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
  ])('T=%i dá %s', (segundos, esperado) => {
    expect(codigoTotp(base32(ascii('12345678901234567890')), segundos * 1000)).toBe(esperado);
  });
  it('aceita o segredo em minúsculas e com espaços', () => {
    const s = base32(ascii('12345678901234567890'));
    expect(codigoTotp(s.toLowerCase().replace(/(.{4})/g, '$1 '), 59_000)).toBe('287082');
  });
});

function base32(b: Buffer) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const x of b) bits += x.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? []).map((c) => A[parseInt(c.padEnd(5, '0'), 2)]).join('');
}
