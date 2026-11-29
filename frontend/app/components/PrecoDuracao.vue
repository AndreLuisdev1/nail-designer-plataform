<script setup lang="ts">
import {formatarDuracao, formatarPreco} from '@/features/agendamento/lib/agenda';

/** Valor e duração sempre juntos e na mesma posição (DESIGN.md: cartão de serviço). */
defineProps<{preco: number; duracaoMin: number}>();
</script>

<template>
  <span class="flex flex-col items-end gap-0.5 tabular-nums">
    <span class="font-semibold text-accent-text">{{ formatarPreco(preco) }}</span>
    <span class="text-supporting text-muted-foreground">{{ formatarDuracao(duracaoMin) }}</span>
  </span>
</template>
