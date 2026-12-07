<script setup lang="ts">
const {contato} = useContato();
</script>

<template>
  <p>
    Nenhum serviço disponível no momento.
    <a :href="contato.linkWhatsApp" class="link text-link hover:text-link-hover">Fale com a Rachel</a>.
  </p>
</template>
