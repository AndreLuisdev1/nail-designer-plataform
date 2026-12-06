<script setup lang="ts">
const {assunto = 'os serviços'} = defineProps<{assunto?: string}>();
defineEmits<{tentar: []}>();
</script>

<template>
  <Alert variant="warning">
    <AlertTitle>Não foi possível carregar {{ assunto }}</AlertTitle>
    <AlertDescription>
      <p>Confira sua conexão e tente de novo.</p>
      <Button variant="secondary" class="mt-3" @click="$emit('tentar')">Tentar de novo</Button>
    </AlertDescription>
  </Alert>
</template>
