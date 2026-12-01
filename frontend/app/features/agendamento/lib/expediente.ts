/** Uma linha da tabela `expediente`: `dia_semana` 0 = domingo, horas `HH:MM:SS`. */
export type LinhaExpediente = {dia_semana: number; hora_inicio: string; hora_fim: string};

/** Dia da semana -> faixas `HH:MM` em ordem. Dia sem linha não aparece (a página mostra "Fechado"). */
export function faixasPorDia(linhas: LinhaExpediente[]): Record<number, {inicio: string; fim: string}[]> {
  const dias: Record<number, {inicio: string; fim: string}[]> = {};
  for (const l of [...linhas].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))) {
    (dias[l.dia_semana] ??= []).push({inicio: l.hora_inicio.slice(0, 5), fim: l.hora_fim.slice(0, 5)});
  }
  return dias;
}
