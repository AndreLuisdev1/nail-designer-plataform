import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {criarHandler, gerarSenha} from '../../supabase/functions/redefinir-senha/handler';

const URL_FUNCAO = 'http://localhost/functions/v1/redefinir-senha';
const FICHA = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const SENHA = 'Provisoria123456';

function montar(sobre: Partial<Parameters<typeof criarHandler>[0]> = {}) {
  const deps = {
    autenticarAdmin: vi.fn(async (token: string) => token === 'admin'),
    contaDaFicha: vi.fn(async (_id: string): Promise<string | null> => 'u-1'),
    trocarSenha: vi.fn(async (_id: string, _senha: string) => undefined),
    encerrarSessoes: vi.fn(async (_id: string) => undefined),
    gerarSenha: vi.fn(() => SENHA),
    ...sobre,
  };
  return {deps, tratar: criarHandler(deps)};
}

const pedir = (metodo = 'POST', autorizacao: string | undefined = 'Bearer admin', corpo = JSON.stringify({cliente_id: FICHA})) =>
  new Request(URL_FUNCAO, {
    method: metodo,
    headers: autorizacao ? {Authorization: autorizacao} : {},
    body: metodo === 'POST' ? corpo : undefined,
  });

const semEfeito = (deps: ReturnType<typeof montar>['deps']) => {
  expect(deps.contaDaFicha).not.toHaveBeenCalled();
  expect(deps.trocarSenha).not.toHaveBeenCalled();
  expect(deps.encerrarSessoes).not.toHaveBeenCalled();
  expect(deps.gerarSenha).not.toHaveBeenCalled();
};

describe('redefinir-senha', () => {
  const saidas: unknown[][] = [];
  beforeEach(() => {
    saidas.length = 0;
    for (const nivel of ['log', 'info', 'warn', 'error', 'debug'] as const)
      vi.spyOn(console, nivel).mockImplementation((...a: unknown[]) => void saidas.push(a));
  });
  afterEach(() => vi.restoreAllMocks());

  it('OPTIONS responde 204 com CORS e não chama nada', async () => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir('OPTIONS'));
    expect(r.status).toBe(204);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(r.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
    expect(r.headers.get('Access-Control-Allow-Headers')).toBe('authorization, content-type, apikey, x-client-info');
    expect(deps.autenticarAdmin).not.toHaveBeenCalled();
    semEfeito(deps);
  });

  it.each(['GET', 'PUT', 'DELETE'])('%s responde 405 e não chama nada', async (metodo) => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir(metodo));
    expect(r.status).toBe(405);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(deps.autenticarAdmin).not.toHaveBeenCalled();
    semEfeito(deps);
  });

  it.each([
    ['sem cabeçalho', ''],
    ['sem Bearer', 'Basic abc'],
    ['Bearer vazio', 'Bearer '],
  ])('%s responde 401 e não chama nada', async (_nome, autorizacao) => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir('POST', autorizacao));
    expect(r.status).toBe(401);
    expect(deps.autenticarAdmin).not.toHaveBeenCalled();
    semEfeito(deps);
  });

  it.each([
    ['quem não é admin aal2', vi.fn(async () => false)],
    ['verificação que cai', vi.fn(async () => Promise.reject(new Error('rede')))],
  ])('%s recebe 401 e nada mais é chamado', async (_nome, autenticarAdmin) => {
    const {deps, tratar} = montar({autenticarAdmin});
    const r = await tratar(pedir('POST', 'Bearer cliente'));
    expect(r.status).toBe(401);
    expect(autenticarAdmin).toHaveBeenCalledWith('cliente');
    semEfeito(deps);
  });

  it.each([
    ['vazio', ''],
    ['não JSON', 'abc'],
    ['null', 'null'],
    ['sem cliente_id', '{}'],
    ['não uuid', '{"cliente_id":"1 or 1=1"}'],
    ['lista', JSON.stringify({cliente_id: [FICHA]})],
  ])('corpo %s responde 400 sem tocar em conta', async (_nome, corpo) => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir('POST', 'Bearer admin', corpo));
    expect(r.status).toBe(400);
    semEfeito(deps);
  });

  it('ficha sem conta responde 404 {ok:false} sem trocar nada', async () => {
    const {deps, tratar} = montar({contaDaFicha: vi.fn(async () => null)});
    const r = await tratar(pedir());
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ok: false});
    expect(deps.trocarSenha).not.toHaveBeenCalled();
    expect(deps.encerrarSessoes).not.toHaveBeenCalled();
  });

  it('sucesso: 200 com a senha, sem cache, trocando só a conta da ficha e registrando só o id da ficha', async () => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir('POST', 'Bearer admin', JSON.stringify({cliente_id: FICHA, user_id: 'u-9', senha: 'x'})));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ok: true, senha: SENHA});
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(deps.contaDaFicha).toHaveBeenCalledExactlyOnceWith(FICHA);
    expect(deps.trocarSenha).toHaveBeenCalledExactlyOnceWith('u-1', SENHA);
    expect(deps.encerrarSessoes).toHaveBeenCalledExactlyOnceWith('u-1');
    expect(saidas).toEqual([['redefinir-senha: senha redefinida', FICHA]]);
  });

  it.each(['contaDaFicha', 'trocarSenha'] as const)('falha em %s: 500 sem senha, só o marcador fixo no log', async (dep) => {
    const {deps, tratar} = montar({[dep]: vi.fn(async () => Promise.reject(new Error(`u-1 a@b.com ${SENHA}`)))});
    const r = await tratar(pedir());
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({ok: false});
    expect(deps.encerrarSessoes).not.toHaveBeenCalled();
    expect(saidas).toEqual([['redefinir-senha: falha ao trocar a senha']]);
  });

  it('falha em encerrarSessoes não muda o 200 e registra só o marcador fixo', async () => {
    const {tratar} = montar({encerrarSessoes: vi.fn(async () => Promise.reject(new Error('u-1 a@b.com')))});
    const r = await tratar(pedir());
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ok: true, senha: SENHA});
    expect(saidas).toEqual([['redefinir-senha: senha redefinida', FICHA], ['redefinir-senha: falha ao encerrar sessoes']]);
  });

  it('gerarSenha: 16 caracteres de [A-Za-z0-9], sem repetir', () => {
    const senhas = Array.from({length: 200}, gerarSenha);
    for (const s of senhas) expect(s).toMatch(/^[A-Za-z0-9]{16}$/);
    expect(new Set(senhas).size).toBe(200);
  });

  it('gerarSenha descarta os bytes que enviesariam o sorteio (248 a 255)', () => {
    let chamada = 0;
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((a) => {
      (a as Uint8Array).fill(chamada++ === 0 ? 255 : 61);
      return a;
    });
    expect(gerarSenha()).toBe('9'.repeat(16));
    expect(chamada).toBe(2);
  });
});
