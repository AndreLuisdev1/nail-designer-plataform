<script setup lang="ts">
import Agendamento from '@/features/agendamento/Agendamento.vue';

useSeoMeta({
  title: 'Agendar horário',
  description: 'Escolha o serviço, o dia e o horário livre, e confirme.',
});

const route = useRoute();
// Parâmetros vêm de fora (link da página inicial): o assistente só aceita serviço existente e horário livre.
const texto = (n: string) => (typeof route.query[n] === 'string' ? route.query[n] : null);
// Lido só quando o assistente monta (depois da hidratação): no HTML gerado a URL não traz os parâmetros.
const pedido = computed(() => ({slug: texto('servico'), data: texto('data'), hora: texto('hora')}));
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
    <ClientOnly>
      <Agendamento :pedido="pedido" />
      <template #fallback><Skeleton class="h-96" /></template>
    </ClientOnly>
  </Faixa>
</template>
