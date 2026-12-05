import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import {criarHandler, gerarSenha} from './handler.ts';

// As três variáveis são injetadas pela plataforma; a chave de servidor nunca sai desta função.
const URL_PROJETO = Deno.env.get('SUPABASE_URL')!;
const semSessao = {persistSession: false, autoRefreshToken: false};
const admin = createClient(URL_PROJETO, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: semSessao});

Deno.serve(
  criarHandler({
    // Com o token de quem chamou, não com a chave de servidor: o banco confere a assinatura, private.admins e o aal2.
    async autenticarAdmin(token) {
      const quemChama = createClient(URL_PROJETO, Deno.env.get('SUPABASE_ANON_KEY')!, {
        auth: semSessao,
        global: {headers: {Authorization: `Bearer ${token}`}},
      });
      const {data, error} = await quemChama.rpc('sou_admin');
      return !error && data === true;
    },
    async contaDaFicha(clienteId) {
      // O banco devolve null para ficha sem conta, anonimizada ou de administradora.
      const {data, error} = await admin.rpc('conta_da_ficha_para_redefinir', {p_cliente: clienteId});
      if (error) throw error;
      return data ?? null;
    },
    async trocarSenha(userId, senha) {
      const {error} = await admin.auth.admin.updateUserById(userId, {password: senha});
      if (error) throw error;
    },
    // A API admin não encerra sessões por usuário (admin.signOut exige o token dele). Não precisa: o Auth já as
    // encerra quando o admin troca a senha (conferido no e2e). O token de acesso já emitido vale até expirar (1 h).
    async encerrarSessoes() {},
    gerarSenha,
  }),
);
