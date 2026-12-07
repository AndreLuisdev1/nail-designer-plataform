<script setup lang="ts">
import {deslocarCentro, retanguloDeRecorte, SAIDA, ZOOM_MAX} from './lib/recorte';

// Recorte 4:5 no navegador: arrastar muda a posição, o controle de zoom aproxima. Sai um arquivo pronto (WebP; JPEG onde
// o navegador não gera WebP), já com no máximo 960 x 1200. A imagem original não sobe.
const props = defineProps<{arquivo: File}>();
const emit = defineEmits<{pronto: [blob: Blob]; cancelar: []}>();

const PREVIA = {largura: 480, altura: 600};
const PASSO_TECLA = 20; // pixels da tela por toque de seta

const tela = useTemplateRef<HTMLCanvasElement>('tela');
const imagem = shallowRef<HTMLImageElement | null>(null);
const erro = ref('');
const zoom = ref([1]);
const centro = reactive({x: 0, y: 0});
const gerando = ref(false);

onMounted(() => {
  const leitor = new FileReader();
  leitor.onerror = () => (erro.value = 'Não deu para abrir essa imagem. Tente outra foto.');
  leitor.onload = () => {
    const img = new Image();
    img.onerror = () => (erro.value = 'Esse arquivo não é uma imagem que o site consiga abrir. Use uma foto JPG, PNG ou WebP.');
    img.onload = () => {
      centro.x = img.naturalWidth / 2;
      centro.y = img.naturalHeight / 2;
      imagem.value = img;
    };
    img.src = String(leitor.result);
  };
  leitor.readAsDataURL(props.arquivo);
});

const retangulo = computed(() => {
  const img = imagem.value;
  if (!img) return null;
  return retanguloDeRecorte({largura: img.naturalWidth, altura: img.naturalHeight, zoom: zoom.value[0] ?? 1, cx: centro.x, cy: centro.y});
});

function desenhar(canvas: HTMLCanvasElement, r: {x: number; y: number; w: number; h: number}, w: number, h: number) {
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx || !imagem.value) return;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagem.value, r.x, r.y, r.w, r.h, 0, 0, w, h);
}

watchEffect(() => {
  if (tela.value && retangulo.value) desenhar(tela.value, retangulo.value, PREVIA.largura, PREVIA.altura);
});

// Arrastar: o ponteiro fica preso ao quadro enquanto durar o gesto (mouse e toque).
let ultimo: {x: number; y: number} | null = null;
function mover(dx: number, dy: number) {
  const r = retangulo.value;
  const quadro = tela.value?.getBoundingClientRect();
  if (!r || !quadro) return;
  centro.x = deslocarCentro(centro.x, dx, r.w, quadro.width);
  centro.y = deslocarCentro(centro.y, dy, r.h, quadro.height);
  // Guarda o centro já limitado, para o arrasto não "acumular" para fora da imagem.
  const l = retanguloDeRecorte({largura: imagem.value!.naturalWidth, altura: imagem.value!.naturalHeight, zoom: zoom.value[0] ?? 1, cx: centro.x, cy: centro.y});
  centro.x = l.x + l.w / 2;
  centro.y = l.y + l.h / 2;
}
function aoApertar(e: PointerEvent) {
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  ultimo = {x: e.clientX, y: e.clientY};
}
function aoArrastar(e: PointerEvent) {
  if (!ultimo) return;
  mover(e.clientX - ultimo.x, e.clientY - ultimo.y);
  ultimo = {x: e.clientX, y: e.clientY};
}
const aoSoltar = () => (ultimo = null);
function aoTeclar(e: KeyboardEvent) {
  const d: Record<string, [number, number]> = {
    ArrowLeft: [PASSO_TECLA, 0],
    ArrowRight: [-PASSO_TECLA, 0],
    ArrowUp: [0, PASSO_TECLA],
    ArrowDown: [0, -PASSO_TECLA],
  };
  const m = d[e.key];
  if (!m) return;
  e.preventDefault();
  mover(m[0], m[1]);
}

async function confirmar() {
  const r = retangulo.value;
  if (!r || gerando.value) return;
  gerando.value = true;
  erro.value = '';
  const saida = document.createElement('canvas');
  desenhar(saida, r, SAIDA.largura, SAIDA.altura);
  // O navegador que não sabe gerar WebP devolve PNG: nesse caso pede JPEG (o bucket aceita os dois).
  let blob = await new Promise<Blob | null>((ok) => saida.toBlob(ok, 'image/webp', 0.85));
  if (blob?.type !== 'image/webp') blob = await new Promise<Blob | null>((ok) => saida.toBlob(ok, 'image/jpeg', 0.88));
  gerando.value = false;
  if (!blob) erro.value = 'Não deu para preparar a foto. Tente outra imagem.';
  else emit('pronto', blob);
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <Alert v-if="erro" variant="warning" role="alert"><AlertDescription>{{ erro }}</AlertDescription></Alert>
    <div v-else-if="!imagem" aria-busy="true"><span class="sr-only">Abrindo a foto…</span><Skeleton class="mx-auto aspect-4/5 w-full max-w-xs rounded-xl" /></div>
    <template v-else>
      <p class="text-supporting text-muted-foreground">
        Arraste a foto para escolher o enquadramento. Com o teclado, use as setas.
      </p>
      <canvas
        ref="tela"
        tabindex="0"
        role="img"
        aria-label="Prévia do recorte da foto"
        class="mx-auto aspect-4/5 w-full max-w-xs cursor-grab touch-none rounded-xl bg-muted ring-1 ring-border focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        @pointerdown="aoApertar"
        @pointermove="aoArrastar"
        @pointerup="aoSoltar"
        @pointercancel="aoSoltar"
        @keydown="aoTeclar"
      />
      <div class="mx-auto flex w-full max-w-xs flex-col gap-2">
        <Label for="zoom-recorte">Aproximar</Label>
        <Slider id="zoom-recorte" v-model="zoom" :min="1" :max="ZOOM_MAX" :step="0.05" rotulo="Aproximar" />
      </div>
    </template>
    <div class="flex flex-wrap gap-3">
      <Button type="button" :disabled="!imagem || gerando" :aria-busy="gerando" @click="confirmar">Usar este recorte</Button>
      <Button type="button" variant="secondary" @click="emit('cancelar')">Cancelar</Button>
    </div>
  </div>
</template>
