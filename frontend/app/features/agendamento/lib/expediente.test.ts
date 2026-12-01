import {describe, expect, it} from 'vitest';
import {faixasPorDia} from './expediente';

describe('faixasPorDia', () => {
  it('corta os segundos da hora do banco', () => {
    expect(faixasPorDia([{dia_semana: 2, hora_inicio: '09:00:00', hora_fim: '12:00:00'}])).toEqual({
      2: [{inicio: '09:00', fim: '12:00'}],
    });
  });

  it('mantém as faixas do mesmo dia em ordem, mesmo chegando fora dela', () => {
    const r = faixasPorDia([
      {dia_semana: 3, hora_inicio: '13:00:00', hora_fim: '19:00:00'},
      {dia_semana: 3, hora_inicio: '09:00:00', hora_fim: '12:00:00'},
    ]);
    expect(r[3]).toEqual([
      {inicio: '09:00', fim: '12:00'},
      {inicio: '13:00', fim: '19:00'},
    ]);
  });

  it('dia sem linha não aparece', () => {
    const r = faixasPorDia([{dia_semana: 6, hora_inicio: '08:00:00', hora_fim: '14:00:00'}]);
    expect(Object.keys(r)).toEqual(['6']);
    expect(r[0]).toBeUndefined();
  });
});
