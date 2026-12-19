<script setup lang="ts">
import {ChevronLeft, ChevronRight} from '@lucide/vue';
import {
  comResistencia,
  destinoComInercia,
  molaParada,
  passoDaMola,
  posicaoNoLeque,
  type EstadoMola,
} from '@/features/portfolio/lib/leque';
import {tituloSemMarcas} from '@/features/portfolio/lib/portfolio';

/**
 * Um trabalho do portfólio (as fotos da mesma unha), numa linha só: as fotos em leque, a da frente nítida no meio
 * e as outras girando para trás dos dois lados, desfocadas. Troca pelas setas, pelo teclado (com o leque em foco),
 * tocando uma foto de trás ou arrastando para o lado.
 *
 * O movimento é uma mola (lib/leque.ts): uma posição só, contínua, de onde saem lugar, giro, profundidade e
 * desfoque de cada foto. O arrasto move essa posição com o dedo e, ao soltar, a mola parte com a velocidade do
 * dedo. Com movimento reduzido, a posição salta direto para a foto escolhida.
 */
type Foto = {id: string; src: string; titulo: string; descricao?: string | null};
const props = defineProps<{fotos: Foto[]}>();

const PERSPECTIVA_PX = 1200;
/** Arrasto mínimo (px) para não contar como toque numa foto. */
const TOQUE_PX = 6;
/** Janela (ms) das últimas amostras do dedo usada para medir a velocidade ao soltar. */
const JANELA_VELOCIDADE_MS = 100;

const capa = computed(() => props.fotos[0]!);
const nome = computed(() => tituloSemMarcas(capa.value.titulo));
const total = computed(() => props.fotos.length);
/** Foto escolhida (alvo da mola): contador, setas e leitor de tela. */
const atual = ref(0);
/** Onde o leque está agora, em fotos (fracionário no meio do movimento). */
const posicao = ref(0);

const estilo = (i: number) => posicaoNoLeque(i - posicao.value);

// ---------- mola ----------
let mola: EstadoMola = {pos: 0, vel: 0};
let quadro = 0;
let ultimoQuadro = 0;
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function passo(agora: number) {
  mola = passoDaMola(mola, atual.value, (agora - ultimoQuadro) / 1000);
  ultimoQuadro = agora;
  if (molaParada(mola, atual.value)) {
    mola = {pos: atual.value, vel: 0};
    quadro = 0;
  } else quadro = requestAnimationFrame(passo);
  posicao.value = mola.pos;
}
function soltarMola(vel = mola.vel) {
  mola = {pos: posicao.value, vel};
  if (reduzido()) {
    cancelAnimationFrame(quadro);
    quadro = 0;
    mola = {pos: atual.value, vel: 0};
    posicao.value = atual.value;
    return;
  }
  if (!quadro) {
    ultimoQuadro = performance.now();
    quadro = requestAnimationFrame(passo);
  }
}

// ---------- troca de foto ----------
const anterior = useTemplateRef<{$el: HTMLButtonElement}>('anterior');
const proxima = useTemplateRef<{$el: HTMLButtonElement}>('proxima');

async function ir(i: number, vel?: number) {
  atual.value = Math.max(0, Math.min(total.value - 1, i));
  soltarMola(vel);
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

// ---------- arrasto ----------
type Arrasto = {x0: number; pos0: number; largura: number; amostras: {t: number; x: number}[]};
let arrasto: Arrasto | null = null;

function comecarArrasto(e: PointerEvent) {
  if (e.button !== 0 || total.value < 2) return;
  const carta = (e.currentTarget as HTMLElement).querySelector('[data-carta]');
  // Pega o leque onde ele está, mesmo no meio do movimento: a mola para e o dedo assume.
  cancelAnimationFrame(quadro);
  quadro = 0;
  arrasto = {
    x0: e.clientX,
    pos0: posicao.value,
    largura: carta?.getBoundingClientRect().width || 1,
    amostras: [{t: e.timeStamp, x: e.clientX}],
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar, {once: true});
  window.addEventListener('pointercancel', soltar, {once: true});
}
function mover(e: PointerEvent) {
  if (!arrasto) return;
  arrasto.amostras.push({t: e.timeStamp, x: e.clientX});
  arrasto.amostras = arrasto.amostras.filter((a) => e.timeStamp - a.t <= JANELA_VELOCIDADE_MS);
  posicao.value = comResistencia(arrasto.pos0 + (arrasto.x0 - e.clientX) / arrasto.largura, total.value);
}
function parar() {
  window.removeEventListener('pointermove', mover);
  window.removeEventListener('pointerup', soltar);
  window.removeEventListener('pointercancel', soltar);
}
function soltar(e: PointerEvent) {
  parar();
  const a = arrasto;
  arrasto = null;
  if (!a) return;
  if (Math.abs(a.x0 - e.clientX) > TOQUE_PX) {
    // Velocidade do dedo nas últimas amostras, em fotos por segundo (para a esquerda = positivo).
    const [primeira, ultima] = [a.amostras[0]!, a.amostras.at(-1)!];
    const ms = ultima.t - primeira.t;
    const vel = ms > 0 ? ((primeira.x - ultima.x) / a.largura / ms) * 1000 : 0;
    return void ir(destinoComInercia(posicao.value, vel, total.value), vel);
  }
  // Toque sem arrasto: a mola volta ao alvo; numa foto de trás, ela vem para a frente.
  const tocada = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-carta]');
  ir(e.type === 'pointerup' && tocada ? Number(tocada.dataset.carta) : atual.value);
}
onBeforeUnmount(() => {
  parar();
  cancelAnimationFrame(quadro);
});

const fotoAtual = computed(() => props.fotos[atual.value]!);
</script>

<template>
  <section class="flex flex-col gap-4" :aria-label="nome">
    <div class="flex flex-col gap-0.5 text-center">
      <h2><TituloTrabalho :titulo="capa.titulo" grande /></h2>
      <p v-if="capa.descricao" class="text-supporting text-muted-foreground">{{ capa.descricao }}</p>
    </div>

    <div
      class="grid touch-pan-y place-items-center overflow-hidden py-6 select-none"
      :style="{perspective: `${PERSPECTIVA_PX}px`}"
      role="group"
      aria-roledescription="carrossel"
      :aria-label="`Fotos de ${nome}`"
      :tabindex="total > 1 ? 0 : undefined"
      @pointerdown="comecarArrasto"
      @keydown="teclas"
    >
      <!-- Espaço 3D de verdade (preserve-3d): quando uma foto passa pela outra, o navegador corta as duas na linha em
           que se cruzam, e a troca de quem fica na frente varre a foto aos poucos, em vez de saltar de uma vez. -->
      <div class="grid place-items-center transform-3d">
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
              total > 1
                ? `${tituloSemMarcas(f.titulo)}, foto ${i + 1} de ${total}`
                : tituloSemMarcas(f.titulo)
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
