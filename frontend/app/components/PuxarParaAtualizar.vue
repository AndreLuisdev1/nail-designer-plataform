<script setup lang="ts">
import {RefreshCw} from '@lucide/vue';
import {LIMIAR_PX, podePuxar, puxada} from '@/utils/puxar';

// Puxe para atualizar, só no toque: arrastar para baixo no topo da página mostra o indicador e, passando do
// limiar, soltar recarrega. O do navegador fica desligado no main.css (overscroll-behavior) para não haver dois.
// Com a cliente conectada o gesto não vale: a sessão dela fica só na memória, e recarregar a desconectaria.
const {usuario} = useSessao();
const distancia = ref(0);
const arrastando = ref(false);
const atualizando = ref(false);
const reduzido = ref(false);
const pronto = computed(() => distancia.value >= LIMIAR_PX);

const estilo = computed(() => ({
  // Com movimento reduzido, nada se desloca (DESIGN.md, Movimento): o indicador surge parado no ponto final.
  translate: `0 ${reduzido.value ? LIMIAR_PX : distancia.value}px`,
  opacity: Math.min(1, distancia.value / LIMIAR_PX),
}));
const giro = computed(() => (reduzido.value ? undefined : {rotate: `${distancia.value * 3}deg`}));

let inicio: {x: number; y: number} | null = null;
let decidido = false;

function comecar(e: TouchEvent) {
  const toque = e.touches[0];
  inicio =
    e.touches.length === 1 && toque && !atualizando.value && !usuario.value && podePuxar(e.target as Element)
      ? {x: toque.clientX, y: toque.clientY}
      : null;
  decidido = false;
}

function mover(e: TouchEvent) {
  const toque = e.touches[0];
  if (!inicio || !toque) return;
  const dx = toque.clientX - inicio.x;
  const dy = toque.clientY - inicio.y;
  if (!decidido) {
    if (Math.hypot(dx, dy) < 8) return;
    decidido = true;
    // Para cima ou para o lado (rolagem, carrossel): o gesto não é nosso.
    if (dy <= 0 || Math.abs(dx) > dy) {
      inicio = null;
      return;
    }
  }
  arrastando.value = true;
  distancia.value = puxada(dy);
}

function soltar() {
  if (inicio && pronto.value) {
    atualizando.value = true;
    distancia.value = LIMIAR_PX;
    location.reload();
  } else distancia.value = 0;
  inicio = null;
  arrastando.value = false;
}

onMounted(() => {
  if (!matchMedia('(pointer: coarse)').matches) return;
  reduzido.value = matchMedia('(prefers-reduced-motion: reduce)').matches;
  addEventListener('touchstart', comecar, {passive: true});
  addEventListener('touchmove', mover, {passive: true});
  addEventListener('touchend', soltar, {passive: true});
  addEventListener('touchcancel', soltar, {passive: true});
});
onBeforeUnmount(() => {
  removeEventListener('touchstart', comecar);
  removeEventListener('touchmove', mover);
  removeEventListener('touchend', soltar);
  removeEventListener('touchcancel', soltar);
});
</script>

<template>
  <!-- Decorativo: o gesto recarrega a página, e o leitor de tela anuncia a página nova. -->
  <div
    aria-hidden="true"
    :class="[
      'pointer-events-none fixed -top-12 left-1/2 z-50 -ml-5 grid size-10 place-items-center rounded-full border border-border bg-surface shadow-md',
      arrastando ? '' : 'transicao-puxar',
    ]"
    :style="estilo"
  >
    <RefreshCw
      :class="[
        'size-5 transicao-controle',
        pronto ? 'text-primary' : 'text-muted-foreground',
        atualizando ? 'animate-spin motion-reduce:animate-none' : '',
      ]"
      :style="giro"
    />
  </div>
</template>
