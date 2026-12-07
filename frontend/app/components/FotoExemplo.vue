<script setup lang="ts">
import simbolo from '#marca/logo-simbolo.svg';
import simboloOuro from '#marca/logo-simbolo-ouro.svg';

/** Espaço de foto enquanto as imagens reais do portfólio estão em tratamento. Rotulado como exemplo. */
defineProps<{titulo: string; detalhe?: string}>();
</script>

<template>
  <figure class="m-0 flex flex-col gap-3">
    <div
      v-inclinar
      class="inclinavel flex aspect-4/5 flex-col items-center justify-center gap-3 overflow-hidden rounded-xl bg-muted ring-1 ring-border"
    >
      <img :src="simbolo" alt="" width="40" height="40" class="opacity-60 dark:hidden" />
      <img :src="simboloOuro" alt="" width="40" height="40" class="hidden opacity-60 dark:block" />
      <span class="text-supporting text-muted-foreground">Foto de exemplo</span>
    </div>
    <figcaption class="flex flex-col gap-0.5">
      <span class="font-medium">{{ titulo }}</span>
      <span v-if="detalhe" class="text-supporting text-muted-foreground">{{ detalhe }}</span>
    </figcaption>
  </figure>
</template>
