import {mkdtempSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {request} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {aplicarCsp} from '../../scripts/aplicar-csp.mjs';
import {iniciar, lerCabecalhos} from './servidor.mjs';

const fonte = new URL('../../public/_headers', import.meta.url);
let cabecalhos: Record<string, string>;

// Requisição crua (sem normalizar o caminho), para provar que "/../" não escapa da pasta.
function get(porta: number, caminho: string) {
  return new Promise<{status: number; corpo: string; headers: Record<string, unknown>}>((ok, falha) => {
    const req = request({host: '127.0.0.1', port: porta, path: caminho}, (res) => {
      let corpo = '';
      res.on('data', (p) => (corpo += p));
      res.on('end', () => ok({status: res.statusCode ?? 0, corpo, headers: res.headers}));
    });
    req.on('error', falha);
    req.end();
  });
}

describe('servidor estático dos e2e', () => {
  let porta: number;
  let fechar: () => void;

  beforeAll(async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'site-'));
    const pasta = join(raiz, 'public');
    mkdirSync(join(pasta, 'sobre'), {recursive: true});
    writeFileSync(join(pasta, 'index.html'), 'inicio');
    writeFileSync(join(pasta, 'sobre', 'index.html'), 'sobre');
    writeFileSync(join(pasta, '404.html'), 'nao encontrada');
    writeFileSync(join(raiz, 'segredo.txt'), 'segredo');
    // o que o generate deixa na pasta: o _headers da fonte com o marcador já trocado
    writeFileSync(join(pasta, '_headers'), aplicarCsp(readFileSync(fonte, 'utf8'), 'https://abc.supabase.co'));
    cabecalhos = lerCabecalhos(join(pasta, '_headers'));
    ({porta, fechar} = await iniciar(pasta, 0, cabecalhos));
  });
  afterAll(() => fechar());

  it('serve a página inicial com os cabeçalhos do _headers', async () => {
    const r = await get(porta, '/');
    expect(r.status).toBe(200);
    expect(r.corpo).toBe('inicio');
    expect(r.headers['content-security-policy']).toBe(cabecalhos['Content-Security-Policy']);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
  });

  it('resolve /sobre para sobre/index.html', async () => {
    const r = await get(porta, '/sobre');
    expect(r.status).toBe(200);
    expect(r.corpo).toBe('sobre');
  });

  it('responde 404 com o 404.html para rota inexistente', async () => {
    const r = await get(porta, '/nao-existe');
    expect(r.status).toBe(404);
    expect(r.corpo).toBe('nao encontrada');
    expect(r.headers['content-security-policy']).toBeDefined();
  });

  it('não entrega arquivo fora da pasta', async () => {
    for (const caminho of ['/../segredo.txt', '/%2e%2e/segredo.txt', '/..%5csegredo.txt']) {
      const r = await get(porta, caminho);
      expect(r.corpo, caminho).not.toContain('segredo');
    }
  });

  it('lê os cabeçalhos do bloco /* do _headers', () => {
    expect(Object.keys(cabecalhos)).toEqual([
      'Content-Security-Policy',
      'Referrer-Policy',
      'X-Content-Type-Options',
      'Permissions-Policy',
      'Strict-Transport-Security',
    ]);
    expect(cabecalhos['Content-Security-Policy']).toContain("connect-src 'self' https://abc.supabase.co;");
    expect(cabecalhos['Content-Security-Policy']).not.toContain('__SUPABASE_ORIGEM__');
    expect(readFileSync(fonte, 'utf8')).toContain("frame-ancestors 'none'");
  });
});
