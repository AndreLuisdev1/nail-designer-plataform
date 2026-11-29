<script setup lang="ts">
import {trabalhos} from '@/data/portfolio';

useSeoMeta({title: 'Portfólio', description: 'Trabalhos de alongamento, esmaltação em gel e nail art.'});
</script>

<template>
  <Faixa label="portfolio-titulo">
    <div class="flex flex-col gap-4">
      <h1 id="portfolio-titulo">Portfólio</h1>
      <p class="text-large text-muted-foreground">Alongamentos, esmaltações e nail art feitos pela Rachel.</p>
    </div>
    <Alert variant="warning" role="note">
      <AlertTitle>Fotos em tratamento</AlertTitle>
      <AlertDescription>
        Enquanto as fotos reais não chegam, os espaços abaixo mostram como a galeria vai ficar. Títulos e
        categorias são exemplos.
      </AlertDescription>
    </Alert>
    <div class="grid gap-6 xs:grid-cols-2 md:grid-cols-3">
      <FotoExemplo
        v-for="t in trabalhos"
        :key="t.id"
        :titulo="t.titulo"
        :detalhe="[t.categoria, t.formato].filter(Boolean).join(' · ')"
      />
    </div>
    <div class="flex flex-wrap gap-3">
      <Button size="lg" as-child><NuxtLink to="/agendar">Agendar horário</NuxtLink></Button>
      <Button variant="secondary" size="lg" as-child>
        <NuxtLink to="/servicos">Serviços e valores</NuxtLink>
      </Button>
    </div>
  </Faixa>
</template>
