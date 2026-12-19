import {useResizeObserver} from '@vueuse/core';
import type {Ref} from 'vue';

/**
 * Comportamento do menu do topo, igual no site e no painel: o topo fica translúcido quando a página sai do
 * alto (`rolado`), e um traço dourado único desliza até o link da página atual (utilitário indicador-nav).
 * Na primeira medida, e quando volta de uma página sem link no menu, o traço aparece no lugar, sem deslizar.
 */
export function useMenuDoTopo(menu: Readonly<Ref<HTMLElement | null>>) {
  const route = useRoute();
  const rolado = ref(false);
  const medir = () => (rolado.value = scrollY > 0);
  onMounted(() => {
    medir();
    addEventListener('scroll', medir, {passive: true});
  });
  onBeforeUnmount(() => removeEventListener('scroll', medir));

  const indicador = ref({x: 0, largura: 0, visivel: false});
  const animar = ref(false);
  function medirIndicador() {
    const link = menu.value?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!link) return void (indicador.value.visivel = false);
    const estava = indicador.value.visivel;
    indicador.value = {x: link.offsetLeft, largura: link.offsetWidth, visivel: true};
    if (!estava) {
      animar.value = false;
      requestAnimationFrame(() => requestAnimationFrame(() => (animar.value = true)));
    }
  }
  // O traço sai no clique, antes de a página nova carregar e montar: a transição é de transform (roda no
  // compositor) e não espera a thread principal. Com Ctrl, Shift ou botão do meio o link abre noutra aba.
  function irPara(e: MouseEvent) {
    const link = e.currentTarget;
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !(link instanceof HTMLElement)) return;
    if (indicador.value.visivel) indicador.value = {x: link.offsetLeft, largura: link.offsetWidth, visivel: true};
  }
  watch(() => route.path, () => nextTick(medirIndicador));
  useResizeObserver(menu, medirIndicador);
  onMounted(() => document.fonts?.ready.then(medirIndicador));

  const estiloIndicador = computed(() => ({
    transform: `translateX(${indicador.value.x}px) scaleX(${indicador.value.largura})`,
    opacity: indicador.value.visivel ? 1 : 0,
  }));
  return {rolado, animar, estiloIndicador, irPara};
}
