import {describe, expect, it} from 'vitest';
import {formatarInicio, mapearAgendamento, rotuloStatus, separar, type MeuAgendamento} from './agendamentos';

const ag = (id: string, inicio: string): MeuAgendamento => ({
  id,
  servico: 'Gel',
  inicio,
  fim: inicio,
  status: 'confirmado',
  valorFinal: 15000,
  avaliado: false,
});

describe('formatarInicio', () => {
  it('mostra dia da semana, data e hora em São Paulo', () => {
    expect(formatarInicio('2026-12-02T17:30:00Z')).toBe('qua, 02/12 às 14:30');
  });
  it('vira o dia no fuso de São Paulo', () => {
    expect(formatarInicio('2026-12-02T02:30:00Z')).toBe('ter, 01/12 às 23:30');
  });
});

describe('separar', () => {
  const lista = [
    ag('b', '2026-12-10T15:00:00Z'),
    ag('velho', '2026-11-01T15:00:00Z'),
    ag('a', '2026-12-05T15:00:00Z'),
    ag('recente', '2026-11-20T15:00:00Z'),
  ];
  it('futuros do mais próximo ao mais distante; o que já passou some', () => {
    const {futuros, desmarcados} = separar(lista, '2026-12-01T12:00:00Z');
    expect(futuros.map((x) => x.id)).toEqual(['a', 'b']);
    expect(desmarcados).toEqual([]);
  });
  it.each(['concluido', 'faltou', 'cancelado'])('o que já passou some, mesmo com status %s', (status) => {
    const r = separar([{...ag('x', '2026-11-01T15:00:00Z'), status}], '2026-12-01T12:00:00Z');
    expect(r).toMatchObject({futuros: [], desmarcados: []});
  });
  it('o instante exato conta como futuro', () => {
    const {futuros, desmarcados} = separar([ag('x', '2026-12-01T12:00:00Z')], '2026-12-01T12:00:00Z');
    expect(futuros).toHaveLength(1);
    expect(desmarcados).toHaveLength(0);
  });
  it.each(['cancelado', 'recusado', 'reagendado'])('futuro com status %s vai para cancelados', (status) => {
    const {futuros, desmarcados} = separar(
      [{...ag('x', '2026-12-10T15:00:00Z'), status}, ag('p', '2026-11-01T15:00:00Z')],
      '2026-12-01T12:00:00Z',
    );
    expect(futuros).toEqual([]);
    expect(desmarcados.map((x) => x.id)).toEqual(['x']);
  });
  it.each(['confirmado', 'reagendamento_pendente'])('futuro com status %s continua em próximos', (status) => {
    const {futuros, desmarcados} = separar([{...ag('x', '2026-12-10T15:00:00Z'), status}], '2026-12-01T12:00:00Z');
    expect(futuros).toHaveLength(1);
    expect(desmarcados).toHaveLength(0);
  });
  it('lista vazia', () => {
    expect(separar([], '2026-12-01T12:00:00Z')).toEqual({futuros: [], desmarcados: [], avaliar: []});
  });
});

describe('separar: avaliar', () => {
  const agora = '2026-12-01T12:00:00Z';
  const concluido = (id: string, fim: string, extra = {}) => ({...ag(id, fim), fim, status: 'concluido', ...extra});
  it('só concluído, sem feedback e dos últimos 30 dias, do mais recente ao mais antigo', () => {
    const {avaliar} = separar(
      [
        concluido('velho', '2026-11-05T12:00:00Z'),
        concluido('novo', '2026-11-30T12:00:00Z'),
        concluido('antigo', '2026-10-01T12:00:00Z'),
        concluido('feito', '2026-11-29T12:00:00Z', {avaliado: true}),
        {...ag('faltou', '2026-11-29T12:00:00Z'), status: 'faltou'},
      ],
      agora,
    );
    expect(avaliar.map((x) => x.id)).toEqual(['novo', 'velho']);
  });
});

describe('rotuloStatus', () => {
  it.each([
    ['confirmado', 'Confirmado'],
    ['reagendamento_pendente', 'Aguardando a Rachel'],
    ['concluido', 'Concluído'],
    ['faltou', 'Faltou'],
    ['cancelado', 'Cancelado'],
    ['reagendado', 'Reagendado'],
    ['recusado', 'Pedido recusado'],
    ['inventado', 'inventado'],
  ])('%s -> %s', (status, rotulo) => {
    expect(rotuloStatus(status)).toBe(rotulo);
  });
});

describe('mapearAgendamento', () => {
  it('converte os nomes do banco', () => {
    expect(
      mapearAgendamento({
        id: '1',
        servico_nome: 'Alongamento em gel',
        inicio: '2026-12-02T17:30:00Z',
        fim: '2026-12-02T19:00:00Z',
        status: 'confirmado',
        valor_final_centavos: 15000,
        avaliado: false,
      }),
    ).toEqual({
      id: '1',
      servico: 'Alongamento em gel',
      inicio: '2026-12-02T17:30:00Z',
      fim: '2026-12-02T19:00:00Z',
      status: 'confirmado',
      valorFinal: 15000,
      avaliado: false,
    });
  });
});
