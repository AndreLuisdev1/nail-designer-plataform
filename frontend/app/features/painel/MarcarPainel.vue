<script setup lang="ts">
import {parseDate, type DateValue} from '@internationalized/date';
import {formatarDataLonga} from '@/features/agendamento/lib/agenda';
import {agruparPorDia} from '@/features/agendamento/lib/horarios';
import {traduzirErro} from '@/features/agendamento/lib/erros';
import HoraCampo from './HoraCampo.vue';
import {buscarClientes, horaValida, type ClienteResumo} from './lib/marcar';
import {centavosDeReais, mascaraReais, reaisDeCentavos} from './lib/reais';
import {hojeSP} from './lib/semana';

const supabase = useSupabasePainel();
const {servicos, erro: falhaServicos, carregar: carregarServicos} = useServicos();
// useServicos só carrega uma vez por visita ao site: aqui o preço precisa ser o de agora.
onMounted(carregarServicos);

const servicoId = ref('');
const data = ref<string | null>(null);
const hora = ref('');
const preco = ref('');
const modo = ref<'existente' | 'nova'>('existente');
const busca = ref('');
const escolhida = ref<ClienteResumo | null>(null);
const nova = reactive({nome: '', celular: '', email: ''});
const clientes = ref<ClienteResumo[] | null>(null);
const erros = ref<Record<string, string>>({});
const erro = ref('');
const enviando = ref(false);

const servico = computed(() => servicos.value?.find((s) => s.id === servicoId.value));
const {horarios} = useHorarios(computed(() => servico.value?.id ?? null));
const horasDoDia = computed(() => (data.value ? (agruparPorDia(horarios.value ?? []).get(data.value) ?? []) : []));
const resultados = computed(() => buscarClientes(clientes.value ?? [], busca.value).slice(0, 8));

// O valor do serviço vem pré-preenchido; a Rachel pode combinar outro.
watch([servicoId, () => servico.value?.preco], () => {
  if (servico.value) preco.value = reaisDeCentavos(servico.value.preco);
});

const dia = computed({
  get: () => (data.value ? parseDate(data.value) : undefined),
  set: (v: DateValue | undefined) => (data.value = v ? v.toString() : null),
});

// shortcut: a lista inteira vem de uma vez (limite do PostgREST, 1000 linhas), trocar por busca no servidor se passar disso.
async function carregarClientes() {
  const {data: linhas, error} = await supabase.from('resumo_clientes').select('cliente_id, nome, celular, email');
  if (error) erro.value = traduzirErro(error).mensagem;
  else clientes.value = linhas as ClienteResumo[];
}

// Um lado só: trocar limpa o outro (o banco recusa os dois juntos).
function trocar(para: 'existente' | 'nova') {
  modo.value = para;
  escolhida.value = null;
  busca.value = '';
  Object.assign(nova, {nome: '', celular: '', email: ''});
  if (para === 'existente' && !clientes.value) carregarClientes();
}
onMounted(carregarClientes);

function validar() {
  const e: Record<string, string> = {};
  if (!servico.value) e.servico = 'Escolha o serviço.';
  if (!data.value) e.dia = 'Escolha o dia.';
  if (!horaValida(hora.value)) e.hora = 'Informe a hora, por exemplo 14:30.';
  if (centavosDeReais(preco.value) === null) e.preco = 'Informe o valor do serviço.';
  if (modo.value === 'existente') {
    if (!escolhida.value) e.cliente = 'Busque e escolha a cliente.';
  } else {
    if (nova.nome.trim().length < 2) e.nome = 'Digite o nome, com pelo menos 2 letras.';
    if (!/^(55)?[1-9]\d{9,10}$/.test(nova.celular.replace(/\D/g, ''))) e.celular = 'Digite o celular com DDD, por exemplo 11 91234-5678.';
  }
  erros.value = e;
  return Object.keys(e).length === 0;
}

