// "Puxe para atualizar" (components/PuxarParaAtualizar.vue). O indicador anda metade do que o dedo anda,
// para o gesto ter peso, e para no máximo; passando do limiar, soltar recarrega a página.
export const LIMIAR_PX = 64;
export const MAXIMO_PX = 96;

export const puxada = (dedoPx: number) => Math.min(MAXIMO_PX, Math.max(0, dedoPx) / 2);

/** O gesto só começa no topo da página e fora de qualquer área que role por conta própria (lista, folha aberta). */
export function podePuxar(alvo: Element | null): boolean {
  if (window.scrollY > 0 || document.body.style.overflow === 'hidden' || alvo?.closest('[role="dialog"]'))
    return false;
  for (let el = alvo; el && el !== document.body; el = el.parentElement) if (el.scrollTop > 0) return false;
  return true;
}
