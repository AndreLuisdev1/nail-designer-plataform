// Só APIs web padrão e dependências injetadas: roda no Deno da Supabase e no vitest (node).
export type Dependencias = {
  autenticarAdmin(token: string): Promise<boolean>;
  contaDaFicha(clienteId: string): Promise<string | null>;
  trocarSenha(userId: string, senha: string): Promise<void>;
  encerrarSessoes(userId: string): Promise<void>;
  gerarSenha(): string;
};

// `*` basta: a autenticação é um token no cabeçalho, não um cookie que o navegador mande sozinho.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function gerarSenha(): string {
  let senha = '';
  while (senha.length < 16) {
    // 248 = 4 × 62: bytes acima disso favoreceriam o começo do alfabeto
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && senha.length < 16) senha += ALFABETO[b % 62];
    }
  }
  return senha;
}

const responder = (status: number, corpo?: unknown) =>
  new Response(corpo === undefined ? null : JSON.stringify(corpo), {
    status,
    // no-store: a resposta de sucesso leva a senha provisória
    headers: corpo === undefined ? CORS : {...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store'},
  });

export function criarHandler(deps: Dependencias) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return responder(204);
    if (req.method !== 'POST') return responder(405, {ok: false});

    const token = /^Bearer (\S+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
    const admin = token ? await deps.autenticarAdmin(token).catch(() => false) : false;
    if (admin !== true) return responder(401, {ok: false});

    const corpo = await req.json().catch(() => null);
    const clienteId: unknown = corpo?.cliente_id;
    if (typeof clienteId !== 'string' || !UUID.test(clienteId)) return responder(400, {ok: false});

    let userId: string;
    let senha: string;
    try {
      const conta = await deps.contaDaFicha(clienteId);
      if (!conta) return responder(404, {ok: false});
      userId = conta;
      senha = deps.gerarSenha();
      await deps.trocarSenha(userId, senha);
      console.log('redefinir-senha: senha redefinida', clienteId); // rastro: só o id da ficha
    } catch {
      console.error('redefinir-senha: falha ao trocar a senha'); // marcador fixo: o erro pode trazer dado pessoal
      return responder(500, {ok: false});
    }

    // A senha já mudou: falhar aqui não pode esconder a nova de quem precisa entregá-la.
    await deps.encerrarSessoes(userId).catch(() => console.error('redefinir-senha: falha ao encerrar sessoes'));
    return responder(200, {ok: true, senha});
  };
}
