<script setup lang="ts">
import {Star} from '@lucide/vue';

type Depoimento = {id: string; nota: number; comentario: string; nome_exibicao: string};

// Só aparece quando há feedback aprovado com texto: sem lista, sem erro e sem "carregando" (a página funciona igual).
const lista = ref<Depoimento[]>([]);

onMounted(async () => {
  const {data, error} = await useSupabase().rpc('feedbacks_publicados');
  if (error || !data) return;
  lista.value = (data as Depoimento[]).filter((d) => !!d.comentario && !!d.nome_exibicao).slice(0, 6);
});
</script>

<template>
  <Faixa v-if="lista.length" fundo="superficie" label="depoimentos-titulo">
    <h2 id="depoimentos-titulo">O que dizem as clientes</h2>
    <ul class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <li v-for="d in lista" :key="d.id">
        <Card v-inclinar class="inclinavel h-full gap-3 p-5">
          <p class="flex" :aria-label="`Nota ${d.nota} de 5`" role="img">
            <Star
              v-for="n in 5"
              :key="n"
              :class="['size-5', n <= d.nota ? 'fill-current text-accent-text' : 'text-muted-foreground']"
              aria-hidden="true"
            />
          </p>
          <blockquote>“{{ d.comentario }}”</blockquote>
          <p class="text-supporting font-semibold">{{ d.nome_exibicao }}</p>
        </Card>
      </li>
    </ul>
  </Faixa>
</template>
