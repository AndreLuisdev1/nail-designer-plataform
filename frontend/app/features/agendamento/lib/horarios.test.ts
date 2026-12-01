import {describe, expect, it} from 'vitest';
import {agruparPorDia, type Horario} from './horarios';

const h = (data: string, hora: string): Horario => ({data, hora, inicio: `${data}T${hora}:00-03:00`});

describe('agruparPorDia', () => {
  it('agrupa por dia e ordena dias e horas', () => {
    const mapa = agruparPorDia([
      h('2026-12-03', '10:00'),
      h('2026-12-02', '14:00'),
      h('2026-12-02', '09:30'),
    ]);
    expect([...mapa]).toEqual([
      ['2026-12-02', ['09:30', '14:00']],
      ['2026-12-03', ['10:00']],
    ]);
  });
  it('lista vazia devolve mapa vazio', () => {
    expect(agruparPorDia([]).size).toBe(0);
  });
  it('mantém a data como veio, sem deslocamento de fuso', () => {
    expect([...agruparPorDia([h('2026-12-02', '00:00')]).keys()]).toEqual(['2026-12-02']);
  });
});
