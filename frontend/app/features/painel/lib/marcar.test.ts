import {describe, expect, it} from 'vitest';
import {buscarClientes, horaValida} from './marcar';

const c = (nome: string, celular: string | null) => ({cliente_id: nome, nome, celular, email: null});
const lista = [c('Ana Souza', '12996579458'), c('José Álvaro', '11911112222'), c('Sem Celular', null)];

describe('buscarClientes', () => {
  it('acha por nome sem acento nem caixa', () => {
    expect(buscarClientes(lista, 'jose alvaro').map((x) => x.nome)).toEqual(['José Álvaro']);
    expect(buscarClientes(lista, 'SOUZA').map((x) => x.nome)).toEqual(['Ana Souza']);
  });
  it('acha por celular ignorando a máscara', () => {
    expect(buscarClientes(lista, '(12) 99657-9458').map((x) => x.nome)).toEqual(['Ana Souza']);
  });
  it('busca vazia não lista ninguém', () => expect(buscarClientes(lista, '  ')).toEqual([]));
});

describe('horaValida', () => {
  it.each(['00:00', '09:30', '23:59'])('%s vale', (h) => expect(horaValida(h)).toBe(true));
  it.each(['', '9:30', '24:00', '09:60', '09:30:00'])('%j não vale', (h) => expect(horaValida(h)).toBe(false));
});
