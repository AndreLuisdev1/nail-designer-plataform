import {describe, expect, it} from 'vitest';
import {agruparPorDia, eNova, type LinhaAgenda} from './agenda';

const linha = (id: string, inicio: string): LinhaAgenda => ({id, inicio, criado_em: inicio}) as LinhaAgenda;

describe('agruparPorDia', () => {
  it('agrupa pelo dia de São Paulo e ordena por horário', () => {
    const g = agruparPorDia([
      linha('c', '2026-12-07T02:30:00Z'), // 06/12 23:30 em SP
      linha('b', '2026-12-06T15:00:00Z'),
      linha('a', '2026-12-06T12:00:00Z'),
      linha('d', '2026-12-07T12:00:00Z'),
    ]);
    expect([...g.keys()]).toEqual(['2026-12-06', '2026-12-07']);
    expect(g.get('2026-12-06')!.map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('eNova', () => {
  it('só é nova se criada depois da última visita', () => {
    expect(eNova('2026-12-02T12:00:01Z', '2026-12-02T12:00:00Z')).toBe(true);
    expect(eNova('2026-12-02T11:00:00Z', '2026-12-02T12:00:00Z')).toBe(false);
  });
  it('na primeira visita nada é novo', () => {
    expect(eNova('2026-12-02T12:00:00Z', null)).toBe(false);
  });
});
