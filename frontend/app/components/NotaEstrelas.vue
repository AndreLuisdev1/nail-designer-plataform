<script setup lang="ts">
// Nota de 1 a 5 em estrelas que enchem como líquido (CSS em main.css: .estrela-liquido e .estrela-onda).
// Cada estrela é um rádio de verdade, escondido, dentro de um label de 44 px: teclado, leitor de tela e
// validação continuam os do navegador. Começa vazia (0); a nota mínima para enviar é 1.
const nota = defineModel<number>({required: true});
const {prefixo, invalido = false, idErro} = defineProps<{prefixo: string; invalido?: boolean; idErro?: string}>();

// Mesmo desenho da estrela do Lucide, para a borda e para recortar o líquido.
const ESTRELA =
  'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z';
// Líquido com duas ondas de largura (48 de 24): andar metade da largura fecha o ciclo sem emenda.
const ONDA = 'M0 1.5Q6 -0.5 12 1.5T24 1.5T36 1.5T48 1.5V24H0Z';

// Ordem de cada estrela na sequência: subindo, enche da esquerda para a direita a partir da nota
// anterior; descendo, esvazia da direita para a esquerda.
const anterior = ref(nota.value);
watch(nota, (_, antes) => (anterior.value = antes));
const ordem = (n: number) => (nota.value >= anterior.value ? n - anterior.value - 1 : anterior.value - n);
</script>

<template>
  <div class="flex">
    <label
      v-for="n in 5"
      :key="n"
      class="flex size-11 cursor-pointer items-center justify-center rounded-pill transicao-controle toque hover:bg-secondary-hover has-focus-visible:ring-3 has-focus-visible:ring-ring"
    >
      <input
        :id="`${prefixo}-${n}`"
        v-model.number="nota"
        type="radio"
        :name="prefixo"
        :value="n"
        class="sr-only"
        :aria-label="`${n} de 5`"
        :aria-invalid="invalido"
        :aria-describedby="idErro"
      />
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        :class="['size-7 transicao-controle', n <= nota ? 'text-accent-text' : 'text-muted-foreground']"
      >
        <clipPath :id="`${prefixo}-${n}-forma`">
          <path :d="ESTRELA" />
        </clipPath>
        <g :clip-path="`url(#${prefixo}-${n}-forma)`">
          <g class="estrela-liquido" :data-cheio="n <= nota || undefined" :style="{'--ordem': Math.max(0, ordem(n))}">
            <path class="estrela-onda fill-accent-text" :d="ONDA" />
          </g>
        </g>
        <path
          :d="ESTRELA"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </label>
  </div>
</template>