async function marcar() {
  if (enviando.value) return;
  erro.value = '';
  if (!validar()) {
    await nextTick();
    // o calendário não tem aria-invalid: faltando o dia (e não o serviço, que vem antes), o foco vai para o bloco dele
    const {servico: semServico, dia: semDia} = erros.value;
    (semDia && !semServico
      ? document.getElementById('marcar-dia')
      : document.querySelector<HTMLElement>('[aria-invalid="true"]')
    )?.focus();
    return;
  }
  enviando.value = true;
  const {error} = await supabase.rpc('admin_criar_agendamento', {
    p_servico_id: servico.value!.id,
    p_data: data.value,
    p_hora: hora.value,
    p_preco_centavos: centavosDeReais(preco.value),
    ...(escolhida.value
      ? {p_cliente_id: escolhida.value.cliente_id}
      : {p_nome: nova.nome.trim(), p_celular: nova.celular, p_email: nova.email.trim() || null}),
  });
  enviando.value = false;
  if (error) {
    const e = traduzirErro(error);
    erro.value = e.codigo === 'HORARIO_INDISPONIVEL' ? 'Esse horário acabou de ser reservado. Escolha outro.' : e.mensagem;
    await nextTick();
    document.getElementById('marcar-erro')?.focus();
    return;
  }
  await navigateTo({path: '/painel', query: {dia: data.value}});
}
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col gap-5 p-4 md:p-6">
    <h1>Marcar horário</h1>
    <p class="text-muted-foreground">Para quem marcou pelo WhatsApp. A reserva pode ser em qualquer horário, até fora das faixas.</p>

    <div v-if="erro" id="marcar-erro" tabindex="-1">
      <Alert variant="warning" role="alert">
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>
    </div>

    <div v-if="falhaServicos" class="flex flex-col items-start gap-2">
      <p role="alert">Não foi possível carregar os serviços.</p>
      <Button variant="secondary" @click="carregarServicos">Tentar de novo</Button>
    </div>

    <form novalidate class="flex flex-col gap-5" @submit.prevent="marcar">
      <Field>
        <FieldLabel for="marcar-servico">Serviço</FieldLabel>
        <NativeSelect id="marcar-servico" v-model="servicoId" :aria-invalid="!!erros.servico">
          <NativeSelectOption value="">Escolha o serviço</NativeSelectOption>
          <NativeSelectOption v-for="s in servicos ?? []" :key="s.id" :value="s.id">{{ s.nome }}</NativeSelectOption>
        </NativeSelect>
        <FieldError v-if="erros.servico">{{ erros.servico }}</FieldError>
      </Field>

      <div id="marcar-dia" role="group" aria-label="Dia" tabindex="-1" class="flex flex-col gap-2">
        <span class="font-medium">Dia</span>
        <!-- O Calendar tem mais de um nó na raiz: o realce que desliza fica nesta caixa. -->
        <div v-deslizante="{ativo: '[data-selected]:not([data-outside-view])', classe: 'bg-primary ring-2 ring-inset ring-selected-border'}">
          <Calendar
            v-model="dia"
            locale="pt-BR"
            :default-placeholder="parseDate(hojeSP())"
            calendar-label="Dia do atendimento"
            weekday-format="short"
            prevent-deselect
          />
        </div>
        <FieldError v-if="erros.dia">{{ erros.dia }}</FieldError>
      </div>

      <div class="flex flex-col gap-2">
        <div
          v-if="data && horasDoDia.length"
          v-deslizante="{ativo: '[data-state=on]', classe: 'bg-primary ring-2 ring-inset ring-selected-border'}"
          role="group"
          :aria-label="`Horários livres em ${formatarDataLonga(data)}`"
          class="flex flex-wrap gap-2"
        >
          <Toggle v-for="h in horasDoDia" :key="h" :model-value="hora === h" @update:model-value="hora = h">{{ h }}</Toggle>
        </div>
        <Field>
          <FieldLabel for="marcar-hora">Hora</FieldLabel>
          <HoraCampo id="marcar-hora" v-model="hora" :invalido="!!erros.hora" />
          <FieldError v-if="erros.hora">{{ erros.hora }}</FieldError>
        </Field>
      </div>

      <fieldset class="flex flex-col gap-3">
        <legend class="font-medium">Cliente</legend>
        <div class="flex flex-wrap gap-2">
          <Button type="button" :variant="modo === 'existente' ? 'default' : 'secondary'" :aria-pressed="modo === 'existente'" @click="trocar('existente')">Cliente já cadastrada</Button>
          <Button type="button" :variant="modo === 'nova' ? 'default' : 'secondary'" :aria-pressed="modo === 'nova'" @click="trocar('nova')">Cliente nova</Button>
        </div>

        <template v-if="modo === 'existente'">
          <p v-if="escolhida" class="wrap-anywhere">Cliente escolhida: <strong>{{ escolhida.nome ?? 'Sem nome' }}</strong><template v-if="escolhida.celular"> · {{ escolhida.celular }}</template></p>
          <Field>
            <FieldLabel for="marcar-busca">Buscar por nome ou celular</FieldLabel>
            <Input id="marcar-busca" v-model="busca" autocomplete="off" :aria-invalid="!!erros.cliente" />
            <FieldError v-if="erros.cliente">{{ erros.cliente }}</FieldError>
          </Field>
          <ul v-if="resultados.length" class="flex flex-col gap-2">
            <li v-for="c in resultados" :key="c.cliente_id">
              <Button type="button" variant="secondary" class="wrap-anywhere" @click="escolhida = c">{{ c.nome ?? 'Sem nome' }}<template v-if="c.celular"> · {{ c.celular }}</template></Button>
            </li>
          </ul>
          <p v-else-if="busca.trim() && clientes" class="text-muted-foreground">Ninguém encontrado. Use “Cliente nova”.</p>
        </template>

        <template v-else>
          <Field>
            <FieldLabel for="marcar-nome">Nome</FieldLabel>
            <Input id="marcar-nome" v-model="nova.nome" maxlength="80" autocomplete="off" :aria-invalid="!!erros.nome" />
            <FieldError v-if="erros.nome">{{ erros.nome }}</FieldError>
          </Field>
          <Field>
            <FieldLabel for="marcar-celular">Celular</FieldLabel>
            <Input id="marcar-celular" v-model="nova.celular" type="tel" inputmode="tel" autocomplete="off" :aria-invalid="!!erros.celular" />
            <FieldError v-if="erros.celular">{{ erros.celular }}</FieldError>
          </Field>
          <Field>
            <FieldLabel for="marcar-email">E-mail (opcional)</FieldLabel>
            <Input id="marcar-email" v-model="nova.email" type="email" inputmode="email" maxlength="254" autocomplete="off" />
          </Field>
        </template>
      </fieldset>

      <Field>
        <FieldLabel for="marcar-preco">Preço (R$)</FieldLabel>
        <Input
          id="marcar-preco"
          :model-value="preco"
          inputmode="numeric"
          placeholder="R$ 0,00"
          :aria-invalid="!!erros.preco"
          @update:model-value="preco = mascaraReais(String($event))"
        />
        <FieldError v-if="erros.preco">{{ erros.preco }}</FieldError>
      </Field>

      <Button type="submit" size="lg" :disabled="enviando">Marcar horário</Button>
    </form>
  </div>
</template>
