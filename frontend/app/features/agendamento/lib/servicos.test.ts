import {describe, expect, it} from 'vitest';
import {buscarPorSlug, mapearServico, type LinhaServico} from './servicos';

const linha: LinhaServico = {
  id: '2c4791d9-c6b9-466d-9fa4-37b52cc67129',
  slug: 'gel',
  nome: 'Alongamento em gel',
  nome_curto: 'Gel',
  descricao: 'Aplicado sobre a unha natural.',
  duracao_min: 150,
  mostrar_duracao: true,
  preco_centavos: 18000,
  categorias_servico: {nome: 'Alongamento'},
};

describe('mapearServico', () => {
  it('converte as colunas do banco para os nomes do site', () => {
    expect(mapearServico(linha)).toEqual({
      id: linha.id,
      slug: 'gel',
      nome: 'Alongamento em gel',
      nomeCurto: 'Gel',
      descricao: 'Aplicado sobre a unha natural.',
      duracaoMin: 150,
      mostrarDuracao: true,
      preco: 18000,
      categoria: 'Alongamento',
    });
  });
  it('mostrar_duracao falso vira mostrarDuracao falso', () => {
    expect(mapearServico({...linha, mostrar_duracao: false}).mostrarDuracao).toBe(false);
  });
  it('categoria ausente vira texto vazio', () => {
    expect(mapearServico({...linha, categorias_servico: null}).categoria).toBe('');
  });
});

describe('buscarPorSlug', () => {
  const lista = [mapearServico(linha)];
  it('acha pelo slug', () => {
    expect(buscarPorSlug(lista, 'gel')?.nome).toBe('Alongamento em gel');
  });
  it('devolve undefined para slug inexistente, nulo ou ausente', () => {
    expect(buscarPorSlug(lista, 'nao-existe')).toBeUndefined();
    expect(buscarPorSlug(lista, null)).toBeUndefined();
    expect(buscarPorSlug(lista, undefined)).toBeUndefined();
  });
});
