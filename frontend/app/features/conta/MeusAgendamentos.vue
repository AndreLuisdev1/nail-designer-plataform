<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import CartaoAgendamento from '@/features/conta/CartaoAgendamento.vue';
import ExcluirConta from '@/features/conta/ExcluirConta.vue';
import FeedbackAtendimento from '@/features/conta/FeedbackAtendimento.vue';
import MeusDados from '@/features/conta/MeusDados.vue';
import {
  mapearAgendamento,
  separar,
  type LinhaAgendamento,
  type MeuAgendamento,
} from '@/features/conta/lib/agendamentos';

const emit = defineEmits<{expirou: []; excluida: []}>();
const {usuario, sair} = useSessao();

// A lista vive só neste componente: ao sair, ele desmonta e nada fica para a próxima pessoa.
const lista = ref<MeuAgendamento[] | null>(null);
const erro = ref(false);
const agora = ref('');

const separadas = computed(() => separar(lista.value ?? [], agora.value));
const obrigada = ref(false);

function avaliado(id: string) {
  const a = lista.value?.find((x) => x.id === id);
  if (a) a.avaliado = true;
  obrigada.value = true;
}

// Resposta que chega depois de sair (ou de trocar de conta) não pode mexer em nada: o componente já não existe.
let ativo = true;
onBeforeUnmount(() => (ativo = false));

async function carregar() {
  erro.value = false;
  lista.value = null;
  try {
    const {data, error} = await useSupabase()
      .from('meus_agendamentos')
      .select('*')
      .order('inicio')
      .overrideTypes<LinhaAgendamento[], {merge: false}>();
    if (error) throw error;
    if (!ativo) return;
    agora.value = new Date().toISOString();
    lista.value = data.map(mapearAgendamento);
  } catch (e) {
    if (!ativo) return;
    if (traduzirErro(e).codigo === 'NAO_AUTENTICADA') {
      emit('expirou'); // antes de sair: ao sair o componente desmonta e o evento se perderia
      await sair(); // o token já não vale: zera a sessão local
    } else erro.value = true;
  }
}

onMounted(carregar);
</script>

<template>
  <div class="flex flex-col gap-8">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p>
        Você entrou como <strong class="font-semibold wrap-anywhere">{{ usuario?.email }}</strong>.
      </p>
      <Button variant="secondary" @click="sair">Sair</Button>
    </div>

    <ErroServicos v-if="erro" assunto="seus agendamentos" @tentar="carregar" />
    <div v-else-if="!lista" aria-busy="true" class="flex flex-col gap-3">
      <span class="sr-only">Carregando…</span>
      <Skeleton class="h-24" />
      <Skeleton class="h-24" />
    </div>
    <template v-else>
      <Alert v-if="obrigada" variant="success" role="status">
        <AlertDescription>Obrigada pela avaliação! A Rachel vai ler.</AlertDescription>
      </Alert>

      <section v-if="separadas.avaliar.length" aria-labelledby="avaliar-titulo" class="entrada flex flex-col gap-4">
        <h2 id="avaliar-titulo">Como foi seu atendimento?</h2>
        <ul class="flex flex-col gap-3">
          <li v-for="a in separadas.avaliar" :key="a.id">
            <FeedbackAtendimento :agendamento="a" @enviado="avaliado(a.id)" @expirou="emit('expirou')" />
          </li>
        </ul>
      </section>

      <section aria-labelledby="proximos-titulo" class="entrada flex flex-col gap-4">
        <h2 id="proximos-titulo">Próximos</h2>
        <ul v-if="separadas.futuros.length" class="flex flex-col gap-3">
          <li v-for="(a, i) in separadas.futuros" :key="a.id" class="entrada" :style="{'--ordem': i + 1}">
            <CartaoAgendamento :agendamento="a" />
          </li>
        </ul>
        <p v-else>
          Você não tem horários marcados.
          <NuxtLink to="/agendar" class="link text-link hover:text-link-hover">Agendar um horário</NuxtLink>.
        </p>
      </section>

      <section
        v-if="separadas.desmarcados.length"
        aria-labelledby="cancelados-titulo"
        class="flex flex-col gap-4"
      >
        <h2 id="cancelados-titulo">Cancelados</h2>
        <ul class="flex flex-col gap-3">
          <li v-for="a in separadas.desmarcados" :key="a.id">
            <CartaoAgendamento :agendamento="a" />
          </li>
        </ul>
      </section>
    </template>

    <!-- Fora do v-else da lista: se ela falhar, a cliente ainda alcança os próprios dados. -->
    <MeusDados @expirou="emit('expirou')" />
    <ExcluirConta @expirou="emit('expirou')" @excluida="emit('excluida')" />
  </div>
</template>
