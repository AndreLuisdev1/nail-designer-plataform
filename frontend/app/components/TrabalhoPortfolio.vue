<script setup lang="ts">
import {ChevronLeft, ChevronRight} from '@lucide/vue';
import {destinoDoArrasto, posicaoNoLeque} from '@/features/portfolio/lib/leque';
import {tituloSemMarcas} from '@/features/portfolio/lib/portfolio';

/**
 * Um trabalho do portfólio (as fotos da mesma unha), numa linha só: as fotos em leque, a da frente nítida no meio
 * e as outras girando para trás dos dois lados, desfocadas. Troca pelas setas, pelo teclado (com o leque em foco),
 * tocando uma foto de trás ou arrastando para o lado; o leque segue o dedo.
 */
type Foto = {id: string; src: string; titulo: string; descricao?: string | null};
const props = defineProps<{fotos: Foto[]}>();

const PERSPECTIVA_PX = 1200;
/** Arrasto mínimo (px) para não contar como toque numa foto. */
const TOQUE_PX = 6;

const capa = computed(() => props.fotos[0]!);
const nome = computed(() => tituloSemMarcas(capa.value.titulo));
const total = computed(() => props.fotos.length);
const atual = ref(0);
const arrasto = ref<{x0: number; largura: number; fracao: number} | null>(null);

const estilo = (i: number) => posicaoNoLeque(i - atual.value - (arrasto.value?.fracao ?? 0));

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
  if (e.button !== 0 || total.value < 2) return;
  const carta = (e.currentTarget as HTMLElement).querySelector('[data-carta]');
  arrasto.value = {x0: e.clientX, largura: carta?.getBoundingClientRect().width || 1, fracao: 0};
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar, {once: true});
  window.addEventListener('pointercancel', soltar, {once: true});
}
function mover(e: PointerEvent) {
  if (arrasto.value) arrasto.value.fracao = (arrasto.value.x0 - e.clientX) / arrasto.value.largura;
}
function parar() {
  window.removeEventListener('pointermove', mover);
  window.removeEventListener('pointerup', soltar);
  window.removeEventListener('pointercancel', soltar);
}
function soltar(e: PointerEvent) {
  parar();
  const a = arrasto.value;
  arrasto.value = null;
  if (!a) return;
  if (Math.abs(a.x0 - e.clientX) > TOQUE_PX)
    return void ir(destinoDoArrasto(atual.value, a.fracao, total.value));
  // Toque sem arrasto numa foto de trás: ela vem para a frente.
  const tocada = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-carta]');
  if (e.type === 'pointerup' && tocada) ir(Number(tocada.dataset.carta));
}
onBeforeUnmount(parar);

const fotoAtual = computed(() => props.fotos[atual.value]!);
</script>

<template>
  <section class="flex flex-col gap-4" :aria-label="nome">
    <div class="flex flex-col gap-0.5 text-center">
      <h2><TituloTrabalho :titulo="capa.titulo" dourado /></h2>
      <p v-if="capa.descricao" class="text-supporting text-muted-foreground">{{ capa.descricao }}</p>
    </div>

    <div
      class="grid touch-pan-y place-items-center overflow-hidden py-6 select-none"
      :style="{perspective: `${PERSPECTIVA_PX}px`}"
      :data-arrastando="arrasto ? '' : undefined"
      role="group"
      aria-roledescription="carrossel"
      :aria-label="`Fotos de ${nome}`"
      :tabindex="total > 1 ? 0 : undefined"
      @pointerdown="comecarArrasto"
      @keydown="teclas"
    >
      <div
        v-for="(f, i) in fotos"
        :key="f.id"
        :data-carta="i"
        class="carta-leque relative col-start-1 row-start-1 overflow-hidden rounded-xl bg-muted shadow-lg ring-1 ring-border"
        :class="{'cursor-grab': i !== atual}"
        :style="{transform: estilo(i).transform, opacity: estilo(i).opacity, zIndex: estilo(i).zIndex}"
        :aria-hidden="i !== atual"
      >
        <img
          :src="f.src"
          :alt="
            total > 1 ? `${tituloSemMarcas(f.titulo)}, foto ${i + 1} de ${total}` : tituloSemMarcas(f.titulo)
          "
          width="960"
          height="1200"
          loading="lazy"
          draggable="false"
          class="size-full object-cover"
        />
        <!-- Cópia desfocada por cima: o desfoque é fixo e só a opacidade muda, então a troca fica no compositor. -->
        <img
          v-if="total > 1"
          :src="f.src"
          alt=""
          aria-hidden="true"
          loading="lazy"
          draggable="false"
          class="sombra-leque pointer-events-none absolute inset-0 size-full scale-110 object-cover blur-md"
          :style="{opacity: estilo(i).desfoque}"
        />
        <span
          aria-hidden="true"
          class="sombra-leque pointer-events-none absolute inset-0 bg-background"
          :style="{opacity: estilo(i).sombra}"
        />
      </div>
    </div>

    <div v-if="total > 1" class="flex items-center justify-center gap-4">
      <Button ref="anterior" variant="secondary" size="icon" :disabled="atual === 0" @click="ir(atual - 1)">
        <ChevronLeft aria-hidden="true" /><span class="sr-only">Foto anterior de {{ nome }}</span>
      </Button>
      <p class="min-w-16 text-center tabular-nums" aria-live="polite">
        <span class="sr-only"
          >{{ tituloSemMarcas(fotoAtual.titulo) }}, foto {{ atual + 1 }} de {{ total }}</span
        >
        <span aria-hidden="true">{{ atual + 1 }} / {{ total }}</span>
      </p>
      <Button
        ref="proxima"
        variant="secondary"
        size="icon"
        :disabled="atual === total - 1"
        @click="ir(atual + 1)"
      >
        <ChevronRight aria-hidden="true" /><span class="sr-only">Próxima foto de {{ nome }}</span>
      </Button>
    </div>
  </section>
</template>
