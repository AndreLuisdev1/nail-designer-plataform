import {describe, expect, it} from 'vitest';
import {aplicarCsp} from '../scripts/aplicar-csp.mjs';

const h = "  Content-Security-Policy: default-src 'self'; connect-src 'self' __SUPABASE_ORIGEM__; object-src 'none'\n";
const connect = (t: string) => /connect-src ([^;\n]*)/.exec(t)?.[1];

describe('aplicarCsp', () => {
  it('troca o marcador pela origem do Supabase em connect-src', () => {
    expect(connect(aplicarCsp(h, 'https://abc.supabase.co'))).toBe("'self' https://abc.supabase.co");
  });

  it('com URL vazia o marcador some e connect-src fica só self', () => {
    const t = aplicarCsp(h, '');
    expect(t).not.toContain('__SUPABASE_ORIGEM__');
    expect(connect(t)).toBe("'self'");
  });

  it('aceita o ambiente local', () => {
    expect(connect(aplicarCsp(h, 'http://127.0.0.1:54321'))).toBe("'self' http://127.0.0.1:54321");
  });

  it('recusa http fora do local e esquemas perigosos', () => {
    expect(() => aplicarCsp(h, 'http://exemplo.com')).toThrow();
    expect(() => aplicarCsp(h, 'javascript:alert(1)')).toThrow();
  });

  it('recusa host com caractere que injeta diretiva, coringa ou substituição', () => {
    for (const url of ['https://a.com;object-src', 'https://a$&.com', 'https://*.supabase.co', 'https://a,b.com']) {
      expect(() => aplicarCsp(h, url), url).toThrow();
    }
  });

  it('só a origem entra', () => {
    expect(connect(aplicarCsp(h, 'https://abc.supabase.co/rest/v1?x=1'))).toBe("'self' https://abc.supabase.co");
  });
});
