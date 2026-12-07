<script setup lang="ts">
import {linkWhatsApp, marca} from '@/data/marca';

useSeoMeta({title: 'Contato', description: 'Endereço e como falar com a Rachel.'});

const {endereco} = marca;
</script>

<template>
  <Faixa label="contato-titulo">
    <div class="flex flex-col gap-4">
      <h1 id="contato-titulo">Contato</h1>
      <p class="text-large text-muted-foreground">
        Para marcar, o jeito mais rápido é o agendamento online. Para dúvidas, fale com a
        {{ marca.profissional }}.
      </p>
    </div>

    <div class="grid items-stretch gap-6 md:grid-cols-2">
      <Card class="h-full px-6">
        <div class="flex flex-col gap-4">
          <h2>Endereço</h2>
          <address class="flex flex-col gap-2 not-italic">
            <p>
              {{ endereco.linha1 }}<br />
              {{ endereco.linha2 }}
            </p>
            <p class="text-supporting text-muted-foreground">Atendimento só com hora marcada.</p>
          </address>
          <h2>Fale com a {{ marca.profissional }}</h2>
          <ul class="flex flex-col">
            <li class="flex min-h-12 items-center justify-between gap-4">
              <span>WhatsApp</span>
              <a
                :href="linkWhatsApp"
                target="_blank"
                rel="noopener noreferrer"
                class="link inline-flex min-h-11 items-center gap-2 text-link hover:text-link-hover"
              >
                <WhatsAppIcon class="size-5" />
                {{ marca.telefone.exibicao }}
                <span class="sr-only">(abre em nova aba)</span>
              </a>
            </li>
            <li class="flex min-h-12 items-center justify-between gap-4">
              <span>Instagram</span>
              <a
                :href="marca.instagram.url"
                target="_blank"
                rel="noopener noreferrer"
                class="link inline-flex min-h-11 items-center gap-2 text-link hover:text-link-hover"
              >
                <InstagramIcon class="size-5" />
                {{ marca.instagram.usuario }}
                <span class="sr-only">(abre em nova aba)</span>
              </a>
            </li>
            <li class="flex min-h-12 items-center justify-between gap-4">
              <span>E-mail</span>
              <span class="flex items-center gap-2">
                {{ marca.email.endereco }}
                <Exemplo />
              </span>
            </li>
          </ul>
        </div>
      </Card>

      <Card class="h-full px-6">
        <div class="flex flex-col gap-4">
          <h2>Horários</h2>
          <p>Os horários mudam a cada semana. Veja os que estão livres e marque online.</p>
          <div>
            <Button size="lg" as-child><NuxtLink to="/agendar">Ver horários livres</NuxtLink></Button>
          </div>
        </div>
      </Card>
    </div>
  </Faixa>
</template>
