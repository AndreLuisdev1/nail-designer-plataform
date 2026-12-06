import {createClient, type SupabaseClient} from '@supabase/supabase-js';

let cliente: SupabaseClient | null = null;

const LIMITE_MS = 10_000;

// Conexão pendurada não pode deixar o esqueleto para sempre.
export async function buscarComLimite(entrada: RequestInfo | URL, opcoes?: RequestInit): Promise<Response> {
  if (!AbortSignal.timeout) return fetch(entrada, opcoes); // navegador antigo: sem limite, mas funciona
  const limite = AbortSignal.timeout(LIMITE_MS);
  // Sem AbortSignal.any (Safari < 17.4) vale só o limite de tempo.
  const signal = opcoes?.signal && 'any' in AbortSignal ? AbortSignal.any([opcoes.signal, limite]) : limite;
  try {
    return await fetch(entrada, {...opcoes, signal});
  } catch (e) {
    // O postgrest-js repete leituras que falham, menos as que terminam em AbortError: sem isto seriam 47 s.
    if (limite.aborted) throw new DOMException('Tempo esgotado', 'AbortError');
    throw e;
  }
}

/** Cliente único do Supabase; só no navegador (chamar em onMounted). Sessão só em memória (LGPD). */
export function useSupabase(): SupabaseClient {
  if (cliente) return cliente;
  const {supabaseUrl, supabaseAnonKey} = useRuntimeConfig().public;
  if (!supabaseUrl) throw new Error('NUXT_PUBLIC_SUPABASE_URL vazia: copie .env.example para .env (npm run db:env no local).');
  cliente = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {persistSession: false, detectSessionInUrl: false, autoRefreshToken: true},
    global: {fetch: buscarComLimite},
  });
  return cliente;
}
