import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import {criarHandler} from './handler.ts';

// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injetadas pela plataforma; a chave nunca sai desta função.
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: {persistSession: false, autoRefreshToken: false},
});

Deno.serve(
  criarHandler({
    async autenticar(token) {
      const {data, error} = await admin.auth.getUser(token);
      return error || !data.user ? null : {id: data.user.id};
    },
    async anonimizar(userId) {
      const {error} = await admin.rpc('anonimizar_conta', {
        p_user_id: userId,
      });
      if (error) throw error;
    },
    async apagarUsuario(userId) {
      const {error} = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    },
  }),
);
