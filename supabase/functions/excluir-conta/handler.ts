// Só APIs web padrão e dependências injetadas: roda no Deno da Supabase e no vitest (node).
export type Dependencias = {
  autenticar(token: string): Promise<{id: string} | null>;
  apagarUsuario(userId: string): Promise<void>;
};

// `*` basta: a autenticação é um token no cabeçalho, não um cookie que o navegador mande sozinho.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
};

const responder = (status: number, corpo?: unknown) =>
  new Response(corpo === undefined ? null : JSON.stringify(corpo), {
    status,
    headers: corpo === undefined ? CORS : {...CORS, 'Content-Type': 'application/json'},
  });

export function criarHandler({autenticar, apagarUsuario}: Dependencias) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return responder(204);
    if (req.method !== 'POST') return responder(405, {ok: false});

    const token = /^Bearer (\S+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
    // O id vem só do token verificado: corpo e URL não entram.
    const usuario = token ? await autenticar(token).catch(() => null) : null;
    if (!usuario) return responder(401, {ok: false});

    // Só apagar o usuário: o gatilho do banco anonimiza a ficha e cancela os futuros na mesma transação do Auth, e,
    // se falhar, nada mudou e a mesma pessoa pode tentar de novo (anonimizar antes a baniria e travaria a nova tentativa).
    try {
      await apagarUsuario(usuario.id);
    } catch {
      console.error('excluir-conta: falha ao apagar usuario'); // marcador fixo: sem token, e-mail nem id
      return responder(500, {ok: false}); // sem detalhe: o erro do Auth pode trazer dado pessoal
    }
    return responder(200, {ok: true});
  };
}
