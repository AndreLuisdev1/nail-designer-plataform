export type Dados = {nome: string; email: string; celular: string; aceite: boolean};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Mesma regra do banco: só dígitos, sem o 55 quando são 12 ou 13, e DDD que não começa com zero. */
function celularValido(celular: string): boolean {
  const digitos = celular.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  return /^[1-9][0-9]{9,10}$/.test(digitos);
}

/** Mensagens dizem o que fazer (DESIGN.md, tom de voz). Vazio = tudo certo. */
export function validarNomeCelular(d: {
  nome: string;
  celular: string;
}): Partial<Record<'nome' | 'celular', string>> {
  const e: Partial<Record<'nome' | 'celular', string>> = {};
  if ([...d.nome.trim()].length < 2) e.nome = 'Digite seu nome.';
  if (!celularValido(d.celular)) e.celular = 'Digite o celular com DDD, por exemplo 11 91234-5678.';
  return e;
}

export function validarDados(d: Dados): Partial<Record<keyof Dados, string>> {
  const e: Partial<Record<keyof Dados, string>> = validarNomeCelular(d);
  if (!EMAIL.test(d.email.trim())) e.email = 'Digite um e-mail válido, por exemplo ana@exemplo.com.';
  if (!d.aceite)
    e.aceite =
      'Para agendar, é preciso aceitar os termos de uso e confirmar que leu a política de privacidade.';
  return e;
}

export const normalizarEmail = (s: string): string => s.trim().toLowerCase();

export function validarSenha(s: string): string | undefined {
  return s.length < 8 || s.length > 72 ? 'A senha precisa ter de 8 a 72 caracteres.' : undefined;
}

export function validarEntrada(d: {
  email: string;
  senha: string;
}): Partial<Record<'email' | 'senha', string>> {
  const e: Partial<Record<'email' | 'senha', string>> = {};
  if (!EMAIL.test(d.email.trim())) e.email = 'Digite um e-mail válido, por exemplo ana@exemplo.com.';
  if (!d.senha) e.senha = 'Digite sua senha.';
  return e;
}

const LIMITE_NOME_NA_TELA = 20;

/** Primeiro nome para cumprimentar: pula emoji e símbolos, e corta nome muito longo com reticências. */
export function primeiroNome(nome: string): string {
  const palavra =
    nome
      .trim()
      .split(/\s+/)
      .map((p) => p.replace(/^[^\p{L}]+/u, ''))
      .find(Boolean) ?? '';
  const letras = [...palavra];
  return letras.length > LIMITE_NOME_NA_TELA ? `${letras.slice(0, LIMITE_NOME_NA_TELA).join('')}…` : palavra;
}
