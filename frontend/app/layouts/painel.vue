<script setup lang="ts">
import {CalendarDays, CalendarPlus, Clock, Images, Moon, Sparkles, Star, Sun, Users} from '@lucide/vue';
import simbolo from '#marca/logo-simbolo.svg';
import simboloOuro from '#marca/logo-simbolo-ouro.svg';
import {marca} from '@/data/marca';
import EntrarPainel from '@/features/painel/EntrarPainel.vue';

useHead({titleTemplate: (titulo) => (titulo ? `${titulo} · Painel` : `Painel · ${marca.nome}`)});
// Painel privado: fora dos buscadores e do menu do site.
useSeoMeta({robots: 'noindex, nofollow'});

const {estado, iniciar, sair} = usePainel();
const {escuro, alternar} = useTema();
onMounted(iniciar);

const rotas = [
  {to: '/painel', nome: 'Agenda', icone: CalendarDays},
  {to: '/painel/marcar', nome: 'Marcar', icone: CalendarPlus},
  {to: '/painel/servicos', nome: 'Serviços', icone: Sparkles},
  {to: '/painel/horarios', nome: 'Horários', icone: Clock},
  {to: '/painel/clientes', nome: 'Clientes', icone: Users},
  {to: '/painel/avaliacoes', nome: 'Avaliações', icone: Star},
  {to: '/painel/site', nome: 'Site', icone: Images},
];
const route = useRoute();
const ativa = (to: string) => route.path === to || route.path === `${to}/`;
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <ClientOnly>
      <template v-if="estado === 'pronto'">
        <header class="border-b border-border bg-nav">
          <div class="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-4 px-4 md:px-6">
            <p class="flex items-center gap-3 font-display text-heading-4">
              <img :src="simbolo" alt="" width="40" height="40" class="dark:hidden" />
              <img :src="simboloOuro" alt="" width="40" height="40" class="hidden dark:block" />
              Painel
            </p>
            <div class="flex items-center gap-2">
              <Button variant="ghost" size="icon" aria-label="Modo escuro" :aria-pressed="escuro" @click="alternar">
                <Sun v-if="escuro" aria-hidden="true" />
                <Moon v-else aria-hidden="true" />
              </Button>
              <Button variant="secondary" @click="sair">Sair</Button>
            </div>
          </div>
        </header>
        <!-- Celular: barra fixa embaixo, ao alcance do polegar. A partir de md: faixa de abas colada sob o topo. -->
        <nav
          aria-label="Painel"
          class="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-nav md:sticky md:top-0 md:bottom-auto md:border-t-0 md:border-b"
        >
          <ul class="mx-auto flex w-full max-w-page justify-around md:justify-start md:gap-1 md:px-2">
            <li v-for="r in rotas" :key="r.to" class="flex-1 md:flex-none">
              <NuxtLink
                :to="r.to"
                :aria-current="ativa(r.to) ? 'page' : undefined"
                class="flex min-h-14 flex-col items-center justify-center gap-1 border-t-2 border-transparent px-1 text-xs font-medium text-nav-foreground transicao-controle hover:text-foreground aria-[current=page]:border-indicator aria-[current=page]:font-semibold aria-[current=page]:text-foreground md:min-h-12 md:flex-row md:gap-2 md:border-t-0 md:border-b-2 md:px-4 md:text-label md:aria-[current=page]:border-indicator"
              >
                <component :is="r.icone" class="size-5" aria-hidden="true" />
                {{ r.nome }}
              </NuxtLink>
            </li>
          </ul>
        </nav>
      </template>
      <main id="conteudo" tabindex="-1" :class="['flex flex-1 flex-col', estado === 'pronto' ? 'pb-20 md:pb-0' : '']">
        <div v-if="estado === 'pronto'" class="mx-auto w-full max-w-page"><slot /></div>
        <EntrarPainel v-else />
      </main>
      <PuxarParaAtualizar />
      <template #fallback><span class="sr-only">Carregando…</span><Skeleton class="m-4 h-64" /></template>
    </ClientOnly>
  </div>
</template>
