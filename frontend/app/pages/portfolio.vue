<script setup lang="ts">
import {fotosPrevia} from '@/data/portfolio';
import {agruparPorTrabalho} from '@/features/portfolio/lib/portfolio';

const {itens, erro, url} = usePortfolio();
// Sem fotos no painel (ou sem conseguir lê-las), a prévia ocupa o lugar.
const semFotos = computed(() => erro.value || itens.value?.length === 0);
// Fotos do mesmo trabalho ficam num monte só, que abre em leque.
const trabalhos = computed(() =>
  agruparPorTrabalho((itens.value ?? []).map((i) => ({...i, src: url(i.imagem_path)}))),
);
const trabalhosPrevia = agruparPorTrabalho(fotosPrevia);

useSeoMeta({title: 'Portfólio', description: 'Trabalhos de alongamento, esmaltação em gel e nail art.'});
</script>

<template>
  <Faixa label="portfolio-titulo">
    <div class="flex flex-col gap-4">
      <h1 id="portfolio-titulo">Portfólio</h1>
      <p class="text-large text-muted-foreground">Alongamentos, esmaltações e nail art feitos pela Rachel.</p>
    </div>
    <div v-if="!itens && !erro" aria-busy="true" class="grid gap-6 xs:grid-cols-2 md:grid-cols-3">
      <span class="sr-only">Carregando…</span>
      <Skeleton v-for="n in 3" :key="n" class="aspect-4/5 rounded-xl" />
    </div>
    <div v-else-if="itens?.length" class="grid gap-6 xs:grid-cols-2 md:grid-cols-3">
      <TrabalhoPortfolio v-for="t in trabalhos" :key="t[0]!.trabalho" :fotos="t" />
    </div>
    <Alert v-if="semFotos" variant="warning" role="note">
      <AlertTitle>Prévia do portfólio</AlertTitle>
      <AlertDescription>
        As fotos abaixo são trabalhos reais da Rachel, juntas por trabalho. Os títulos são provisórios até cada
        trabalho ganhar a descrição certa.
      </AlertDescription>
    </Alert>
    <div v-if="semFotos" class="grid gap-6 xs:grid-cols-2 md:grid-cols-3">
      <TrabalhoPortfolio v-for="t in trabalhosPrevia" :key="t[0]!.trabalho" :fotos="t" />
    </div>
    <div class="flex flex-wrap gap-3">
      <Button v-magnetico size="lg" as-child><NuxtLink to="/agendar">Agendar horário</NuxtLink></Button>
      <Button variant="secondary" size="lg" as-child>
        <NuxtLink to="/servicos">Serviços e valores</NuxtLink>
      </Button>
    </div>
  </Faixa>
</template>
