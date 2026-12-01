<script setup lang="ts">
import {formatarPreco} from '@/features/agendamento/lib/agenda';
import {formatarInicio, rotuloStatus, type MeuAgendamento} from '@/features/conta/lib/agendamentos';

defineProps<{agendamento: MeuAgendamento}>();
</script>

<template>
  <Card class="gap-2 p-4">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <p class="font-semibold">{{ agendamento.servico }}</p>
      <p class="font-semibold text-accent-text tabular-nums">{{ formatarPreco(agendamento.valorFinal) }}</p>
    </div>
    <p class="tabular-nums">{{ formatarInicio(agendamento.inicio) }}</p>
    <!-- Texto, não só cor: o status também é lido por leitor de tela. -->
    <p class="text-supporting text-muted-foreground">Situação: {{ rotuloStatus(agendamento.status) }}</p>
  </Card>
</template>
