<script setup lang="ts">
import {Menu} from '@lucide/vue';
import logo from '#marca/logo-horizontal.svg';
import simbolo from '#marca/logo-simbolo.svg';
import {marca} from '@/data/marca';

const paginas = [
  {href: '/servicos', label: 'Serviços'},
  {href: '/portfolio', label: 'Portfólio'},
  {href: '/sobre', label: 'Sobre'},
  {href: '/contato', label: 'Contato'},
  {href: '/meus-agendamentos', label: 'Meus agendamentos'},
];
const doMenu = [{href: '/', label: 'Início'}, ...paginas, {href: '/agendar', label: 'Agendar horário'}];

const route = useRoute();
const aberto = ref(false);
const ativo = (href: string) =>
  href === '/' ? route.path === '/' : route.path === href || route.path.startsWith(`${href}/`);
</script>

<template>
  <header class="sticky top-0 z-20 border-b border-border bg-nav">
    <nav aria-label="Navegação principal" class="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-2 px-4 md:px-6 lg:h-20">
      <NuxtLink to="/" :aria-label="`${marca.nome}, página inicial`" class="flex shrink-0 items-center">
        <!-- No celular só o monograma: a logo horizontal (4,8:1) não cabe junto de "Agendar" e "Menu". -->
        <img :src="simbolo" alt="" width="44" height="44" class="sm:hidden" />
        <img :src="logo" alt="" width="230" height="48" class="hidden sm:block lg:h-14 lg:w-auto" />
      </NuxtLink>
      <div class="flex items-center gap-2">
        <ul class="hidden items-center gap-1 lg:flex">
          <li v-for="p in paginas" :key="p.href">
            <NuxtLink
              :to="p.href"
              :aria-current="ativo(p.href) ? 'page' : undefined"
              class="flex h-20 items-center border-b-2 border-transparent px-3 text-label font-medium text-nav-foreground hover:text-foreground aria-[current=page]:border-indicator aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
            >
              {{ p.label }}
            </NuxtLink>
          </li>
        </ul>
        <Button v-if="!ativo('/agendar')" as-child>
          <NuxtLink to="/agendar">Agendar</NuxtLink>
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
              <SheetDescription class="sr-only">Páginas do site</SheetDescription>
            </SheetHeader>
            <ul class="flex flex-col px-2">
              <li v-for="p in doMenu" :key="p.href">
                <NuxtLink
                  :to="p.href"
                  :aria-current="ativo(p.href) ? 'page' : undefined"
                  class="flex h-12 items-center rounded-md px-4 text-nav-foreground hover:bg-secondary-hover aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
                  @click="aberto = false"
                >
                  {{ p.label }}
                </NuxtLink>
              </li>
            </ul>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  </header>
</template>
