<script setup lang="ts">
useSeoMeta({title: 'Política de privacidade'});
const texto = useTextoPrivacidade();
</script>

<template>
  <TextoLegal :titulo="texto.titulo" :atualizado="texto.atualizado" :secoes="texto.secoes" />
</template>
