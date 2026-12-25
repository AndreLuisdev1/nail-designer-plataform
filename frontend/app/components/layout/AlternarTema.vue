<script setup lang="ts">
import type {HTMLAttributes} from 'vue';
import {Button} from '@/components/ui/button';

// Botão de tema do site e do painel: redondo no topo, em linha com rótulo no menu do celular (noMenu).
const props = defineProps<{noMenu?: boolean; class?: HTMLAttributes['class']}>();

const {escuro, alternar} = useTema();
const animar = ref(false);
const mascara = useId();

function clicar(evento: MouseEvent) {
  animar.value = evento.detail > 0; // teclado e leitor de tela: troca seca
  alternar(evento);
}
</script>

<template>
  <component
    :is="noMenu ? 'button' : Button"
    :variant="noMenu ? undefined : 'tema'"
    :size="noMenu ? undefined : 'icon'"
    type="button"
    data-alternar-tema
    :data-animar="animar || undefined"
    :aria-label="noMenu ? undefined : 'Modo escuro'"
    :aria-pressed="escuro"
    :class="[noMenu && 'flex h-12 w-full items-center gap-3 rounded-md px-4 text-nav-foreground hover:bg-secondary-hover', props.class]"
    @click="clicar"
  >
    <span data-icone-tema class="flex">
      <svg viewBox="0 0 24 24" class="icone-tema size-5" fill="currentColor" aria-hidden="true">
        <mask :id="mascara">
          <rect width="24" height="24" fill="white" />
          <circle class="mordida" cx="17" cy="8" r="8" fill="black" />
        </mask>
        <g :mask="`url(#${mascara})`"><circle class="disco" cx="12" cy="12" r="10" /></g>
        <path class="raios" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2M4.6 4.6 6 6M18 18l1.4 1.4M19.4 4.6 18 6M6 18l-1.4 1.4" />
        <path class="brilho" d="M18 4.5q.4 3.1 3.5 3.5-3.1.4-3.5 3.5-.4-3.1-3.5-3.5 3.1-.4 3.5-3.5Z" />
      </svg>
    </span>
    <template v-if="noMenu">Modo escuro</template>
  </component>
</template>
