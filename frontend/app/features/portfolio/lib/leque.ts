// Geometria do leque do portfólio: as fotos de um trabalho abrem como cartas na mão, a do meio à frente e as
// outras girando em volta de um eixo abaixo delas, cada vez mais para trás. `k` é a distância até a foto da
// frente (0 é ela; -1 e 1 as vizinhas). Pode ser fracionário no meio de um arrasto, e o leque acompanha.

/** Quanto cada vizinha anda para o lado, em % da largura da foto (a primeira mais, as seguintes mais juntas). */
const PASSO_VIZINHA = 58;
const PASSO_SEGUINTES = 30;
const GIRO_GRAUS = 7;
const RECUO_PX = 140;
/** A partir de quantas fotos de distância a carta some (as de trás do leque não precisam aparecer). */
export const ALCANCE = 3;

export type PosicaoLeque = {transform: string; opacity: number; zIndex: number; sombra: number};

const deslocamento = (k: number) => {
  const d = Math.abs(k);
  const x = d <= 1 ? PASSO_VIZINHA * d : PASSO_VIZINHA + PASSO_SEGUINTES * (d - 1);
  return Math.sign(k) * x;
};

/** Lugar de uma foto no leque aberto. */
export function posicaoNoLeque(k: number): PosicaoLeque {
  const d = Math.min(Math.abs(k), ALCANCE);
  return {
    transform: `translate3d(${deslocamento(Math.sign(k) * d)}%, 0, ${-RECUO_PX * d}px) rotate(${GIRO_GRAUS * Math.sign(k) * d}deg)`,
    opacity: Math.max(0, Math.min(1, ALCANCE - Math.abs(k))),
    zIndex: 100 - Math.round(Math.abs(k) * 10),
    // O que está atrás some no fundo (opacidade de uma camada da cor do fundo; filter não roda no compositor).
    sombra: Math.min(d, 2) * 0.22,
  };
}

/** Giro de cada carta no monte fechado (grade e começo da abertura): um monte de fotos meio desalinhado. */
export const GIROS_MONTE = [0, -3, 2.5, -1.5];

/** Lugar de uma foto com o leque fechado: todas no mesmo ponto, empilhadas na ordem, levemente giradas. */
export function posicaoNoMonte(ordem: number): PosicaoLeque {
  return {
    transform: `translate3d(0, 0, ${-12 * ordem}px) rotate(${GIROS_MONTE[ordem % GIROS_MONTE.length]}deg)`,
    opacity: ordem < GIROS_MONTE.length ? 1 : 0,
    zIndex: 100 - ordem,
    sombra: 0,
  };
}

/** Próxima foto a ir para a frente depois de um arrasto de `fracao` larguras de foto (positivo = para a esquerda). */
export function destinoDoArrasto(atual: number, fracao: number, total: number): number {
  // Um quarto de foto já conta como pedido de troca; arrasto longo pula mais de uma.
  const passos = Math.abs(fracao) < 0.25 ? 0 : Math.sign(fracao) * Math.max(1, Math.round(Math.abs(fracao)));
  return Math.max(0, Math.min(total - 1, atual + passos));
}
