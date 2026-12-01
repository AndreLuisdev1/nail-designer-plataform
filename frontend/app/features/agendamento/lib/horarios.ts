/** Um horário livre como o banco devolve: `data` AAAA-MM-DD e `hora` HH:MM já em São Paulo; `inicio` é o instante ISO. */
export type Horario = {data: string; hora: string; inicio: string};

/** Dia (cronológico) -> horas (em ordem). Strings ISO e HH:MM ordenam como texto; nada passa por `Date`, então sem fuso. */
export function agruparPorDia(horarios: Horario[]): Map<string, string[]> {
  const mapa = new Map<string, string[]>();
  for (const h of [...horarios].sort(
    (a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora),
  )) {
    const horas = mapa.get(h.data);
    if (horas) horas.push(h.hora);
    else mapa.set(h.data, [h.hora]);
  }
  return mapa;
}
