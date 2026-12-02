<script setup lang="ts">
import {marca} from '@/data/marca';

useSeoMeta({
  title: 'Serviços e valores',
  description: 'Alongamento, manutenção, esmaltação em gel e cuidados, com duração e valor de cada serviço.',
});

const {servicos, erro, carregar} = useServicos();
const categorias = computed(() => [...new Set((servicos.value ?? []).map((s) => s.categoria))]);
</script>

<template>
  <Faixa label="servicos-titulo">
    <div class="flex flex-col gap-4">
      <h1 id="servicos-titulo">Serviços e valores</h1>
      <p class="text-large text-muted-foreground">
        Duração e valor de cada atendimento. Escolha um serviço para ver os horários livres.
      </p>
    </div>

    <ErroServicos v-if="erro" @tentar="carregar" />
    <div v-else-if="!servicos" aria-busy="true">
      <span class="sr-only">Carregando…</span>
      <Skeleton class="h-64" />
    </div>
    <SemServicos v-else-if="!servicos.length" />
    <section
      v-for="cat in categorias"
      :key="cat"
      :aria-labelledby="cat ? `cat-${cat}` : undefined"
      class="flex flex-col gap-3"
    >
      <h2 v-if="cat" :id="`cat-${cat}`">{{ cat }}</h2>
      <Card class="py-2">
        <ItemGroup as="ul" class="gap-0 divide-y divide-border">
          <Item
            v-for="s in (servicos ?? []).filter((x) => x.categoria === cat)"
            :key="s.id"
            as="li"
            class="items-start"
          >
            <ItemContent>
              <ItemTitle>{{ s.nome }}</ItemTitle>
              <ItemDescription>{{ s.descricao }}</ItemDescription>
              <div class="pt-2">
                <Button variant="secondary" as-child>
                  <NuxtLink :to="`/agendar?servico=${s.slug}`" :aria-label="`Ver horários para ${s.nome}`">
                    Ver horários
                  </NuxtLink>
                </Button>
              </div>
            </ItemContent>
            <ItemActions class="self-start">
              <PrecoDuracao :preco="s.preco" :duracao-min="s.duracaoMin" :mostrar-duracao="s.mostrarDuracao" />
            </ItemActions>
          </Item>
        </ItemGroup>
      </Card>
    </section>

    <Alert variant="info" role="note">
      <AlertTitle>Cancelamento e reagendamento até {{ marca.prazoCancelamentoHoras }} h antes</AlertTitle>
      <AlertDescription>
        Depois desse prazo, fale direto com a Rachel. Valores e durações podem mudar conforme o comprimento e
        o desenho escolhidos.
      </AlertDescription>
    </Alert>
  </Faixa>
</template>
