<script setup lang="ts">
defineProps<{ativo: boolean}>();
</script>

<template>
  <!-- Fica sempre no DOM: região ao vivo criada junto com o texto não é anunciada. -->
  <span role="status" class="sr-only">{{ ativo ? 'Enviando…' : '' }}</span>
</template>
