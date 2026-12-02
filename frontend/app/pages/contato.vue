<script setup lang="ts">
import {ExternalLink} from '@lucide/vue';
import {faixasPorDia} from '@/features/agendamento/lib/expediente';
import {linkTelefone, linkWhatsApp, marca} from '@/data/marca';

useSeoMeta({title: 'Contato', description: 'Endereço, horários de atendimento e como falar com a Rachel.'});

const nomesDias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const {expediente, erro, carregar} = useExpediente();
const horarios = computed(() => {
  const dias = faixasPorDia(expediente.value ?? []);
  return nomesDias.map((nome, i) => ({
    nome,
    faixas: (dias[i] ?? []).map((j) => `${j.inicio} às ${j.fim}`).join(' e ') || 'Fechado',
  }));
});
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
            <li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1">
              <span>Telefone</span>
              <span class="flex items-center gap-1">
                <a
                  :href="linkTelefone"
                  class="link text-link hover:text-link-hover"
                  :aria-label="`Ligar para ${marca.telefone.exibicao}`"
                >
                  {{ marca.telefone.exibicao }}
                </a>
                <a
                  :href="linkWhatsApp"
                  class="flex size-11 items-center justify-center rounded-pill text-link hover:bg-secondary-hover hover:text-link-hover"
                  :aria-label="`Conversar no WhatsApp: ${marca.telefone.exibicao}`"
                >
                  <WhatsAppIcon class="size-5" />
                </a>
              </span>
            </li>
            <li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
              <span>Instagram</span>
              <a
                :href="marca.instagram.url"
                target="_blank"
                rel="noopener noreferrer"
                class="link inline-flex items-center gap-1 text-link hover:text-link-hover"
              >
                {{ marca.instagram.usuario }}
                <ExternalLink class="size-4" aria-hidden="true" />
                <span class="sr-only">(abre em nova aba)</span>
              </a>
            </li>
            <li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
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
          <h2>Horários de atendimento</h2>
          <ErroServicos v-if="erro" assunto="os horários de atendimento" @tentar="carregar" />
          <div v-else-if="!expediente" aria-busy="true">
            <span class="sr-only">Carregando…</span>
            <Skeleton class="h-64" />
          </div>
          <ul v-else class="flex flex-col">
            <li
              v-for="h in horarios"
              :key="h.nome"
              class="flex flex-wrap items-center justify-between gap-x-4 py-2"
            >
              <span>{{ h.nome }}</span>
              <span :class="['tabular-nums', h.faixas === 'Fechado' && 'text-muted-foreground']">
                {{ h.faixas }}
              </span>
            </li>
          </ul>
          <div>
            <Button size="lg" as-child><NuxtLink to="/agendar">Ver horários livres</NuxtLink></Button>
          </div>
        </div>
      </Card>
    </div>
  </Faixa>
</template>
