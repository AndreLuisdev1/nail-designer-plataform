/** Mouse de verdade e sem pedido de movimento reduzido: só então os efeitos de cursor e a rolagem suave ligam. */
export const segueCursor = () =>
  matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Token de duração em milissegundos. O CSS publicado sai minificado (`900ms` vira `.9s`), então a unidade conta. */
export function emMs(valor: string): number {
  const n = parseFloat(valor);
  return /[^m]s\s*$/.test(valor) ? n * 1000 : n;
}
export const duracao = (el: Element, token: `--duration-${string}`) => emMs(getComputedStyle(el).getPropertyValue(token));
