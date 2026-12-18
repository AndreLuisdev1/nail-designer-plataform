<script setup lang="ts">
import {tituloSemMarcas} from '@/features/portfolio/lib/portfolio';

/** Foto do portfólio já recortada em 4:5 (960 x 1200). */
defineProps<{src: string; titulo: string; descricao?: string | null}>();
</script>

<template>
  <figure class="m-0 flex flex-col gap-3">
    <img
      v-inclinar
      :src="src"
      :alt="tituloSemMarcas(titulo)"
      width="960"
      height="1200"
      loading="lazy"
      class="inclinavel aspect-4/5 w-full rounded-xl bg-muted object-cover ring-1 ring-border"
    />
    <figcaption class="flex flex-col gap-0.5">
      <span class="font-medium"><TituloTrabalho :titulo="titulo" /></span>
      <span v-if="descricao" class="text-supporting text-muted-foreground">{{ descricao }}</span>
    </figcaption>
  </figure>
</template>
