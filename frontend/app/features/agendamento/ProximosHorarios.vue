<script setup lang="ts">
import {
  formatarData,
  formatarDuracao,
  formatarPreco,
  horariosLivres,
  proximosDias,
} from '@/features/agendamento/lib/agenda';
import {expediente, regras, reservasDeExemplo} from '@/data/agenda-exemplo';
import {buscarServico, servicoPrincipal, servicos} from '@/data/servicos';

const POR_DIA = 4;

/** Os próximos dias com horários livres: tocar num horário já começa o agendamento. */
const servicoId = ref(servicoPrincipal.id);
// A data depende do relógio de quem visita, então só é calculada no navegador.
const agora = useAgora();

const servico = computed(() => buscarServico(servicoId.value) ?? servicoPrincipal);
const dias = computed(() => {
  if (!agora.value) return [];
  const datas = proximosDias(agora.value.data, 12, expediente, true);
  const reservas = reservasDeExemplo(datas);
  return datas
    .map((data) => ({
      data,
      horas: horariosLivres({
        ...regras,
        data,
        duracaoMin: servico.value.duracaoMin,
        expediente,
        reservas,
        agora: agora.value!,
      }),
    }))
    .filter((d) => d.horas.length > 0)
    .slice(0, 4);
});
</script>

<template>
  <Card class="px-6">
    <div class="flex flex-col gap-5">
      <div class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <h2 id="horarios-titulo">Horários livres</h2>
          <Exemplo />
        </div>
        <span class="font-medium">Serviço</span>
        <!-- Botões soltos: um grupo de rádio horizontal não quebra de linha e partia as palavras em 320 px. -->
        <div role="group" aria-label="Serviço" class="flex flex-wrap gap-2">
          <Toggle
            v-for="s in servicos.slice(0, 3)"
            :key="s.id"
            :aria-label="s.nome"
            :model-value="servicoId === s.id"
            @update:model-value="servicoId = s.id"
          >
            {{ s.nomeCurto }}
          </Toggle>
        </div>
        <p class="text-muted-foreground tabular-nums">
          {{ formatarDuracao(servico.duracaoMin) }} · {{ formatarPreco(servico.preco) }}
        </p>
      </div>

      <div class="grid gap-5 sm:grid-cols-2" aria-live="polite">
        <template v-if="!agora">
          <Skeleton v-for="i in 4" :key="i" class="h-24" />
        </template>
        <section
          v-for="{data, horas} in dias"
          :key="data"
          :aria-label="formatarData(data)"
          class="entrada flex flex-col gap-2"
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
                :to="`/agendar?servico=${servico.id}&data=${data}&hora=${h}`"
                :aria-label="`Agendar ${servico.nome} em ${formatarData(data)}, às ${h}`"
              >
                {{ h }}
              </NuxtLink>
            </Button>
            <NuxtLink
              v-if="horas.length > POR_DIA"
              :to="`/agendar?servico=${servico.id}&data=${data}`"
              class="link text-supporting text-link hover:text-link-hover"
            >
              mais {{ horas.length - POR_DIA }}
            </NuxtLink>
          </div>
        </section>
      </div>
    </div>
  </Card>
</template>
