import {createClient, type SupabaseClient} from '@supabase/supabase-js';

let cliente: SupabaseClient | null = null;

/** Cliente único do Supabase; só no navegador (chamar em onMounted). Sessão só em memória (LGPD). */
export function useSupabase(): SupabaseClient {
  if (cliente) return cliente;
  const {supabaseUrl, supabaseAnonKey} = useRuntimeConfig().public;
  if (!supabaseUrl) throw new Error('NUXT_PUBLIC_SUPABASE_URL vazia: copie .env.example para .env (npm run db:env no local).');
  cliente = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {persistSession: false, detectSessionInUrl: false, autoRefreshToken: true},
  });
  return cliente;
}
