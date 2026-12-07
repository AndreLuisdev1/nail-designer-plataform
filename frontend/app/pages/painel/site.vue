<script setup lang="ts">
import ContatoPainel from '@/features/painel/ContatoPainel.vue';
import PortfolioPainel from '@/features/painel/PortfolioPainel.vue';

definePageMeta({layout: 'painel'});
useSeoMeta({title: 'Site'});
const editandoFoto = ref(false);
</script>

<template>
  <div class="mx-auto flex w-full max-w-3xl flex-col gap-8 p-4 md:p-6">
    <h1>Site</h1>
    <PortfolioPainel v-model:aberto="editandoFoto" />
    <template v-if="!editandoFoto">
      <Separator />
      <ContatoPainel />
    </template>
  </div>
</template>
