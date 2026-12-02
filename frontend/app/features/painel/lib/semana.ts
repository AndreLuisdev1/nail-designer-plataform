// Dias 'AAAA-MM-DD' de São Paulo; aritmética em UTC ao meio-dia, sem depender do fuso do aparelho.

const sp = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'});

export const hojeSP = (agora: Date = new Date()): string => sp.format(agora);

export function somarDias(data: string, n: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Domingo a sábado da semana que contém `data`. */
export function semanaDe(data: string): {inicio: string; fim: string; dias: string[]} {
  const inicio = somarDias(data, -new Date(`${data}T12:00:00Z`).getUTCDay());
  return {inicio, fim: somarDias(inicio, 6), dias: Array.from({length: 7}, (_, i) => somarDias(inicio, i))};
}
