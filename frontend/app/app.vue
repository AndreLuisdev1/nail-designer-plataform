<script setup lang="ts">
import tokens from '../../design-system/tokens.json';
import simbolo from '#marca/logo-simbolo.svg';
import {marca} from '@/data/marca';

useHead({
  titleTemplate: (titulo) =>
    titulo ? `${titulo} · ${marca.nome}` : `${marca.nome} · Alongamento de unhas com hora marcada`,
  link: [{rel: 'icon', type: 'image/svg+xml', href: simbolo}],
});
useSeoMeta({
  description: marca.descricao,
  themeColor: tokens.primitive.color.taupe['50'].$value,
  ogType: 'website',
  ogLocale: 'pt_BR',
  ogSiteName: marca.nome,
  ogDescription: marca.descricao,
  // Site de demonstração com dados de exemplo: fora dos buscadores até ter conteúdo real.
  robots: 'noindex, nofollow',
});
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
