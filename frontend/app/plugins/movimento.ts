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

/**
 * Realce que desliza até o item escolhido de um grupo (dia do calendário, horário, serviço, aba), como o
 * traço do menu do topo. O valor diz qual é o item escolhido (`ativo`, um seletor) e como o realce se pinta
 * (`classe`, as mesmas classes do item marcado). O realce é uma camada atrás dos itens; com ele no lugar, o
 * grupo ganha `data-deslizante` e o item marcado larga o próprio fundo (variante `in-data-[deslizante]`
 * no cva do item). Move por FLIP com WAAPI: só transform, no compositor, e retoma do ponto em que está se a
 * escolha mudar no meio. Sem JavaScript, ou antes de montar, o item marcado pinta o próprio fundo.
 */
type Realce = {ativo: string; classe: string};
const deslizante: Directive<ComLimpeza, Realce> = {
  mounted(el, {value}) {
    const realce = document.createElement('span');
    realce.setAttribute('aria-hidden', 'true');
    realce.dataset.slot = 'realce';
    realce.className = `pointer-events-none absolute -z-10 origin-top-left ${value.classe}`;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.isolation = 'isolate';
    el.append(realce);

    let anterior: HTMLElement | null = null;
    const posicionar = (animar: boolean) => {
      const alvo = el.querySelector<HTMLElement>(value.ativo);
      // Dentro de algo que está deslizando (mês do calendário), o lugar muda a cada quadro: espera acabar.
      if (!alvo || !alvo.getClientRects().length || el.querySelector('[data-animando]')) {
        realce.style.opacity = '0';
        anterior = null;
        return;
      }
      const antes = realce.getBoundingClientRect();
      realce.getAnimations().forEach((a) => a.cancel());
      const base = el.getBoundingClientRect();
      const r = alvo.getBoundingClientRect();
      // Lugar e tamanho em % do grupo: se a tela muda de largura, o realce encolhe junto até a próxima medida,
      // em vez de ficar um quadro com a largura antiga, para fora da borda.
      const pct = (v: number, total: number) => `${(v / total) * 100}%`;
      realce.style.left = pct(r.left - base.left - el.clientLeft, el.clientWidth);
      realce.style.top = pct(r.top - base.top - el.clientTop, el.clientHeight);
      realce.style.width = pct(r.width, el.clientWidth);
      realce.style.height = pct(r.height, el.clientHeight);
      realce.style.borderRadius = getComputedStyle(alvo).borderRadius;
      realce.style.opacity = '1';
      const veio = anterior;
      anterior = alvo;
      el.dataset.deslizante = '';
      // Sem item marcado antes (primeira escolha, ou volta ao mês do dia marcado): o realce surge no lugar.
      if (animar && !veio) realce.animate([{opacity: 0}, {opacity: 1}], {duration: parseFloat(getComputedStyle(el).getPropertyValue('--duration-fast'))});
      if (!animar || !veio || veio === alvo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const tema = getComputedStyle(el);
      const dx = antes.left - r.left;
      const dy = antes.top - r.top;
      realce.animate(
        [{transform: `translate(${dx}px, ${dy}px) scale(${antes.width / r.width}, ${antes.height / r.height})`}, {transform: 'none'}],
        {duration: parseFloat(tema.getPropertyValue('--duration-medium')), easing: tema.getPropertyValue('--ease-move')},
      );
    };
    posicionar(false);

    let quadro = 0;
    const agendar = (animar: boolean) => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => posicionar(animar));
    };
    const mudou = new MutationObserver(() => agendar(true));
    mudou.observe(el, {subtree: true, childList: true, attributeFilter: ['data-state', 'data-selected', 'data-animando']});
    const mediu = new ResizeObserver(() => agendar(false));
    mediu.observe(el);
    el._limpar = () => {
      cancelAnimationFrame(quadro);
      mudou.disconnect();
      mediu.disconnect();
      realce.remove();
    };
  },
  unmounted: (el) => el._limpar?.(),
};

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('deslizante', deslizante);
  nuxtApp.vueApp.directive('magnetico', magnetico);
  nuxtApp.vueApp.directive('inclinar', inclinar);
  nuxtApp.vueApp.directive('holofote', holofote);
});
