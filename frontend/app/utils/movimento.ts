/** Mouse de verdade e sem pedido de movimento reduzido: só então os efeitos de cursor e a rolagem suave ligam. */
export const segueCursor = () =>
  matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
