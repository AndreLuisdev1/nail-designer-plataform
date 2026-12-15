import {ENTROU_EM, sessaoVencida} from '@/features/painel/lib/sessao';

type Estado = 'carregando' | 'entrar' | 'codigo' | 'ativar' | 'negado' | 'pronto';

// Módulo único: o layout e as telas veem o mesmo estado.
const estado = ref<Estado>('carregando');
let assinado = false;
let fatorPendente: string | null = null;

function cliente() {
  const supabase = useSupabasePainel();
  if (!assinado) {
    assinado = true;
    // Sessão perdida (revogada, refresh falhou, outra aba saiu): volta para a entrada.
    supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') {
        localStorage.removeItem(ENTROU_EM);
        if (estado.value !== 'negado') estado.value = 'entrar';
      }
      // Aba esquecida aberta: o refresh automático não pode manter a sessão além dos 7 dias. Sem chamar o Auth aqui dentro.
      if (evento === 'TOKEN_REFRESHED' && sessaoVencida(lerEntrouEm(), Date.now())) setTimeout(() => void sair());
    });
  }
  return supabase;
}

const lerEntrouEm = () => {
  const bruto = localStorage.getItem(ENTROU_EM);
  return bruto === null ? null : Number(bruto);
};

async function sair(): Promise<void> {
  localStorage.removeItem(ENTROU_EM);
  // Escopo local apaga a sessão guardada antes do pedido ao servidor: sair não depende da rede.
  await cliente().auth.signOut({scope: 'local'});
  estado.value = 'entrar';
}

export function usePainel() {
  // Decide a tela pelo que a sessão já provou: sem aal2 nada de dado; aal2 só conta com linha em private.admins.
  async function avaliar(): Promise<void> {
    const supabase = cliente();
    const {data: sessao} = await supabase.auth.getSession();
    if (!sessao.session) {
      estado.value = 'entrar';
      return;
    }
    const {data, error} = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    if (data.currentLevel !== 'aal2') {
      estado.value = data.nextLevel === 'aal2' ? 'codigo' : 'ativar';
      return;
    }
    const admin = await supabase.rpc('sou_admin');
    if (admin.error) throw admin.error;
    if (admin.data !== true) {
      await sair();
      estado.value = 'negado';
      return;
    }
    estado.value = 'pronto';
  }

  // Só aqui (e não em avaliar, que roda a cada abertura) a sessão vai para o aparelho e os 7 dias começam.
  async function concluir(): Promise<void> {
    await avaliar();
    if (estado.value === 'pronto') guardarNoAparelho();
  }

  // Ao abrir: sessão guardada com mais de 7 dias sai; senão confere aal2 e administradora de novo.
  async function iniciar(): Promise<void> {
    estado.value = 'carregando';
    try {
      const {data} = await cliente().auth.getSession();
      if (data.session && sessaoVencida(lerEntrouEm(), Date.now())) return await sair();
      await avaliar();
    } catch {
      // Sem rede ou erro do servidor: não abre nada; entrar de novo mostra o erro traduzido.
      estado.value = 'entrar';
    }
  }

  async function entrar(email: string, senha: string, captchaToken?: string): Promise<void> {
    const supabase = cliente();
    esquecerDoAparelho();
    const {error} = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
      options: {captchaToken},
    });
    if (error) throw error;
    // Antes de qualquer pergunta de fator: quem não é administradora não é levada a ativar um código.
    const cadastrada = await supabase.rpc('e_admin_cadastrada');
    if (cadastrada.error || cadastrada.data !== true) {
      await sair();
      if (cadastrada.error) throw cadastrada.error;
      estado.value = 'negado';
      return;
    }
    await avaliar();
  }

  async function verificarCodigo(codigo: string): Promise<void> {
    const supabase = cliente();
    const {data, error} = await supabase.auth.mfa.listFactors();
    if (error) throw error;
    const fator = data.totp[0]; // só os verificados
    if (!fator) throw Object.assign(new Error('mfa_factor_not_found'), {code: 'mfa_factor_not_found'});
    const r = await supabase.auth.mfa.challengeAndVerify({factorId: fator.id, code: codigo.replace(/\s/g, '')});
    if (r.error) throw r.error;
    await concluir();
  }

  async function iniciarAtivacao(): Promise<{qrSvg: string; segredo: string}> {
    const supabase = cliente();
    const {data: lista, error: e1} = await supabase.auth.mfa.listFactors();
    if (e1) throw e1;
    // Ativação abandonada deixa fator pendente; sem remover, o próximo enroll bate no nome repetido.
    for (const f of lista.all.filter((f) => f.status === 'unverified')) await supabase.auth.mfa.unenroll({factorId: f.id});
    const {data, error} = await supabase.auth.mfa.enroll({factorType: 'totp', issuer: 'Agenda da Rachel'});
    if (error) throw error;
    fatorPendente = data.id;
    // O supabase-js só põe o prefixo na marcação do SVG; sem codificar, um "#" de cor corta o data URL.
    const svg = data.totp.qr_code.replace('data:image/svg+xml;utf-8,', '');
    return {qrSvg: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, segredo: data.totp.secret};
  }

  async function confirmarAtivacao(codigo: string): Promise<void> {
    if (!fatorPendente) throw Object.assign(new Error('mfa_factor_not_found'), {code: 'mfa_factor_not_found'});
    const r = await cliente().auth.mfa.challengeAndVerify({factorId: fatorPendente, code: codigo.replace(/\s/g, '')});
    if (r.error) throw r.error;
    fatorPendente = null;
    await concluir();
  }

  return {estado, iniciar, entrar, verificarCodigo, iniciarAtivacao, confirmarAtivacao, sair};
}
