<script setup lang="ts">
import {partesDoTitulo} from '@/features/portfolio/lib/portfolio';

/**
 * Título de trabalho do portfólio: o trecho entre asteriscos sai na fonte de destaque (Fraunces itálica).
 * O destaque é sempre dourado. Em texto grande (`grande`, o título da linha), o dourado de título da marca; em texto
 * pequeno (legendas do início), o dourado de texto, mais fechado, porque o de título não passa de 2,7:1 ali.
 */
const props = defineProps<{titulo: string; grande?: boolean}>();
const partes = computed(() => partesDoTitulo(props.titulo));
</script>

<template>
  <template v-for="(p, i) in partes" :key="i">
    <em
      v-if="p.destaque"
      class="font-accent font-normal"
      :class="grande ? 'text-display-accent' : 'text-accent-text'"
      >{{ p.texto }}</em
    >
    <template v-else>{{ p.texto }}</template>
  </template>
</template>
