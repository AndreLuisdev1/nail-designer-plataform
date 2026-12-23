// "Puxe para atualizar" (components/PuxarParaAtualizar.vue). O indicador anda metade do que o dedo anda,
// para o gesto ter peso, e para no máximo; passando do limiar, soltar recarrega a página.
export const LIMIAR_PX = 64;
export const MAXIMO_PX = 96;

export const puxada = (dedoPx: number) => Math.min(MAXIMO_PX, Math.max(0, dedoPx) / 2);

// A recarga apaga o que só existe na memória da página: formulário na tela ou trecho marcado com data-sem-puxar.
const PERDERIA = 'main form, main [data-sem-puxar]';

/** O gesto só começa no topo da página, fora de área que role por conta própria e sem nada a perder na recarga. */
export function podePuxar(alvo: Element | null): boolean {
  if (window.scrollY > 0 || document.body.style.overflow === 'hidden' || alvo?.closest('[role="dialog"]'))
    return false;
  if (document.querySelector(PERDERIA)) return false;
  for (let el = alvo; el && el !== document.body; el = el.parentElement) if (el.scrollTop > 0) return false;
  return true;
}
