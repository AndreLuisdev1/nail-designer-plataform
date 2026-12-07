/** Proporção das fotos do portfólio (largura / altura): 4:5, igual ao espaço da galeria. */
export const PROPORCAO = 4 / 5;
export const SAIDA = {largura: 960, altura: 1200};
export const ZOOM_MAX = 4;

export type Recorte = {x: number; y: number; w: number; h: number};
type Entrada = {largura: number; altura: number; zoom: number; cx: number; cy: number};

/**
 * Retângulo da imagem (em pixels dela) que vira a foto. Zoom 1 = o maior 4:5 que cabe na imagem;
 * cx/cy são o centro desejado e o retângulo nunca sai da imagem.
 */
export function retanguloDeRecorte({largura, altura, zoom, cx, cy}: Entrada): Recorte {
  const base = Math.min(largura, altura * PROPORCAO);
  const w = base / Math.min(Math.max(zoom, 1), ZOOM_MAX);
  const h = w / PROPORCAO;
  return {
    x: Math.min(Math.max(cx - w / 2, 0), largura - w),
    y: Math.min(Math.max(cy - h / 2, 0), altura - h),
    w,
    h,
  };
}

/** Arrasto em pixels da tela vira deslocamento do centro na imagem (arrastar para a direita mostra o que está à esquerda). */
export const deslocarCentro = (centro: number, arrastoPx: number, recorteW: number, quadroPx: number): number =>
  centro - arrastoPx * (recorteW / quadroPx);
