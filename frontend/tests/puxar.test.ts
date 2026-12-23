import {afterEach, describe, expect, it, vi} from 'vitest';
import {LIMIAR_PX, MAXIMO_PX, podePuxar, puxada} from '../app/utils/puxar';

describe('puxe para atualizar', () => {
  it('o indicador anda metade do dedo e para no máximo', () => {
    expect(puxada(-30)).toBe(0);
    expect(puxada(40)).toBe(20);
    expect(puxada(LIMIAR_PX * 2)).toBe(LIMIAR_PX);
    expect(puxada(1000)).toBe(MAXIMO_PX);
  });
});

describe('quando o gesto pode começar', () => {
  afterEach(() => vi.unstubAllGlobals());

  // Sem DOM no vitest: só o que podePuxar consulta. O seletor de verdade é coberto nos e2e.
  const pagina = (temAlgoAPerder: boolean) => {
    vi.stubGlobal('window', {scrollY: 0});
    vi.stubGlobal('document', {body: {style: {overflow: ''}}, querySelector: () => (temAlgoAPerder ? {} : null)});
  };

  it('no topo de uma página só de leitura', () => {
    pagina(false);
    expect(podePuxar(null)).toBe(true);
  });

  it('nunca quando a recarga apagaria o que a pessoa está preenchendo', () => {
    pagina(true);
    expect(podePuxar(null)).toBe(false);
  });
});
