/** Linha única da tabela public.contato. */
export type Contato = {
  whatsapp: string; // DDD + número, só dígitos
  instagram: string; // usuário, sem @
  email: string | null;
  endereco_linha1: string;
  endereco_linha2: string;
  observacao: string | null;
};

/** Os valores já publicados: aparecem até a leitura do banco chegar e se ela falhar. Espelham a linha inicial da migração. */
export const CONTATO_PADRAO: Contato = {
  whatsapp: '12996579458',
  instagram: 'rachelferreira.nails',
  email: null,
  endereco_linha1: 'Rua José Bonifácio, 422',
  endereco_linha2: 'Jardim Rafael, Caçapava – SP',
  observacao: 'Atendimento só com hora marcada.',
};

export const COLUNAS_CONTATO = 'whatsapp,instagram,email,endereco_linha1,endereco_linha2,observacao';

/** "12996579458" -> "(12) 99657-9458"; fixo de 10 dígitos -> "(12) 3345-6789". Outro tamanho volta como veio. */
export function formatarWhatsApp(digitos: string): string {
  const m = /^(\d{2})(\d{4,5})(\d{4})$/.exec(digitos);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digitos;
}

/** O que as telas mostram: telefone formatado, links prontos e @ no Instagram. */
export function paraExibicao(c: Contato) {
  return {
    telefone: formatarWhatsApp(c.whatsapp),
    linkWhatsApp: `https://wa.me/55${c.whatsapp}`,
    instagramUsuario: `@${c.instagram}`,
    instagramUrl: `https://instagram.com/${c.instagram}`,
    email: c.email,
    linha1: c.endereco_linha1,
    linha2: c.endereco_linha2,
    observacao: c.observacao,
  };
}

export type CamposContato = {
  whatsapp: string;
  instagram: string;
  email: string;
  endereco_linha1: string;
  endereco_linha2: string;
  observacao: string;
};

/** Mesmas regras do banco (checks de public.contato). Vazio = tudo certo. */
export function validarContato(f: CamposContato): Partial<Record<keyof CamposContato, string>> {
  const e: Partial<Record<keyof CamposContato, string>> = {};
  const digitos = f.whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (!/^[1-9][0-9]{9,10}$/.test(digitos)) e.whatsapp = 'Digite o WhatsApp com DDD, por exemplo 12 99657-9458.';
  if (!/^[A-Za-z0-9._]{1,30}$/.test(semArroba(f.instagram))) e.instagram = 'Digite só o nome de usuário, sem espaços, por exemplo rachelferreira.nails.';
  const email = f.email.trim();
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) e.email = 'Digite um e-mail válido ou deixe em branco.';
  if (!f.endereco_linha1.trim() || f.endereco_linha1.trim().length > 120) e.endereco_linha1 = 'Digite a rua e o número (até 120 letras).';
  if (!f.endereco_linha2.trim() || f.endereco_linha2.trim().length > 120) e.endereco_linha2 = 'Digite o bairro e a cidade (até 120 letras).';
  if (f.observacao.trim().length > 160) e.observacao = 'A observação cabe em até 160 letras.';
  return e;
}

const semArroba = (s: string) => s.trim().replace(/^@/, '');

/** Do formulário para a linha do banco: normaliza o que a validação aceitou. */
export function paraLinha(f: CamposContato): Contato {
  return {
    whatsapp: f.whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''),
    instagram: semArroba(f.instagram),
    email: f.email.trim() || null,
    endereco_linha1: f.endereco_linha1.trim(),
    endereco_linha2: f.endereco_linha2.trim(),
    observacao: f.observacao.trim() || null,
  };
}

export const paraCampos = (c: Contato): CamposContato => ({
  whatsapp: formatarWhatsApp(c.whatsapp),
  instagram: c.instagram,
  email: c.email ?? '',
  endereco_linha1: c.endereco_linha1,
  endereco_linha2: c.endereco_linha2,
  observacao: c.observacao ?? '',
});
