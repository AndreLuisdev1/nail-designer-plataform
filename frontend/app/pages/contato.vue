<script setup lang="ts">
import {marca} from '@/data/marca';

useSeoMeta({title: 'Contato', description: 'Endereço e como falar com a Rachel.'});

const {contato} = useContato();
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
              {{ contato.linha1 }}<br />
              {{ contato.linha2 }}
            </p>
            <p v-if="contato.observacao" class="text-supporting text-muted-foreground">{{ contato.observacao }}</p>
          </address>
          <h2>Fale com a {{ marca.profissional }}</h2>
          <ul class="flex flex-col">
            <li class="flex min-h-12 items-center justify-between gap-4">
              <span>WhatsApp</span>
              <a
                :href="contato.linkWhatsApp"
                target="_blank"
                rel="noopener noreferrer"
                class="link inline-flex min-h-11 items-center gap-2 text-link hover:text-link-hover"
              >
                <WhatsAppIcon class="size-5" />
                {{ contato.telefone }}
                <span class="sr-only">(abre em nova aba)</span>
              </a>
            </li>
            <li class="flex min-h-12 items-center justify-between gap-4">
              <span>Instagram</span>
              <a
                :href="contato.instagramUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="link inline-flex min-h-11 items-center gap-2 text-link hover:text-link-hover"
              >
                <InstagramIcon class="size-5" />
                {{ contato.instagramUsuario }}
                <span class="sr-only">(abre em nova aba)</span>
              </a>
            </li>
            <li v-if="contato.email" class="flex min-h-12 items-center justify-between gap-4">
              <span>E-mail</span>
              <a :href="`mailto:${contato.email}`" class="link inline-flex min-h-11 items-center text-link hover:text-link-hover">
                {{ contato.email }}
              </a>
            </li>
          </ul>
        </div>
      </Card>

      <Card class="h-full px-6">
        <div class="flex flex-col gap-4">
          <h2>Horários</h2>
          <p>Os horários mudam a cada semana. Veja os que estão livres e marque online.</p>
          <div>
            <Button v-magnetico size="lg" as-child><NuxtLink to="/agendar">Ver horários livres</NuxtLink></Button>
          </div>
        </div>
      </Card>
    </div>
  </Faixa>
</template>
