<script setup lang="ts">
import {partesDoTitulo} from '@/features/portfolio/lib/portfolio';

/** Título de trabalho do portfólio: o trecho entre asteriscos sai na fonte de destaque (Fraunces itálica). */
const props = defineProps<{titulo: string}>();
const partes = computed(() => partesDoTitulo(props.titulo));
</script>

<template>
  <template v-for="(p, i) in partes" :key="i">
    <em v-if="p.destaque" class="font-accent font-normal text-display-accent">{{ p.texto }}</em>
    <template v-else>{{ p.texto }}</template>
  </template>
</template>
