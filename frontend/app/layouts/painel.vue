<script setup lang="ts">
import {marca} from '@/data/marca';
import EntrarPainel from '@/features/painel/EntrarPainel.vue';

useHead({titleTemplate: (titulo) => (titulo ? `${titulo} · Painel` : `Painel · ${marca.nome}`)});
// Painel privado: fora dos buscadores e do menu do site.
useSeoMeta({robots: 'noindex, nofollow'});

const {estado, iniciar, sair} = usePainel();
onMounted(iniciar);

const rotas = [
  {to: '/painel', nome: 'Agenda'},
  {to: '/painel/marcar', nome: 'Marcar'},
  {to: '/painel/servicos', nome: 'Serviços'},
  {to: '/painel/horarios', nome: 'Horários'},
  {to: '/painel/clientes', nome: 'Clientes'},
  {to: '/painel/avaliacoes', nome: 'Avaliações'},
];
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <ClientOnly>
      <nav v-if="estado === 'pronto'" aria-label="Painel" class="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <Button v-for="r in rotas" :key="r.to" as-child variant="ghost">
          <NuxtLink :to="r.to">{{ r.nome }}</NuxtLink>
        </Button>
        <Button variant="secondary" class="ml-auto" @click="sair">Sair</Button>
      </nav>
      <main id="conteudo" tabindex="-1" class="flex-1">
        <slot v-if="estado === 'pronto'" />
        <EntrarPainel v-else />
      </main>
      <template #fallback><span class="sr-only">Carregando…</span><Skeleton class="m-4 h-64" /></template>
    </ClientOnly>
  </div>
</template>
