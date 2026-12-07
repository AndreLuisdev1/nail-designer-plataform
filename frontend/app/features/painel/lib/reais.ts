// Aceita "180", "180,5", "R$ 1.234,56"; qualquer outra coisa é null (nunca vira preço 0 por engano).
const FORMATO = /^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/;

const LIMITE = 10_000_000;

export function centavosDeReais(texto: string): number | null {
  const limpo = texto.replace(/^\s*R\$/, '').replace(/\s/g, '');
  if (!FORMATO.test(limpo)) return null;
  const [inteiro = '', cent = ''] = limpo.replaceAll('.', '').split(',');
  const centavos = Number(inteiro) * 100 + Number(cent.padEnd(2, '0'));
  return centavos > LIMITE ? null : centavos; // o banco recusa acima de R$ 100.000
}

/** Máscara de moeda: os dígitos entram pela direita, como nos apps de banco ("18050" vira "R$ 180,50"). Vazio e zero ficam vazios. */
export function mascaraReais(texto: string): string {
  let digitos = texto.replace(/\D/g, '').replace(/^0+/, '');
  while (Number(digitos) > LIMITE) digitos = digitos.slice(0, -1);
  if (!digitos) return '';
  const c = Number(digitos);
  return `R$ ${Math.floor(c / 100).toLocaleString('pt-BR')},${String(c % 100).padStart(2, '0')}`;
}

export const reaisDeCentavos = (c: number): string => mascaraReais(String(c));
