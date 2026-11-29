<script setup lang="ts">
import Agendamento from '@/features/agendamento/Agendamento.vue';
import {lerParametros} from '@/features/agendamento/lib/parametros';

useSeoMeta({
  title: 'Agendar horário',
  description: 'Escolha o serviço, o dia e o horário livre, e confirme.',
});

const route = useRoute();
const agora = useAgora();
// Parâmetros vêm de fora (link da página inicial): lerParametros só aceita serviço existente e horário livre.
const params = {get: (n: string) => (typeof route.query[n] === 'string' ? route.query[n] : null)};
</script>

<template>
  <Faixa label="agendar-titulo" compacta>
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <h1 id="agendar-titulo">Agendar horário</h1>
        <Exemplo label="Demonstração" />
      </div>
      <p class="text-muted-foreground">
        Quatro passos curtos. Nesta demonstração, nada é enviado nem guardado.
      </p>
    </div>
    <Skeleton v-if="!agora" class="h-96" />
    <Agendamento v-else :agora="agora" :inicial="lerParametros(params, agora)" />
  </Faixa>
</template>
