<script setup lang="ts">
import {formatarDataLonga, formatarDuracao, formatarPreco} from '@/features/agendamento/lib/agenda';

const p = defineProps<{
  servico: string;
  data: string | null;
  hora: string;
  duracaoMin: number;
  mostrarDuracao: boolean;
  preco: number;
}>();

const linhas = computed<[string, string][]>(() => [
  ['Serviço', p.servico],
  ['Dia', p.data ? formatarDataLonga(p.data) : 'A escolher'],
  ['Horário', p.hora || 'A escolher'],
  ...(p.mostrarDuracao ? ([['Duração', formatarDuracao(p.duracaoMin)]] as [string, string][]) : []),
  ['Valor', formatarPreco(p.preco)],
]);
</script>

<template>
  <ul class="flex flex-col divide-y divide-border">
    <li v-for="[k, v] in linhas" :key="k" class="flex flex-wrap items-center justify-between gap-x-4 py-2">
      <span class="text-muted-foreground">{{ k }}</span>
      <span class="font-semibold tabular-nums">{{ v }}</span>
    </li>
  </ul>
</template>
