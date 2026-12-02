import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {buscarComLimite} from './useSupabase';

let cliente: SupabaseClient | null = null;

/** Cliente do painel; só no navegador. Único lugar do site que guarda sessão no aparelho (a Rachel, até 7 dias). */
export function useSupabasePainel(): SupabaseClient {
  if (cliente) return cliente;
  const {supabaseUrl, supabaseAnonKey} = useRuntimeConfig().public;
  if (!supabaseUrl) throw new Error('NUXT_PUBLIC_SUPABASE_URL vazia: copie .env.example para .env (npm run db:env no local).');
  cliente = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      storageKey: 'painel-sessao',
      storage: localStorage,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    global: {fetch: buscarComLimite},
  });
  return cliente;
}
