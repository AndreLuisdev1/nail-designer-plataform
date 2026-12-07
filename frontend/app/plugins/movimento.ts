import type {Directive} from 'vue';
import {segueCursor} from '@/utils/movimento';

// Efeitos de mouse do site público (DESIGN.md, Movimento). Registrados também no servidor (o
// `generate` precisa conhecer as diretivas), mas só agem no `mounted`, no navegador: no HTML gerado e
// sem JavaScript, tudo aparece parado e visível.


// Força dos efeitos, de propósito pequena: o botão anda no máximo 6 px e o cartão inclina no máximo 4 graus.
const IMA = 0.15;
const IMA_MAX_PX = 6;
const INCLINACAO_MAX_GRAUS = 4;
const PERSPECTIVA_PX = 800;

const limitar = (v: number, max: number) => Math.max(-max, Math.min(max, v));

type ComLimpeza = HTMLElement & {_limpar?: () => void};

/** Botão de destaque puxado de leve na direção do cursor; volta ao centro quando o mouse sai. */
const magnetico: Directive<ComLimpeza> = {
  mounted(el) {
    if (!segueCursor()) return;
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = limitar((e.clientX - r.left - r.width / 2) * IMA, IMA_MAX_PX);
      const y = limitar((e.clientY - r.top - r.height / 2) * IMA, IMA_MAX_PX);
      el.style.translate = `${x}px ${y}px`;
    };
    const soltar = () => el.style.removeProperty('translate');
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerleave', soltar);
    el._limpar = () => {
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerleave', soltar);
    };
  },
  unmounted: (el) => el._limpar?.(),
};

/** Cartão que inclina na direção do cursor (usar com o utilitário `inclinavel`, que dá a transição). */
const inclinar: Directive<ComLimpeza> = {
  mounted(el) {
    if (!segueCursor()) return;
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(${PERSPECTIVA_PX}px) rotateX(${-y * 2 * INCLINACAO_MAX_GRAUS}deg) rotateY(${x * 2 * INCLINACAO_MAX_GRAUS}deg)`;
    };
    const soltar = () => el.style.removeProperty('transform');
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerleave', soltar);
    el._limpar = () => {
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerleave', soltar);
    };
  },
  unmounted: (el) => el._limpar?.(),
};

/**
 * Brilho que segue o cursor dentro do elemento pai (camada vazia, atrás do conteúdo). Só a camada muda a
 * cada movimento: nada herda dela, então o navegador não recalcula o resto da faixa.
 */
const holofote: Directive<ComLimpeza> = {
  mounted(el) {
    const area = el.parentElement;
    if (!area || !segueCursor()) return;
    const mover = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      el.style.background = `radial-gradient(circle var(--spotlight-size) at ${e.clientX - r.left}px ${e.clientY - r.top}px, var(--spotlight-color), transparent)`;
      el.style.opacity = '1';
    };
    const soltar = () => (el.style.opacity = '0');
    area.addEventListener('pointermove', mover);
    area.addEventListener('pointerleave', soltar);
    el._limpar = () => {
      area.removeEventListener('pointermove', mover);
      area.removeEventListener('pointerleave', soltar);
    };
  },
  unmounted: (el) => el._limpar?.(),
};

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('magnetico', magnetico);
  nuxtApp.vueApp.directive('inclinar', inclinar);
  nuxtApp.vueApp.directive('holofote', holofote);
});
