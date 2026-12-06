import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {ENTROU_EM} from '@/features/painel/lib/sessao';
import {buscarComLimite} from './useSupabase';

let cliente: SupabaseClient | null = null;

const CHAVE_SESSAO = 'painel-sessao';

// Até o código do aplicativo ser aceito a sessão fica só na memória: senha sem o segundo fator não vai para o aparelho.
const memoria = new Map<string, string>();
const noAparelho = () => localStorage.getItem(ENTROU_EM) !== null;
const armazenamento = {
  getItem: (k: string) => (noAparelho() ? localStorage.getItem(k) : (memoria.get(k) ?? null)),
  setItem: (k: string, v: string) => (noAparelho() ? localStorage.setItem(k, v) : void memoria.set(k, v)),
  removeItem: (k: string) => {
    memoria.delete(k);
    localStorage.removeItem(k);
  },
};

/** Chamada só ao concluir a entrada (aal2 e administradora): começa os 7 dias e leva a sessão para o aparelho. */
export function guardarNoAparelho(): void {
  // Com o aparelho já valendo, a memória é sobra (outra aba concluiu a entrada) e não passa por cima do guardado.
  const naMemoria = !noAparelho();
  localStorage.setItem(ENTROU_EM, String(Date.now()));
  if (naMemoria) for (const [k, v] of memoria) localStorage.setItem(k, v);
  memoria.clear();
}

/** Antes de uma entrada nova: sem sobra no aparelho, a sessão nova nasce na memória, até o segundo fator. */
export function esquecerDoAparelho(): void {
  localStorage.removeItem(ENTROU_EM);
  armazenamento.removeItem(CHAVE_SESSAO);
}

/** Cliente do painel; só no navegador. Único lugar do site que guarda sessão no aparelho (a Rachel, até 7 dias). */
export function useSupabasePainel(): SupabaseClient {
  if (cliente) return cliente;
  const {supabaseUrl, supabaseAnonKey} = useRuntimeConfig().public;
  if (!supabaseUrl) throw new Error('NUXT_PUBLIC_SUPABASE_URL vazia: copie .env.example para .env (npm run db:env no local).');
  cliente = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      storageKey: CHAVE_SESSAO,
      storage: armazenamento,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    global: {fetch: buscarComLimite},
  });
  return cliente;
}
