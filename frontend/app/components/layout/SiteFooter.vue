<script setup lang="ts">
import logo from '#marca/logo-principal-ouro.svg';
import {linkWhatsApp, marca} from '@/data/marca';

const links = [
  {href: '/servicos', label: 'Serviços'},
  {href: '/portfolio', label: 'Portfólio'},
  {href: '/agendar', label: 'Agendar horário'},
  {href: '/sobre', label: 'Sobre'},
  {href: '/contato', label: 'Contato'},
];
const legais = [
  {href: '/privacidade', label: 'Política de privacidade'},
  {href: '/termos', label: 'Termos de uso'},
];
</script>

<template>
  <footer class="w-full bg-inverted text-on-dark">
    <div class="mx-auto flex w-full max-w-page flex-col gap-8 px-4 py-12 md:px-6">
      <div class="grid items-start gap-8 md:grid-cols-3">
        <div class="flex flex-col gap-2">
          <img :src="logo" :alt="marca.nome" width="156" height="96" />
          <p class="text-supporting">{{ marca.descricao }}</p>
        </div>
        <nav aria-label="Rodapé" class="flex flex-col items-start gap-2">
          <NuxtLink v-for="l in links" :key="l.href" :to="l.href" class="link">{{ l.label }}</NuxtLink>
        </nav>
        <div class="flex flex-col items-start gap-2">
          <a :href="linkWhatsApp" class="link">Fale com a {{ marca.profissional }} no WhatsApp</a>
          <NuxtLink v-for="l in legais" :key="l.href" :to="l.href" class="link">{{ l.label }}</NuxtLink>
        </div>
      </div>
      <p class="text-supporting">
        Serviços, valores e horários deste site são exemplos: nada do que você preenche é enviado ou guardado.
      </p>
    </div>
  </footer>
</template>
