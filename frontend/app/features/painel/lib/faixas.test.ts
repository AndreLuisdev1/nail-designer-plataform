import {describe, expect, it} from 'vitest';
import {copiarSemana, coberta, cruza, foraDoHorizonte, semanasVazias, trechoDe, type Faixa} from './faixas';

const faixa = (data: string, horaInicio = '09:00', horaFim = '12:00'): Faixa => ({data, horaInicio, horaFim});

// 2026-12-02 é uma quarta; a semana vai de domingo 29/11 a sábado 05/12.
const HOJE = '2026-12-02';

describe('copiarSemana', () => {
  it('leva cada faixa para o mesmo dia da semana de destino, sem mudar as horas', () => {
    expect(copiarSemana([faixa('2026-12-01'), faixa('2026-12-05', '08:00', '14:00')], '2026-12-06', HOJE)).toEqual([
      faixa('2026-12-08'),
      faixa('2026-12-12', '08:00', '14:00'),
    ]);
  });

  it('descarta os dias de antes de hoje e mantém o de hoje', () => {
    const origem = [faixa('2026-11-24'), faixa('2026-11-25'), faixa('2026-11-26')];
    expect(copiarSemana(origem, '2026-11-29', HOJE)).toEqual([faixa('2026-12-02'), faixa('2026-12-03')]);
  });

  it('atravessa a virada do ano', () => {
    expect(copiarSemana([faixa('2026-12-29')], '2027-01-03', HOJE)).toEqual([faixa('2027-01-05')]);
  });
});

describe('semanasVazias', () => {
  it('devolve o início das próximas 4 semanas (depois da atual) sem nenhuma faixa', () => {
    // 06/12 tem faixa no domingo, 20/12 no sábado (26/12); 13/12 e 27/12 não têm nada.
    expect(semanasVazias([faixa('2026-12-03'), faixa('2026-12-06'), faixa('2026-12-26')], HOJE)).toEqual([
      '2026-12-13',
      '2026-12-27',
    ]);
  });

  it('respeita n', () => {
    expect(semanasVazias([], HOJE, 2)).toEqual(['2026-12-06', '2026-12-13']);
  });
});

describe('foraDoHorizonte', () => {
  it('o horizonte são dias corridos contando hoje', () => {
    expect(foraDoHorizonte('2026-12-31', HOJE, 30)).toBe(false);
    expect(foraDoHorizonte('2027-01-01', HOJE, 30)).toBe(true);
    expect(foraDoHorizonte(HOJE, HOJE, 1)).toBe(false);
    expect(foraDoHorizonte('2026-12-03', HOJE, 1)).toBe(true);
  });
});

describe('reserva dentro de uma faixa', () => {
  // 12:00 a 13:00 de 02/12 em São Paulo
  const t = trechoDe({inicio: '2026-12-02T15:00:00+00:00', fim: '2026-12-02T16:00:00+00:00'});

  it('trecho no dia e hora de São Paulo, também perto da meia-noite UTC', () => {
    expect(t).toEqual(faixa(HOJE, '12:00', '13:00'));
    expect(trechoDe({inicio: '2026-12-03T01:00:00+00:00', fim: '2026-12-03T02:00:00+00:00'})).toEqual(
      faixa(HOJE, '22:00', '23:00'),
    );
  });

  it('cruza: encostar não conta', () => {
    expect(cruza(t, faixa(HOJE, '09:00', '12:00'))).toBe(false);
    expect(cruza(t, faixa(HOJE, '09:00', '12:30'))).toBe(true);
    expect(cruza(t, faixa('2026-12-03', '09:00', '18:00'))).toBe(false);
  });

  it('coberta só quando cabe inteira numa faixa do mesmo dia', () => {
    expect(coberta(t, [faixa(HOJE, '12:00', '13:00')])).toBe(true);
    expect(coberta(t, [faixa(HOJE, '09:00', '12:30')])).toBe(false);
    expect(coberta(t, [faixa('2026-12-03', '09:00', '18:00')])).toBe(false);
  });
});
