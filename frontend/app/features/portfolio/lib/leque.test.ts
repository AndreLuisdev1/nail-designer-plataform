import {describe, expect, it} from 'vitest';
import {agruparPorTrabalho, partesDoTitulo, tituloSemMarcas} from './portfolio';
import {
  ALCANCE,
  comResistencia,
  destinoComInercia,
  molaParada,
  passoDaMola,
  posicaoNoLeque,
  type EstadoMola,
} from './leque';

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
    expect(frente.transform).toBe('translate3d(0%, 0, 0px) rotate(0deg) rotateY(0deg)');
    expect(frente.opacity).toBe(1);
    expect(frente.zIndex).toBeGreaterThan(posicaoNoLeque(1).zIndex);
    expect(frente.sombra).toBe(0);
    expect(frente.desfoque).toBe(0);
    expect(posicaoNoLeque(0.5).desfoque).toBe(0.5);
    expect(posicaoNoLeque(-2).desfoque).toBe(1);
  });

  it('é simétrico: as vizinhas abrem para lados opostos, com o mesmo recuo', () => {
    expect(posicaoNoLeque(-1).transform).toBe('translate3d(-58%, 0, -140px) rotate(-7deg) rotateY(12deg)');
    expect(posicaoNoLeque(1).transform).toBe('translate3d(58%, 0, -140px) rotate(7deg) rotateY(-12deg)');
  });

  it('vai sumindo depois do alcance e não passa dele', () => {
    expect(posicaoNoLeque(ALCANCE - 0.5).opacity).toBe(0.5);
    expect(posicaoNoLeque(ALCANCE + 4).opacity).toBe(0);
    expect(posicaoNoLeque(ALCANCE + 4).transform).toBe(posicaoNoLeque(ALCANCE).transform);
  });

  it('é contínuo no meio de um arrasto', () => {
    expect(posicaoNoLeque(0.5).transform).toBe('translate3d(29%, 0, -70px) rotate(3.5deg) rotateY(-6deg)');
  });
});

describe('mola do leque', () => {
  const correr = (inicio: EstadoMola, alvo: number) => {
    let e = inicio;
    const trajeto: number[] = [];
    for (let i = 0; i < 300 && !molaParada(e, alvo); i++)
      trajeto.push((e = passoDaMola(e, alvo, 1 / 60)).pos);
    return {fim: e, trajeto};
  };

  it('chega ao alvo sem passar do ponto, em menos de um segundo e meio', () => {
    const {fim, trajeto} = correr({pos: 0, vel: 0}, 1);
    expect(fim.pos).toBeCloseTo(1, 2);
    expect(trajeto.length).toBeLessThan(90);
    expect(Math.max(...trajeto)).toBeLessThanOrEqual(1.001);
  });

  it('começa devagar e anda sem saltos (nenhum quadro move mais de 10% do caminho)', () => {
    const {trajeto} = correr({pos: 0, vel: 0}, 1);
    const passos = trajeto.map((p, i) => p - (trajeto[i - 1] ?? 0));
    expect(passos[0]).toBeLessThan(0.05);
    expect(Math.max(...passos)).toBeLessThan(0.1);
  });

  it('não pula com um quadro atrasado', () => {
    expect(passoDaMola({pos: 0, vel: 0}, 1, 2).pos).toBeLessThan(0.15);
  });
});

describe('arrasto', () => {
  it('solta devagar perto: volta; peteleco curto e rápido: passa; nunca além das pontas', () => {
    expect(destinoComInercia(2.3, 0, 5)).toBe(2);
    expect(destinoComInercia(2.2, 3, 5)).toBe(3);
    expect(destinoComInercia(1.8, -4, 5)).toBe(1);
    expect(destinoComInercia(4.4, 10, 5)).toBe(4);
    expect(destinoComInercia(0, -10, 5)).toBe(0);
  });

  it('resiste depois das pontas', () => {
    expect(comResistencia(-0.9, 5)).toBeCloseTo(-0.3);
    expect(comResistencia(4.6, 5)).toBeCloseTo(4.2);
    expect(comResistencia(2.5, 5)).toBe(2.5);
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
