<script setup lang="ts">
import {formatarDuracao, formatarPreco} from '@/features/agendamento/lib/agenda';

/** Valor e duração juntos e na mesma posição; a duração some quando o serviço a esconde (DESIGN.md: cartão de serviço). */
defineProps<{preco: number; duracaoMin: number; mostrarDuracao: boolean}>();
</script>

<template>
  <span class="flex flex-col items-end gap-0.5 tabular-nums">
    <span class="font-semibold text-accent-text">{{ formatarPreco(preco) }}</span>
    <span v-if="mostrarDuracao" class="text-supporting text-muted-foreground">{{ formatarDuracao(duracaoMin) }}</span>
  </span>
</template>
