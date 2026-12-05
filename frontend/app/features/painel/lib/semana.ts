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

/** Data real no calendário ('2026-02-30' e '2026-99-99' não valem): é o que `new Date` aceita sem virar Invalid Date. */
export const diaValido = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;

// shortcut: São Paulo fixo em -03:00 (sem horário de verão desde 2019), rever se o horário de verão voltar.
/** Meia-noite de São Paulo no início do dia, para filtrar instantes no banco. */
export const limiteSP = (data: string): string => `${data}T00:00:00-03:00`;
