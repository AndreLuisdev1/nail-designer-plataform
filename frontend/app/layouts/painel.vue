<script setup lang="ts">
import {CalendarDays, CalendarPlus, Clock, Images, LogOut, Menu, Moon, Sparkles, Star, Sun, Users} from '@lucide/vue';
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
// Mesmo topo do site: logo, abas com o traço que desliza e, abaixo de 1024 px, as abas no menu lateral.
const aberto = ref(false);
const menu = useTemplateRef('menu');
const {rolado, animar, estiloIndicador, irPara} = useMenuDoTopo(menu);
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <ClientOnly>
      <template v-if="estado === 'pronto'">
        <header
          :data-rolado="rolado || undefined"
          class="sticky top-0 z-20 border-b border-border bg-nav transicao-controle data-rolado:bg-nav/60 data-rolado:backdrop-blur-md"
        >
          <nav aria-label="Painel" class="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-2 px-4 md:px-6 lg:h-20">
            <!-- Mesma logo do site (monograma + nome em texto, na Cinzel), com "Painel" ao lado. O nome só a partir de
                 1536 px: abaixo disso as sete abas, o tema e Sair precisam do espaço. Sem aria-label: o nome vem do texto visível. -->
            <NuxtLink to="/painel" class="flex shrink-0 items-center gap-3 text-muted-foreground dark:text-accent-text">
              <img :src="simbolo" alt="" width="48" height="48" class="size-11 2xl:size-14 dark:hidden" />
              <img :src="simboloOuro" alt="" width="48" height="48" class="hidden size-11 2xl:size-14 dark:block" />
              <span class="hidden flex-col items-center gap-1 font-heading leading-none 2xl:flex">
                <span class="text-2xl tracking-logo-nome">Rachel Ferreira</span>{{ ' ' }}
                <span class="text-sm tracking-logo-linha">Nail Designer</span>
              </span>
              <span class="font-display text-heading-4 text-foreground max-sm:sr-only 2xl:border-l 2xl:border-border 2xl:pl-3">Painel</span>
            </NuxtLink>
            <div class="flex items-center gap-2">
              <div ref="menu" class="relative hidden lg:block">
                <ul class="flex items-center">
                  <li v-for="r in rotas" :key="r.to">
                    <NuxtLink
                      :to="r.to"
                      :aria-current="ativa(r.to) ? 'page' : undefined"
                      class="flex h-20 items-center gap-2 px-2 text-label font-medium whitespace-nowrap text-nav-foreground hover:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground xl:px-3"
                      @click="irPara"
                    >
                      <component :is="r.icone" class="size-5" aria-hidden="true" />
                      {{ r.nome }}
                    </NuxtLink>
                  </li>
                </ul>
                <span
                  aria-hidden="true"
                  :data-animar="animar || undefined"
                  class="indicador-nav absolute bottom-0 left-0 h-0.5 w-px bg-indicator"
                  :style="estiloIndicador"
                />
              </div>
              <Button variant="ghost" size="icon" class="hidden lg:inline-flex" aria-label="Modo escuro" :aria-pressed="escuro" @click="alternar">
                <Sun v-if="escuro" aria-hidden="true" />
                <Moon v-else aria-hidden="true" />
              </Button>
              <Button variant="secondary" @click="sair">
                <LogOut aria-hidden="true" />
                Sair
              </Button>
              <Sheet v-model:open="aberto">
                <SheetTrigger as-child>
                  <Button variant="secondary" class="lg:hidden">
                    <Menu aria-hidden="true" />
                    Menu
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" class="w-72 max-w-full">
                  <SheetHeader>
                    <SheetTitle>Menu</SheetTitle>
                    <SheetDescription class="sr-only">Páginas do painel</SheetDescription>
                  </SheetHeader>
                  <ul class="flex flex-col px-2">
                    <li v-for="r in rotas" :key="r.to">
                      <NuxtLink
                        :to="r.to"
                        :aria-current="ativa(r.to) ? 'page' : undefined"
                        class="flex h-12 items-center gap-3 rounded-md px-4 text-nav-foreground hover:bg-secondary-hover aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
                        @click="aberto = false"
                      >
                        <component :is="r.icone" class="size-5" aria-hidden="true" />
                        {{ r.nome }}
                      </NuxtLink>
                    </li>
                    <li>
                      <button
                        type="button"
                        :aria-pressed="escuro"
                        class="flex h-12 w-full items-center gap-3 rounded-md px-4 text-nav-foreground hover:bg-secondary-hover"
                        @click="alternar"
                      >
                        <Sun v-if="escuro" class="size-5" aria-hidden="true" />
                        <Moon v-else class="size-5" aria-hidden="true" />
                        Modo escuro
                      </button>
                    </li>
                  </ul>
                </SheetContent>
              </Sheet>
            </div>
          </nav>
        </header>
      </template>
      <main id="conteudo" tabindex="-1" class="flex flex-1 flex-col">
        <div v-if="estado === 'pronto'" class="mx-auto w-full max-w-page"><slot /></div>
        <EntrarPainel v-else />
      </main>
      <PuxarParaAtualizar />
      <template #fallback><span class="sr-only">Carregando…</span><Skeleton class="m-4 h-64" /></template>
    </ClientOnly>
  </div>
</template>
