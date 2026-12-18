<script setup lang="ts">
import {partesDoTitulo} from '@/features/portfolio/lib/portfolio';

/**
 * Título de trabalho do portfólio: o trecho entre asteriscos sai na fonte de destaque (Fraunces itálica).
 * `dourado` pinta o destaque na cor de destaque da marca, que só tem contraste em texto grande (título da linha).
 */
const props = defineProps<{titulo: string; dourado?: boolean}>();
const partes = computed(() => partesDoTitulo(props.titulo));
</script>

<template>
  <template v-for="(p, i) in partes" :key="i">
    <em v-if="p.destaque" class="font-accent font-normal" :class="{'text-display-accent': dourado}">{{ p.texto }}</em>
    <template v-else>{{ p.texto }}</template>
  </template>
</template>
