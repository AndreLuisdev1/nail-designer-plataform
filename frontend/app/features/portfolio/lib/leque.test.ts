import {describe, expect, it} from 'vitest';
import {agruparPorTrabalho, partesDoTitulo, tituloSemMarcas} from './portfolio';
import {ALCANCE, destinoDoArrasto, posicaoNoLeque} from './leque';

describe('agruparPorTrabalho', () => {
  it('junta pelo trabalho, na ordem da primeira foto de cada um', () => {
    const fotos = [
      {id: 'a1', trabalho: 'a'},
      {id: 'b1', trabalho: 'b'},
      {id: 'a2', trabalho: 'a'},
      {id: 'c1', trabalho: 'c'},
      {id: 'b2', trabalho: 'b'},
    ];
    expect(agruparPorTrabalho(fotos).map((g) => g.map((f) => f.id))).toEqual([
      ['a1', 'a2'],
      ['b1', 'b2'],
      ['c1'],
    ]);
    expect(agruparPorTrabalho([])).toEqual([]);
  });
});

describe('posicaoNoLeque', () => {
  it('a foto da frente fica no centro, sem giro, acima de todas', () => {
    const frente = posicaoNoLeque(0);
    expect(frente.transform).toBe('translate3d(0%, 0, 0px) rotate(0deg)');
    expect(frente.opacity).toBe(1);
    expect(frente.zIndex).toBeGreaterThan(posicaoNoLeque(1).zIndex);
    expect(frente.sombra).toBe(0);
    expect(frente.desfoque).toBe(0);
    expect(posicaoNoLeque(0.5).desfoque).toBe(0.5);
    expect(posicaoNoLeque(-2).desfoque).toBe(1);
  });

  it('é simétrico: as vizinhas abrem para lados opostos, com o mesmo recuo', () => {
    expect(posicaoNoLeque(-1).transform).toBe('translate3d(-58%, 0, -140px) rotate(-7deg)');
    expect(posicaoNoLeque(1).transform).toBe('translate3d(58%, 0, -140px) rotate(7deg)');
  });

  it('vai sumindo depois do alcance e não passa dele', () => {
    expect(posicaoNoLeque(ALCANCE - 0.5).opacity).toBe(0.5);
    expect(posicaoNoLeque(ALCANCE + 4).opacity).toBe(0);
    expect(posicaoNoLeque(ALCANCE + 4).transform).toBe(posicaoNoLeque(ALCANCE).transform);
  });

  it('é contínuo no meio de um arrasto', () => {
    expect(posicaoNoLeque(0.5).transform).toBe('translate3d(29%, 0, -70px) rotate(3.5deg)');
  });
});

describe('destinoDoArrasto', () => {
  it('troca com um quarto de foto e pula mais de uma com arrasto longo, sem passar das pontas', () => {
    expect(destinoDoArrasto(2, 0.1, 5)).toBe(2);
    expect(destinoDoArrasto(2, 0.3, 5)).toBe(3);
    expect(destinoDoArrasto(2, -0.3, 5)).toBe(1);
    expect(destinoDoArrasto(2, 1.8, 5)).toBe(4);
    expect(destinoDoArrasto(0, -1, 5)).toBe(0);
    expect(destinoDoArrasto(4, 3, 5)).toBe(4);
  });
});

describe('partesDoTitulo', () => {
  it('separa o trecho de destaque e deixa asterisco sem par como texto', () => {
    expect(partesDoTitulo('Azul *petróleo*')).toEqual([
      {texto: 'Azul ', destaque: false},
      {texto: 'petróleo', destaque: true},
    ]);
    expect(partesDoTitulo('Nota 5*')).toEqual([{texto: 'Nota 5*', destaque: false}]);
    expect(tituloSemMarcas('*Cromado* prata')).toBe('Cromado prata');
  });
});
