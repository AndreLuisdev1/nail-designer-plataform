export type ClienteResumo = {cliente_id: string; nome: string | null; celular: string | null; email: string | null};

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Busca no navegador, sobre a lista já carregada: por nome (sem acento) ou por celular (sem a máscara). */
export function buscarClientes<T extends ClienteResumo>(lista: T[], busca: string): T[] {
  const nome = semAcento(busca.trim());
  // Com letras é nome. Número colado do WhatsApp traz o 55, que o banco não guarda.
  let digitos = /\p{L}/u.test(busca) ? '' : busca.replace(/\D/g, '');
  if (digitos.length >= 12) digitos = digitos.replace(/^55/, '');
  if (!nome) return [];
  return lista.filter(
    (c) => semAcento(c.nome ?? '').includes(nome) || (digitos !== '' && (c.celular ?? '').includes(digitos)),
  );
}

export const horaValida = (h: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
