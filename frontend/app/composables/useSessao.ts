import type {Dados} from '@/features/agendamento/lib/validacao';
import {normalizarEmail} from '@/features/agendamento/lib/validacao';

// Módulo único: toda tela vê a mesma sessão, só em memória (LGPD).
const usuario = ref<{email: string} | null>(null);
let assinado = false;

// Assina só na primeira ação, que roda no navegador: useSupabase() não pode ser chamado no prerender.
function cliente() {
  const supabase = useSupabase();
  if (!assinado) {
    assinado = true;
    supabase.auth.onAuthStateChange((_evento, sessao) => {
      usuario.value = sessao?.user.email ? {email: sessao.user.email} : null;
    });
  }
  return supabase;
}

export function useSessao() {
  async function cadastrar(d: Dados & {senha: string}, promocoes: boolean): Promise<void> {
    const {data, error} = await cliente().auth.signUp({
      email: normalizarEmail(d.email),
      password: d.senha,
      options: {
        data: {nome: d.nome.trim(), celular: d.celular, aceite_termos: true, aceite_promocoes: promocoes},
      },
    });
    if (error) throw error;
    // Sem sessão = confirmação de e-mail ligada no projeto, que este fluxo não trata.
    if (!data.session)
      throw Object.assign(new Error('Cadastro indisponível no momento.'), {code: 'CADASTRO_INDISPONIVEL'});
    usuario.value = {email: data.session.user.email ?? ''}; // não depender de o listener rodar antes do retorno
  }

  async function entrar(email: string, senha: string): Promise<void> {
    const supabase = cliente();
    const {data, error} = await supabase.auth.signInWithPassword({
      email: normalizarEmail(email),
      password: senha,
    });
    if (error) throw error;
    const aceite = await supabase.rpc('aceitar_termos_vigentes');
    if (aceite.error) {
      await supabase.auth.signOut().catch(() => undefined); // nunca erro na tela com sessão viva
      throw aceite.error;
    }
    usuario.value = {email: data.user.email ?? ''};
  }

  async function sair(): Promise<void> {
    const {error} = await cliente().auth.signOut();
    if (error) throw error;
  }

  return {usuario, cadastrar, entrar, sair};
}
