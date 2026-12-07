import {describe, expect, it} from 'vitest';
import {deslocarCentro, PROPORCAO, retanguloDeRecorte} from './recorte';

const meio = (l: number, a: number) => ({largura: l, altura: a, cx: l / 2, cy: a / 2});

describe('retanguloDeRecorte', () => {
  it('foto deitada: zoom 1 usa a altura toda e centraliza', () => {
    const r = retanguloDeRecorte({...meio(2000, 1000), zoom: 1});
    expect(r.h).toBe(1000);
    expect(r.w / r.h).toBeCloseTo(PROPORCAO);
    expect(r).toMatchObject({x: 1000 - r.w / 2, y: 0});
  });
  it('foto em pé: zoom 1 usa a largura toda', () => {
    const r = retanguloDeRecorte({...meio(800, 2000), zoom: 1});
    expect(r.w).toBe(800);
    expect(r.x).toBe(0);
  });
  it('zoom 2 divide o retângulo ao meio', () => {
    const um = retanguloDeRecorte({...meio(2000, 1000), zoom: 1});
    const dois = retanguloDeRecorte({...meio(2000, 1000), zoom: 2});
    expect(dois.w).toBeCloseTo(um.w / 2);
    expect(dois.h).toBeCloseTo(um.h / 2);
  });
  it('nunca sai da imagem, qualquer que seja o centro pedido', () => {
    for (const [cx, cy] of [[-500, -500], [99999, 99999], [0, 1000]] as const) {
      const r = retanguloDeRecorte({largura: 2000, altura: 1000, zoom: 3, cx, cy});
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(2000 + 1e-9);
      expect(r.y + r.h).toBeLessThanOrEqual(1000 + 1e-9);
    }
  });
  it('zoom fora da faixa é limitado (menor que 1 vira 1; acima de 4 vira 4)', () => {
    expect(retanguloDeRecorte({...meio(2000, 1000), zoom: 0.2}).h).toBe(1000);
    expect(retanguloDeRecorte({...meio(2000, 1000), zoom: 50}).h).toBe(250);
  });
});

describe('deslocarCentro', () => {
  it('arrastar para a direita move o centro para a esquerda, na escala da imagem', () => {
    expect(deslocarCentro(1000, 50, 400, 200)).toBe(900);
    expect(deslocarCentro(1000, -50, 400, 200)).toBe(1100);
  });
});
