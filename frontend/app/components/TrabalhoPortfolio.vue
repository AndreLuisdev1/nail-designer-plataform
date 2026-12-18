<script setup lang="ts">
import {ChevronLeft, ChevronRight, GalleryHorizontalEnd} from '@lucide/vue';
import {destinoDoArrasto, posicaoNoLeque, posicaoNoMonte} from '@/features/portfolio/lib/leque';

/**
 * Um trabalho do portfólio: as fotos da mesma unha. Na grade, um monte com a capa por cima; tocado, abre na tela
 * toda em leque, a foto da frente no meio e as outras girando para trás dos dois lados. Troca pelas setas, pelo
 * teclado, tocando uma foto de trás ou arrastando. Com uma foto só, é a foto comum do portfólio.
 */
type Foto = {id: string; src: string; titulo: string; descricao?: string | null};
const props = defineProps<{fotos: Foto[]}>();

const PERSPECTIVA_PX = 1200;
/** Arrasto mínimo (px) para não contar como toque numa foto. */
const TOQUE_PX = 6;

const capa = computed(() => props.fotos[0]!);
const total = computed(() => props.fotos.length);
const aberto = ref(false);
const atual = ref(0);
// Ao abrir, as fotos começam no monte e, no quadro seguinte, vão para o leque (a transição faz o resto).
const emLeque = ref(false);
const arrasto = ref<{x0: number; largura: number; fracao: number} | null>(null);

watch(aberto, (a) => {
  emLeque.value = false;
  arrasto.value = null;
  if (!a) return;
  atual.value = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => (emLeque.value = true)));
});

function estilo(i: number) {
  const p = emLeque.value
    ? posicaoNoLeque(i - atual.value - (arrasto.value?.fracao ?? 0))
    : posicaoNoMonte(i);
  return {pos: {transform: p.transform, opacity: p.opacity, zIndex: p.zIndex}, sombra: p.sombra};
}

const anterior = useTemplateRef<{$el: HTMLButtonElement}>('anterior');
const proxima = useTemplateRef<{$el: HTMLButtonElement}>('proxima');

async function ir(i: number) {
  atual.value = Math.max(0, Math.min(total.value - 1, i));
  // A seta da ponta fica desativada: se o foco estava nela, passa para a outra, em vez de cair fora do leque.
  await nextTick();
  const [a, p] = [anterior.value?.$el, proxima.value?.$el];
  if (a && p && document.activeElement instanceof HTMLButtonElement && document.activeElement.disabled)
    (document.activeElement === a ? p : a).focus();
}

function teclas(e: KeyboardEvent) {
  if (e.key === 'ArrowLeft') ir(atual.value - 1);
  else if (e.key === 'ArrowRight') ir(atual.value + 1);
  else return;
  e.preventDefault();
}

function comecarArrasto(e: PointerEvent) {
  if (e.button !== 0) return;
  const carta = (e.currentTarget as HTMLElement).querySelector('[data-carta]');
  arrasto.value = {x0: e.clientX, largura: carta?.getBoundingClientRect().width || 1, fracao: 0};
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar, {once: true});
  window.addEventListener('pointercancel', soltar, {once: true});
}
function mover(e: PointerEvent) {
  if (arrasto.value) arrasto.value.fracao = (arrasto.value.x0 - e.clientX) / arrasto.value.largura;
}
function soltar(e: PointerEvent) {
  window.removeEventListener('pointermove', mover);
  window.removeEventListener('pointerup', soltar);
  window.removeEventListener('pointercancel', soltar);
  const a = arrasto.value;
  arrasto.value = null;
  if (!a) return;
  if (Math.abs(a.x0 - e.clientX) > TOQUE_PX)
    return void ir(destinoDoArrasto(atual.value, a.fracao, total.value));
  // Toque sem arrasto numa foto de trás: ela vem para a frente.
  const tocada = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-carta]');
  if (e.type === 'pointerup' && tocada) ir(Number(tocada.dataset.carta));
}
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', mover);
  window.removeEventListener('pointerup', soltar);
  window.removeEventListener('pointercancel', soltar);
});

