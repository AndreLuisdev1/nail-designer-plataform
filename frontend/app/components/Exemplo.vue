<script setup lang="ts">
/** Selo obrigatório ao lado de todo dado fictício (DESIGN.md, seção 4). */
const {label = 'Exemplo'} = defineProps<{label?: string}>();
</script>

<template>
  <Badge variant="exemplo">{{ label }}</Badge>
</template>
