<script setup lang="ts">
import {linkWhatsApp} from '@/data/marca';
</script>

<template>
  <p>
    Nenhum serviço disponível no momento.
    <a :href="linkWhatsApp" class="link text-link hover:text-link-hover">Fale com a Rachel</a>.
  </p>
</template>
