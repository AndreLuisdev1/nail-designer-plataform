import {describe, expect, it, vi} from 'vitest';
import {criarHandler} from '../../supabase/functions/excluir-conta/handler';

const URL_FUNCAO = 'http://localhost/functions/v1/excluir-conta';

function montar(sobre: Partial<Parameters<typeof criarHandler>[0]> = {}) {
  const chamadas: string[] = [];
  const deps = {
    autenticar: vi.fn(async (token: string) => (token === 'valido' ? {id: 'u-1'} : null)),
    anonimizar: vi.fn(async (id: string) => void chamadas.push(`anonimizar:${id}`)),
    apagarUsuario: vi.fn(async (id: string) => void chamadas.push(`apagar:${id}`)),
    ...sobre,
  };
  return {deps, chamadas, tratar: criarHandler(deps)};
}

const pedir = (metodo: string, autorizacao?: string, corpo?: string) =>
  new Request(URL_FUNCAO, {
    method: metodo,
    headers: autorizacao ? {Authorization: autorizacao} : {},
    body: metodo === 'POST' ? corpo : undefined,
  });

const semChamadas = (deps: ReturnType<typeof montar>['deps']) => {
  expect(deps.autenticar).not.toHaveBeenCalled();
  expect(deps.anonimizar).not.toHaveBeenCalled();
  expect(deps.apagarUsuario).not.toHaveBeenCalled();
};

describe('excluir-conta', () => {
  it('OPTIONS responde 204 com CORS e não chama nada', async () => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir('OPTIONS'));
    expect(r.status).toBe(204);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(r.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
    expect(r.headers.get('Access-Control-Allow-Headers')).toBe(
      'authorization, content-type, apikey, x-client-info',
    );
    semChamadas(deps);
  });

  it.each(['GET', 'PUT', 'DELETE'])('%s responde 405 com CORS e não chama nada', async (metodo) => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir(metodo, 'Bearer valido'));
    expect(r.status).toBe(405);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    semChamadas(deps);
  });

  it.each([
    ['sem cabeçalho', undefined],
    ['sem Bearer', 'Basic abc'],
    ['Bearer vazio', 'Bearer '],
  ])('%s responde 401 e não chama nada', async (_nome, autorizacao) => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir('POST', autorizacao));
    expect(r.status).toBe(401);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    semChamadas(deps);
  });

  it('token inválido responde 401 e só a autenticação roda', async () => {
    const {deps, tratar} = montar();
    const r = await tratar(pedir('POST', 'Bearer falso'));
    expect(r.status).toBe(401);
    expect(deps.autenticar).toHaveBeenCalledWith('falso');
    expect(deps.anonimizar).not.toHaveBeenCalled();
    expect(deps.apagarUsuario).not.toHaveBeenCalled();
  });

  it('falha ao autenticar (a verificação cai) responde 401, não 500, e não apaga nada', async () => {
    const {deps, tratar} = montar({autenticar: vi.fn(async () => Promise.reject(new Error('rede')))});
    const r = await tratar(pedir('POST', 'Bearer valido'));
    expect(r.status).toBe(401);
    expect(deps.anonimizar).not.toHaveBeenCalled();
    expect(deps.apagarUsuario).not.toHaveBeenCalled();
  });

  it('sucesso: 200 {ok:true}, com o id do token, anonimizando antes de apagar', async () => {
    const {chamadas, tratar} = montar();
    const r = await tratar(pedir('POST', 'Bearer valido'));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ok: true});
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(chamadas).toEqual(['anonimizar:u-1', 'apagar:u-1']);
  });

  it('ignora um id de usuário mandado no corpo ou na URL: vale só o do token', async () => {
    const {chamadas, tratar} = montar();
    const req = new Request(`${URL_FUNCAO}?user_id=u-9`, {
      method: 'POST',
      headers: {Authorization: 'Bearer valido', 'Content-Type': 'application/json'},
      body: JSON.stringify({user_id: 'u-2', p_user_id: 'u-3'}),
    });
    expect((await tratar(req)).status).toBe(200);
    expect(chamadas).toEqual(['anonimizar:u-1', 'apagar:u-1']);
  });

  it('falha em anonimizar: 500, sem apagar o usuário e sem vazar o erro', async () => {
    const {deps, tratar} = montar({
      anonimizar: vi.fn(async () => Promise.reject(new Error('permission denied for table clientes'))),
    });
    const r = await tratar(pedir('POST', 'Bearer valido'));
    expect(r.status).toBe(500);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(deps.apagarUsuario).not.toHaveBeenCalled();
    expect(await r.text()).not.toMatch(/permission|clientes|u-1/);
  });

  it('falha em apagarUsuario: 500 sem vazar o erro', async () => {
    const {deps, tratar} = montar({
      apagarUsuario: vi.fn(async () => Promise.reject(new Error('GoTrue 500 user u-1'))),
    });
    const r = await tratar(pedir('POST', 'Bearer valido'));
    expect(r.status).toBe(500);
    expect(deps.anonimizar).toHaveBeenCalledWith('u-1');
    expect(await r.text()).not.toMatch(/GoTrue|u-1/);
  });
});
