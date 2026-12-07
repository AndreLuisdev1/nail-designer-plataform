<script setup lang="ts">
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import tokens from '../../../design-system/tokens.json';
import simbolo from '#marca/logo-simbolo.svg';
import {marca} from '@/data/marca';
import {segueCursor} from '@/utils/movimento';

// Cabeçalho global aqui, e não no app.vue: a página de erro (error.vue) substitui o app.vue, mas usa este layout.
useHead({
  titleTemplate: (titulo) =>
    titulo ? `${titulo} · ${marca.nome}` : `${marca.nome} · Alongamento de unhas com hora marcada`,
  link: [{key: 'icon', rel: 'icon', type: 'image/svg+xml', href: simbolo}],
});
useSeoMeta({
  description: marca.descricao,
  // Barra do navegador no celular com a cor do topo, no claro e no escuro.
  themeColor: [
    {content: tokens.primitive.color.gold['100'].$value, media: '(prefers-color-scheme: light)'},
    {content: tokens.primitive.color.gold['900'].$value, media: '(prefers-color-scheme: dark)'},
  ],
  ogType: 'website',
  ogLocale: 'pt_BR',
  ogSiteName: marca.nome,
  ogDescription: marca.descricao,
  // Site de demonstração com dados de exemplo: fora dos buscadores até ter conteúdo real.
  robots: 'noindex, nofollow',
});

// Rolagem com inércia na roda do mouse, só no site público (o painel usa outro layout). Fica desligada no
// toque e com movimento reduzido, onde a rolagem nativa é a certa.
let lenis: Lenis | undefined;
onMounted(() => {
  if (segueCursor()) lenis = new Lenis({autoRaf: true});
});
onBeforeUnmount(() => lenis?.destroy());
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#conteudo"
      class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3 focus:text-foreground"
    >
      Pular para o conteúdo
    </a>
    <SiteHeader />
    <main id="conteudo" tabindex="-1" class="flex-1">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>