const fotoAtual = computed(() => props.fotos[atual.value]!);
</script>

<template>
  <!-- pt-6: mesma altura de um monte, para a grade ficar alinhada. -->
  <FotoPortfolio
    v-if="total === 1"
    class="pt-6"
    :src="capa.src"
    :titulo="capa.titulo"
    :descricao="capa.descricao"
  />
  <Dialog v-else v-model:open="aberto">
    <figure class="m-0 flex flex-col gap-3">
      <DialogTrigger as-child>
        <button
          type="button"
          class="group relative grid rounded-xl pt-6"
          :aria-label="`${capa.titulo}: ver as ${total} fotos`"
        >
          <img
            v-for="(f, i) in fotos.slice(0, 3).reverse()"
            :key="f.id"
            :src="f.src"
            alt=""
            width="960"
            height="1200"
            loading="lazy"
            class="carta-monte col-start-1 row-start-1 aspect-4/5 w-full rounded-xl bg-muted object-cover ring-1 ring-border"
            :style="{'--nivel': Math.min(total, 3) - 1 - i}"
          />
          <Badge variant="contagem" class="absolute right-3 bottom-3"
            ><GalleryHorizontalEnd aria-hidden="true" />{{ total }} fotos</Badge
          >
        </button>
      </DialogTrigger>
      <figcaption class="flex flex-col gap-0.5">
        <span class="font-medium">{{ capa.titulo }}</span>
        <span v-if="capa.descricao" class="text-supporting text-muted-foreground">{{ capa.descricao }}</span>
      </figcaption>
    </figure>

    <DialogContent variant="galeria" @keydown="teclas">
      <div class="flex flex-col gap-1 px-6 pt-6 pr-20">
        <DialogTitle class="font-heading text-heading-3">{{ capa.titulo }}</DialogTitle>
        <DialogDescription v-if="capa.descricao">{{ capa.descricao }}</DialogDescription>
      </div>

      <div
        class="grid min-h-0 flex-1 touch-pan-y place-items-center overflow-hidden select-none"
        :style="{perspective: `${PERSPECTIVA_PX}px`}"
        :data-arrastando="arrasto ? '' : undefined"
        aria-roledescription="carrossel"
        :aria-label="`Fotos de ${capa.titulo}`"
        @pointerdown="comecarArrasto"
      >
        <div
          v-for="(f, i) in fotos"
          :key="f.id"
          :data-carta="i"
          class="carta-leque relative col-start-1 row-start-1 cursor-grab overflow-hidden rounded-xl bg-muted shadow-lg ring-1 ring-border"
          :class="{'cursor-default': i === atual}"
          :style="estilo(i).pos"
          :aria-hidden="i !== atual"
        >
          <img
            :src="f.src"
            :alt="`${f.titulo}, foto ${i + 1} de ${total}`"
            width="960"
            height="1200"
            draggable="false"
            decoding="async"
            class="size-full object-cover"
          />
          <span
            aria-hidden="true"
            class="sombra-leque pointer-events-none absolute inset-0 bg-background"
            :style="{opacity: estilo(i).sombra}"
          />
        </div>
      </div>

      <div class="flex items-center justify-center gap-4 px-6 pt-4 pb-8">
        <Button ref="anterior" variant="secondary" size="icon" :disabled="atual === 0" @click="ir(atual - 1)">
          <ChevronLeft aria-hidden="true" /><span class="sr-only">Foto anterior</span>
        </Button>
        <p class="min-w-16 text-center tabular-nums" aria-live="polite">
          <span class="sr-only">{{ fotoAtual.titulo }}, foto </span>{{ atual + 1
          }}<span aria-hidden="true"> / </span><span class="sr-only"> de </span>{{ total }}
        </p>
        <Button
          ref="proxima"
          variant="secondary"
          size="icon"
          :disabled="atual === total - 1"
          @click="ir(atual + 1)"
        >
          <ChevronRight aria-hidden="true" /><span class="sr-only">Próxima foto</span>
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
