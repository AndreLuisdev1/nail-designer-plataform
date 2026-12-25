<script setup lang="ts">
import type {ButtonVariants} from '@/components/ui/button';

// Botão que só confirma depois de segurado até encher (dedo, mouse, Enter ou espaço). Soltar antes esvazia rápido
// e nada acontece. O rótulo vem de quem usa e começa com "Segure para…", para o gesto estar escrito no botão.
defineProps<{size?: ButtonVariants['size']}>();
const emit = defineEmits<{confirmar: []}>();

const VOLTA = -5; // soltar esvazia cinco vezes mais rápido do que encheu

const preenchimento = useTemplateRef('preenchimento');
let animacao: Animation | undefined;

function segurar(botao: HTMLElement) {
  if (botao.matches(':disabled, [aria-busy=true]') || !preenchimento.value) return;
  if (!animacao) {
    animacao = preenchimento.value.animate([{scale: '0 1'}, {scale: '1 1'}], {
      duration: duracao(botao, '--duration-hold'),
      fill: 'both',
    });
    animacao.onfinish = () => {
      if (animacao!.playbackRate < 0) return;
      soltar();
      emit('confirmar');
    };
  }
  // Segurar de novo no meio da volta retoma de onde o preenchimento está.
  animacao.playbackRate = 1;
  animacao.play();
}

function soltar() {
  if (!animacao || animacao.playbackRate < 0) return;
  // Toque curto demais para ter saído do zero: não há o que esvaziar, só não pode seguir enchendo.
  if (!animacao.currentTime) return animacao.cancel();
  animacao.playbackRate = VOLTA;
  animacao.play();
}

function apertou(e: PointerEvent) {
  if (e.button !== 0 || !e.isPrimary) return;
  const botao = e.currentTarget as HTMLElement;
  // No toque o navegador prende o ponteiro ao botão; solto, escorregar para fora dispara pointerleave e desiste.
  if (botao.hasPointerCapture(e.pointerId)) botao.releasePointerCapture(e.pointerId);
  segurar(botao);
}

function tecla(e: KeyboardEvent) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault(); // sem isto o navegador dispara um clique
  if (e.type === 'keyup') soltar();
  else if (!e.repeat) segurar(e.currentTarget as HTMLElement);
}

// Leitor de tela e controle por voz acionam o botão sem ponteiro nem tecla, e não têm como segurar: vale na hora.
function clicou(e: MouseEvent) {
  if (e.detail === 0 && !(e.currentTarget as HTMLElement).matches('[aria-busy=true]')) emit('confirmar');
}

onBeforeUnmount(() => animacao?.cancel());
</script>

<template>
  <Button
    type="button"
    variant="segurar"
    :size="size"
    @pointerdown="apertou"
    @pointerup="soltar"
    @pointerleave="soltar"
    @pointercancel="soltar"
    @contextmenu.prevent
    @keydown="tecla"
    @keyup="tecla"
    @blur="soltar"
    @click="clicou"
  >
    <span ref="preenchimento" aria-hidden="true" class="absolute inset-0 -z-10 origin-left scale-x-0 bg-primary-active" />
    <slot />
  </Button>
</template>
