<script setup lang="ts">
import {useResizeObserver} from '@vueuse/core';
import {
  CalendarCheck,
  CalendarPlus,
  House,
  Images,
  Info,
  Menu,
  Moon,
  Phone,
  Sparkles,
  Sun,
} from '@lucide/vue';
import simbolo from '#marca/logo-simbolo.svg';
import simboloOuro from '#marca/logo-simbolo-ouro.svg';
import {marca} from '@/data/marca';

const paginas = [
  {href: '/servicos', label: 'Serviços', icone: Sparkles},
  {href: '/portfolio', label: 'Portfólio', icone: Images},
  {href: '/sobre', label: 'Sobre', icone: Info},
  {href: '/contato', label: 'Contato', icone: Phone},
  {href: '/meus-agendamentos', label: 'Meus agendamentos', icone: CalendarCheck},
];
const doMenu = [
  {href: '/', label: 'Início', icone: House},
  ...paginas,
  {href: '/agendar', label: 'Agendar horário', icone: CalendarPlus},
];

const route = useRoute();
const aberto = ref(false);
const {escuro, alternar} = useTema();
// Topo fixo: fica translúcido quando a página sai do topo, com desfoque atrás para o menu continuar legível.
const rolado = ref(false);
const medir = () => (rolado.value = scrollY > 0);
onMounted(() => {
  medir();
  addEventListener('scroll', medir, {passive: true});
});
onBeforeUnmount(() => removeEventListener('scroll', medir));
const ativo = (href: string) =>
  href === '/' ? route.path === '/' : route.path === href || route.path.startsWith(`${href}/`);

// Traço dourado único que desliza até o link da página atual (utilitário indicador-nav). Na primeira
// medida, e quando volta de uma página sem link no menu, ele aparece no lugar, sem deslizar.
const menu = useTemplateRef('menu');
const indicador = ref({x: 0, largura: 0, visivel: false});
const animar = ref(false);
function medirIndicador() {
  const link = menu.value?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!link) return void (indicador.value.visivel = false);
  const estava = indicador.value.visivel;
  indicador.value = {x: link.offsetLeft, largura: link.offsetWidth, visivel: true};
  if (!estava) {
    animar.value = false;
    requestAnimationFrame(() => requestAnimationFrame(() => (animar.value = true)));
  }
}
// O traço sai no clique, antes de a página nova carregar e montar: a transição é de transform (roda no
// compositor) e não espera a thread principal. Com Ctrl, Shift ou botão do meio o link abre noutra aba.
function irPara(e: MouseEvent) {
  const link = e.currentTarget;
  if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !(link instanceof HTMLElement)) return;
  if (indicador.value.visivel)
    indicador.value = {x: link.offsetLeft, largura: link.offsetWidth, visivel: true};
}
watch(
  () => route.path,
  () => nextTick(medirIndicador),
);
useResizeObserver(menu, medirIndicador);
onMounted(() => document.fonts?.ready.then(medirIndicador));
</script>

<template>
  <header
    :data-rolado="rolado || undefined"
    class="sticky top-0 z-20 border-b border-border bg-nav transicao-controle data-rolado:bg-nav/60 data-rolado:backdrop-blur-md"
  >
    <nav
      aria-label="Navegação principal"
      class="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-2 px-4 md:px-6 lg:h-20"
    >
      <!-- Sem aria-label: o nome vem do que se lê (alt do monograma no celular, texto da logo acima), como pede o axe. -->
      <NuxtLink to="/" class="flex shrink-0 items-center">
        <!-- No celular só o monograma: a logo horizontal (4,8:1) não cabe junto de "Agendar" e "Menu". -->
        <!-- No escuro, as versões douradas (as escuras somem no fundo marrom). -->
        <img :src="simbolo" :alt="marca.nome" width="44" height="44" class="sm:hidden dark:hidden" />
        <img :src="simboloOuro" :alt="marca.nome" width="44" height="44" class="hidden max-sm:dark:block" />
        <!-- Do tablet para cima: monograma + nome em texto de verdade, na Cinzel. O nome vetorizado da logo, pequeno,
             borrava o "Nail Designer"; como texto, o navegador desenha a fonte nítida em qualquer tela.
             Logo maior só a partir de 1280 px: entre 1024 e 1279 o menu precisa do espaço para o botão de tema. -->
        <span class="hidden items-center gap-3 text-muted-foreground sm:flex dark:text-accent-text">
          <img :src="simbolo" alt="" width="48" height="48" class="size-12 xl:size-14 dark:hidden" />
          <img
            :src="simboloOuro"
            alt=""
            width="48"
            height="48"
            class="hidden size-12 xl:size-14 dark:block"
          />
          <span class="flex flex-col items-center gap-1 font-heading leading-none">
            <span class="text-xl tracking-logo-nome xl:text-2xl">Rachel Ferreira</span>{{ ' ' }}
            <span class="text-sm tracking-logo-linha">Nail Designer</span>
          </span>
        </span>
      </NuxtLink>
      <div class="flex items-center gap-2">
        <div ref="menu" class="relative hidden lg:block">
          <ul class="flex items-center gap-1">
            <li v-for="p in paginas" :key="p.href">
              <NuxtLink
                :to="p.href"
                :aria-current="ativo(p.href) ? 'page' : undefined"
                class="flex h-20 items-center gap-2 px-2 text-label whitespace-nowrap xl:px-3 font-medium text-nav-foreground hover:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
                @click="irPara"
              >
                <component :is="p.icone" class="size-5" aria-hidden="true" />
                {{ p.label }}
              </NuxtLink>
            </li>
          </ul>
          <span
            aria-hidden="true"
            :data-animar="animar || undefined"
            class="indicador-nav absolute bottom-0 left-0 h-0.5 w-px bg-indicator"
            :style="{
              transform: `translateX(${indicador.x}px) scaleX(${indicador.largura})`,
              opacity: indicador.visivel ? 1 : 0,
            }"
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          class="hidden lg:inline-flex"
          aria-label="Modo escuro"
          :aria-pressed="escuro"
          @click="alternar"
        >
          <Sun v-if="escuro" aria-hidden="true" />
          <Moon v-else aria-hidden="true" />
        </Button>
        <Button v-if="!ativo('/agendar')" v-magnetico as-child>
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
                  class="flex h-12 items-center gap-3 rounded-md px-4 text-nav-foreground hover:bg-secondary-hover aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
                  @click="aberto = false"
                >
                  <component :is="p.icone" class="size-5" aria-hidden="true" />
                  {{ p.label }}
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
