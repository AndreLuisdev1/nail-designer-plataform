<script setup lang="ts">
import {trabalhos} from '@/data/portfolio';

const {itens, erro, carregar, url} = usePortfolio();

useSeoMeta({title: 'Portfólio', description: 'Trabalhos de alongamento, esmaltação em gel e nail art.'});
</script>

<template>
  <Faixa label="portfolio-titulo">
    <div class="flex flex-col gap-4">
      <h1 id="portfolio-titulo">Portfólio</h1>
      <p class="text-large text-muted-foreground">Alongamentos, esmaltações e nail art feitos pela Rachel.</p>
    </div>
    <div v-if="erro" class="flex flex-col items-start gap-3">
      <p>Não deu para carregar as fotos agora.</p>
      <Button variant="secondary" @click="carregar">Tentar de novo</Button>
    </div>
    <div v-else-if="!itens" aria-busy="true" class="grid gap-6 xs:grid-cols-2 md:grid-cols-3">
      <span class="sr-only">Carregando…</span>
      <Skeleton v-for="n in 3" :key="n" class="aspect-4/5 rounded-xl" />
    </div>
    <div v-else-if="itens.length" class="grid gap-6 xs:grid-cols-2 md:grid-cols-3">
      <FotoPortfolio v-for="i in itens" :key="i.id" :src="url(i.imagem_path)" :titulo="i.titulo" :descricao="i.descricao" />
    </div>
    <Alert v-if="itens && !itens.length" variant="warning" role="note">
      <AlertTitle>Fotos em tratamento</AlertTitle>
      <AlertDescription>
        Enquanto as fotos reais não chegam, os espaços abaixo mostram como a galeria vai ficar. Títulos e
        categorias são exemplos.
      </AlertDescription>
    </Alert>
    <div v-if="itens && !itens.length" class="grid gap-6 xs:grid-cols-2 md:grid-cols-3">
      <FotoExemplo
        v-for="t in trabalhos"
        :key="t.id"
        :titulo="t.titulo"
        :detalhe="[t.categoria, t.formato].filter(Boolean).join(' · ')"
      />
    </div>
    <div class="flex flex-wrap gap-3">
      <Button v-magnetico size="lg" as-child><NuxtLink to="/agendar">Agendar horário</NuxtLink></Button>
      <Button variant="secondary" size="lg" as-child>
        <NuxtLink to="/servicos">Serviços e valores</NuxtLink>
      </Button>
    </div>
  </Faixa>
</template>
