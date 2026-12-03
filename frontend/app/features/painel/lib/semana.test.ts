import {describe, expect, it} from 'vitest';
import {diaValido, hojeSP, semanaDe, somarDias} from './semana';

describe('hojeSP', () => {
  it('usa o dia de São Paulo, não o UTC', () => {
    expect(hojeSP(new Date('2026-12-07T02:30:00Z'))).toBe('2026-12-06');
    expect(hojeSP(new Date('2026-12-07T03:00:00Z'))).toBe('2026-12-07');
  });
});

describe('semanaDe', () => {
  it('vai de domingo a sábado', () => {
    const s = semanaDe('2026-12-06');
    expect([s.inicio, s.fim, s.dias.length]).toEqual(['2026-12-06', '2026-12-12', 7]);
  });
  it('sábado pertence à semana que começou no domingo anterior', () => {
    expect(semanaDe('2026-12-05').inicio).toBe('2026-11-29');
  });
});

describe('somarDias', () => {
  it('atravessa mês e ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('diaValido', () => {
  it.each(['2026-12-02', '2024-02-29'])('%s vale', (d) => expect(diaValido(d)).toBe(true));
  it.each(['2026-99-99', '9999-13-45', '2026-02-30', '2026-2-3', '', 'abc'])('%j não vale', (d) => expect(diaValido(d)).toBe(false));
});
