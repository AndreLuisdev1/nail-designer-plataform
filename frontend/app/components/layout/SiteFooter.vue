<script setup lang="ts">
import simbolo from '#marca/logo-simbolo-ouro.svg';
import {marca} from '@/data/marca';

const {contato} = useContato();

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
          <!-- Monograma + nome em texto (Cinzel), como no topo: o nome vetorizado pequeno borrava "Nail Designer".
               O dourado é o mesmo da logo dourada (text-primary, igual nos dois temas; o rodapé é sempre escuro). -->
          <p class="flex w-fit flex-col items-start gap-2 text-primary">
            <img :src="simbolo" alt="" width="64" height="64" class="size-16" />
            <span class="flex flex-col items-start gap-1 font-heading leading-none">
              <span class="text-xl tracking-logo-nome">Rachel Ferreira</span>
              <span class="text-sm tracking-logo-linha">Nail Designer</span>
            </span>
          </p>
          <p class="text-supporting">{{ marca.descricao }}</p>
        </div>
        <nav aria-label="Rodapé" class="flex flex-col items-start md:gap-2">
          <NuxtLink v-for="l in links" :key="l.href" :to="l.href" class="link py-2.5 md:py-0">{{ l.label }}</NuxtLink>
        </nav>
        <div class="flex flex-col items-start md:gap-2">
          <a :href="contato.linkWhatsApp" class="link py-2.5 md:py-0">Fale com a {{ marca.profissional }} no WhatsApp</a>
          <NuxtLink v-for="l in legais" :key="l.href" :to="l.href" class="link py-2.5 md:py-0">{{ l.label }}</NuxtLink>
        </div>
      </div>
    </div>
  </footer>
</template>
