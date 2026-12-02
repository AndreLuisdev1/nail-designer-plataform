import {createHmac} from 'node:crypto';

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32(segredo: string): Buffer {
  let bits = '';
  for (const c of segredo.replace(/[\s=]/g, '').toUpperCase()) bits += ALFABETO.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}

/** Código TOTP (RFC 6238): SHA-1, janela de 30 s, 6 dígitos, segredo em base32. */
export function codigoTotp(segredo: string, agora = Date.now()): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(agora / 30_000)));
  const h = createHmac('sha1', base32(segredo)).update(contador).digest();
  const o = h[h.length - 1]! & 0x0f;
  const n = (h.readUInt32BE(o) & 0x7fffffff) % 1_000_000;
  return String(n).padStart(6, '0');
}
