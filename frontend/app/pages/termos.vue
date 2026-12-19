<script setup lang="ts">
useSeoMeta({title: 'Termos de uso'});
const texto = useTextoTermos();
</script>

<template>
  <TextoLegal :titulo="texto.titulo" :atualizado="texto.atualizado" :secoes="texto.secoes" />
</template>
