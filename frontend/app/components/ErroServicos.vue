<script setup lang="ts">
defineEmits<{tentar: []}>();
</script>

<template>
  <Alert variant="warning">
    <AlertTitle>Não foi possível carregar os serviços</AlertTitle>
    <AlertDescription>
      <p>Confira sua conexão e tente de novo.</p>
      <Button variant="secondary" class="mt-3" @click="$emit('tentar')">Tentar de novo</Button>
    </AlertDescription>
  </Alert>
</template>
