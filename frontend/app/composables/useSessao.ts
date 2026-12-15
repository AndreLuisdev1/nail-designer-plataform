import type {Dados} from '@/features/agendamento/lib/validacao';
import {normalizarEmail} from '@/features/agendamento/lib/validacao';

// Módulo único: toda tela vê a mesma sessão, só em memória (LGPD).
const usuario = ref<{email: string} | null>(null);
let assinado = false;
let autenticando = false;

// Assina só na primeira ação, que roda no navegador: useSupabase() não pode ser chamado no prerender.
function cliente() {
  const supabase = useSupabase();
  if (!assinado) {
    assinado = true;
    supabase.auth.onAuthStateChange((_evento, sessao) => {
      if (sessao && autenticando) return;
      usuario.value = sessao?.user.email ? {email: sessao.user.email} : null;
    });
  }
  return supabase;
}

export function useSessao() {
  // A sessão só é publicada no fim, com aceites e ficha gravados: antes disso a área da cliente montaria cedo, e um
  // "sair" no meio (sessão vencida na lista) seria desfeito pela atribuição final.
  async function autenticar(acao: () => Promise<string>): Promise<void> {
    autenticando = true;
    try {
      usuario.value = {email: await acao()};
    } finally {
      autenticando = false;
    }
  }

  async function cadastrar(d: Dados & {senha: string}, promocoes: boolean, captchaToken?: string): Promise<void> {
    const supabase = cliente();
    await autenticar(async () => {
      // Só os aceites vão nos metadados: eles ficam em auth.users e dentro de todo token (LGPD, RNF-03).
      const {data, error} = await supabase.auth.signUp({
        email: normalizarEmail(d.email),
        password: d.senha,
        options: {data: {aceite_termos: true, aceite_promocoes: promocoes}, captchaToken},
      });
      if (error) throw error;
      // Sem sessão = confirmação de e-mail ligada no projeto, que este fluxo não trata.
      if (!data.session)
        throw Object.assign(new Error('Cadastro indisponível no momento.'), {code: 'CADASTRO_INDISPONIVEL'});
      const ficha = await supabase.rpc('atualizar_meus_dados', {p_nome: d.nome.trim(), p_celular: d.celular});
      if (ficha.error) {
        await sair();
        throw Object.assign(new Error('CADASTRO_SEM_DADOS'), {code: 'CADASTRO_SEM_DADOS'});
      }
      return data.session.user.email ?? '';
    });
  }

  async function entrar(email: string, senha: string, captchaToken?: string): Promise<void> {
    const supabase = cliente();
    await autenticar(async () => {
      const {data, error} = await supabase.auth.signInWithPassword({
        email: normalizarEmail(email),
        password: senha,
        options: {captchaToken},
      });
      if (error) throw error;
      const aceite = await supabase.rpc('aceitar_termos_vigentes');
      if (aceite.error) {
        await sair(); // nunca erro na tela com sessão viva
        throw aceite.error;
      }
      return data.user.email ?? '';
    });
  }

  // Escopo local apaga a sessão da memória antes do pedido ao servidor: sair não depende da rede,
  // e o erro devolvido (só a revogação no servidor falhou) não tem o que a cliente fazer.
  async function sair(): Promise<void> {
    await cliente().auth.signOut({scope: 'local'});
  }

  return {usuario, cadastrar, entrar, sair};
}
