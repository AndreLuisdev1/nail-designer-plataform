<script setup lang="ts">
const {contato} = useContato();
</script>

<template>
  <p>
    Não há horários livres agora.
    <a :href="contato.linkWhatsApp" class="link text-link hover:text-link-hover">Fale com a Rachel</a>.
  </p>
</template>
