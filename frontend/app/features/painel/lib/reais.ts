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

export const reaisDeCentavos = (c: number): string => `${Math.floor(c / 100)},${String(c % 100).padStart(2, '0')}`;
