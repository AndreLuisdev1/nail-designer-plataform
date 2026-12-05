// Faixas de atendimento: 'AAAA-MM-DD' e 'HH:MM' de São Paulo, que ordenam como texto.
import {hojeSP, semanaDe, somarDias} from './semana';

export type Faixa = {data: string; horaInicio: string; horaFim: string};

/** Cada faixa vai para o mesmo dia da semana de destino; o que cairia antes de hoje fica de fora. */
export function copiarSemana(origem: Faixa[], semanaDestino: string, hoje: string): Faixa[] {
  const destino = semanaDe(semanaDestino).dias;
  return origem
    .map((f) => ({...f, data: destino[semanaDe(f.data).dias.indexOf(f.data)]!}))
    .filter((f) => f.data >= hoje);
}

/** Inícios das próximas `n` semanas (a atual não conta) sem nenhuma faixa. */
export function semanasVazias(faixas: Faixa[], hoje: string, n = 4): string[] {
  const comFaixa = new Set(faixas.map((f) => semanaDe(f.data).inicio));
  const atual = semanaDe(hoje).inicio;
  return Array.from({length: n}, (_, i) => somarDias(atual, 7 * (i + 1))).filter((s) => !comFaixa.has(s));
}

/** O site mostra `diasAbertos` dias corridos, contando hoje. */
export const foraDoHorizonte = (data: string, hoje: string, diasAbertos: number): boolean =>
  data > somarDias(hoje, diasAbertos - 1);

const horaSP = new Intl.DateTimeFormat('pt-BR', {timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});

/** O trecho que uma reserva ocupa, no mesmo formato de uma faixa. */
export const trechoDe = (r: {inicio: string; fim: string}): Faixa => ({
  data: hojeSP(new Date(r.inicio)),
  horaInicio: horaSP.format(new Date(r.inicio)),
  horaFim: horaSP.format(new Date(r.fim)),
});

export const cruza = (a: Faixa, b: Faixa): boolean => a.data === b.data && a.horaInicio < b.horaFim && b.horaInicio < a.horaFim;

export const coberta = (t: Faixa, faixas: Faixa[]): boolean =>
  faixas.some((f) => f.data === t.data && f.horaInicio <= t.horaInicio && t.horaFim <= f.horaFim);
