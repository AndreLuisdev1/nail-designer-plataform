<script setup lang="ts">
useSeoMeta({title: 'Página não encontrada'});
</script>

<template>
  <NuxtLayout>
    <Faixa label="nao-encontrada">
      <div class="flex max-w-reading flex-col gap-4">
        <h1 id="nao-encontrada">Página não encontrada</h1>
        <p class="text-muted-foreground">
          O endereço pode ter mudado ou estar digitado errado. Que tal ver os horários livres?
        </p>
        <div class="flex flex-wrap gap-3">
          <Button size="lg" as-child><NuxtLink to="/agendar">Agendar horário</NuxtLink></Button>
          <Button variant="secondary" size="lg" as-child><NuxtLink to="/">Ir para o início</NuxtLink></Button>
        </div>
      </div>
    </Faixa>
  </NuxtLayout>
</template>
