<script setup lang="ts">
import {formatarData, formatarDuracao, formatarPreco} from '@/features/agendamento/lib/agenda';
import {agruparPorDia} from '@/features/agendamento/lib/horarios';
import {buscarPorSlug} from '@/features/agendamento/lib/servicos';

const POR_DIA = 4;

/** Os próximos dias com horários livres: tocar num horário já começa o agendamento. */
const {servicos, erro, carregar} = useServicos();
const servicoId = ref(''); // slug; vazio = o primeiro serviço

const servico = computed(() => buscarPorSlug(servicos.value ?? [], servicoId.value) ?? servicos.value?.[0]);
const {horarios, erro: erroHorarios, recarregar} = useHorarios(computed(() => servico.value?.id ?? null));
const dias = computed(() => [...agruparPorDia(horarios.value ?? [])].slice(0, 4));
const semServicos = computed(() => servicos.value?.length === 0);
const carregando = computed(
  () => !erro.value && !erroHorarios.value && !semServicos.value && horarios.value === null,
);
</script>

<template>
  <Card class="px-6">
    <div class="flex flex-col gap-5">
      <div class="flex flex-col gap-2">
        <h2 id="horarios-titulo">Horários livres</h2>
        <ErroServicos v-if="erro" @tentar="carregar" />
        <Skeleton v-else-if="!servicos" class="h-24" />
        <SemServicos v-else-if="semServicos" />
        <template v-else-if="servico">
          <span class="font-medium">Serviço</span>
          <!-- Botões soltos: um grupo de rádio horizontal não quebra de linha e partia as palavras em 320 px. -->
          <div
            v-deslizante="{ativo: '[data-state=on]', classe: 'bg-primary ring-2 ring-inset ring-selected-border'}"
            role="group"
            aria-label="Serviço"
            class="flex flex-wrap gap-2"
          >
            <Toggle
              v-for="s in servicos!.slice(0, 3)"
              :key="s.id"
              :aria-label="s.nome"
              :model-value="servico.slug === s.slug"
              @update:model-value="servicoId = s.slug"
            >
              {{ s.nomeCurto }}
            </Toggle>
          </div>
          <p class="text-muted-foreground tabular-nums">
            {{ servico.mostrarDuracao ? `${formatarDuracao(servico.duracaoMin)} · ` : '' }}{{ formatarPreco(servico.preco) }}
          </p>
        </template>
      </div>

      <!-- O container fica sempre no DOM: região ao vivo criada junto com o conteúdo não é anunciada. -->
      <div aria-live="polite" :aria-busy="carregando">
        <ErroServicos v-if="erroHorarios" assunto="os horários" @tentar="recarregar" />
        <SemHorarios v-else-if="horarios?.length === 0" />
        <div v-else-if="!erro && !semServicos" class="grid gap-5 sm:grid-cols-2">
          <template v-if="carregando">
            <span class="sr-only">Carregando…</span>
            <Skeleton v-for="i in 4" :key="i" class="h-24" />
          </template>
          <section
            v-for="([data, horas], i) in dias"
            :key="data"
            :aria-label="formatarData(data)"
            class="entrada flex flex-col gap-2"
            :style="{'--ordem': i}"
          >
            <h3 class="font-sans text-base font-semibold tabular-nums">{{ formatarData(data) }}</h3>
            <div class="flex flex-wrap items-center gap-2">
              <Button
                v-for="h in horas.slice(0, POR_DIA)"
                :key="h"
                variant="secondary"
                size="lg"
                class="px-3"
                as-child
              >
                <NuxtLink
                  :to="`/agendar?servico=${servico!.slug}&data=${data}&hora=${h}`"
                  :aria-label="`Agendar ${servico!.nome} em ${formatarData(data)}, às ${h}`"
                >
                  {{ h }}
                </NuxtLink>
              </Button>
              <NuxtLink
                v-if="horas.length > POR_DIA"
                :to="`/agendar?servico=${servico!.slug}&data=${data}`"
                class="link text-supporting text-link hover:text-link-hover"
              >
                mais {{ horas.length - POR_DIA }}
              </NuxtLink>
            </div>
          </section>
        </div>
      </div>
    </div>
  </Card>
</template>
