<script setup lang="ts">
import {Clock} from '@lucide/vue';

// Campo de hora com seletor em duas etapas (hora, depois minutos de 5 em 5). Valor "HH:MM" ou "" quando vazio.
const hora = defineModel<string>({default: ''});
defineProps<{id: string; invalido?: boolean}>();

const aberto = ref(false);
const HORAS = Array.from({length: 24}, (_, i) => String(i).padStart(2, '0'));
const MINUTOS = Array.from({length: 12}, (_, i) => String(i * 5).padStart(2, '0'));
const h = computed(() => hora.value.slice(0, 2));
const m = computed(() => hora.value.slice(3, 5));

const escolherHora = (x: string) => (hora.value = `${x}:${m.value || '00'}`);
function escolherMinuto(x: string) {
  hora.value = `${h.value || '09'}:${x}`;
  aberto.value = false;
}
</script>

<template>
  <Popover v-model:open="aberto">
    <PopoverTrigger as-child>
      <Button
        :id="id"
        type="button"
        variant="secondary"
        class="min-h-12 w-full justify-between px-4 tabular-nums"
        :aria-invalid="invalido"
        aria-haspopup="dialog"
      >
        <span :class="hora ? '' : 'text-muted-foreground'">{{ hora || 'Escolher' }}</span>
        <Clock aria-hidden="true" />
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto gap-4 p-4" align="start">
      <div class="flex flex-col gap-2">
        <p class="text-supporting font-medium text-muted-foreground">Hora</p>
        <div class="grid grid-cols-6 gap-1">
          <Button
            v-for="x in HORAS"
            :key="x"
            type="button"
            size="icon"
            :variant="x === h ? 'default' : 'ghost'"
            :aria-pressed="x === h"
            :aria-label="`${x} horas`"
            class="tabular-nums"
            @click="escolherHora(x)"
          >
            {{ x }}
          </Button>
        </div>
      </div>
      <div class="flex flex-col gap-2">
        <p class="text-supporting font-medium text-muted-foreground">Minutos</p>
        <div class="grid grid-cols-6 gap-1">
          <Button
            v-for="x in MINUTOS"
            :key="x"
            type="button"
            size="icon"
            :variant="x === m ? 'default' : 'ghost'"
            :aria-pressed="x === m"
            :aria-label="`${x} minutos`"
            class="tabular-nums"
            @click="escolherMinuto(x)"
          >
            {{ x }}
          </Button>
        </div>
      </div>
    </PopoverContent>
  </Popover>
</template>
