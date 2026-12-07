<script setup lang="ts">
/** Faixa de página com largura máxima e margem lateral de 16 px (24 px a partir de 768 px). */
const {
  fundo = 'pagina',
  label,
  compacta = false,
  holofote = false,
} = defineProps<{
  fundo?: 'pagina' | 'marca' | 'superficie';
  label?: string;
  compacta?: boolean;
  /** Brilho dourado que segue o mouse (só a abertura da home). */
  holofote?: boolean;
}>();
const fundos = {pagina: 'bg-background', marca: 'bg-brand', superficie: 'bg-surface'};
</script>

<template>
  <section :aria-labelledby="label" :class="['w-full', fundos[fundo], holofote && 'relative isolate']">
    <div v-if="holofote" v-holofote aria-hidden="true" class="holofote" />
    <div
      :class="[
        'mx-auto flex w-full max-w-page flex-col gap-8 px-4 md:px-6',
        compacta ? 'py-10 lg:py-12' : 'py-16 lg:py-24',
      ]"
    >
      <slot />
    </div>
  </section>
</template>
