<script setup lang="ts">
import {parseDate, type DateValue} from '@internationalized/date';
import {Check} from '@lucide/vue';
import {formatarDataLonga} from '@/features/agendamento/lib/agenda';
import {agruparPorDia} from '@/features/agendamento/lib/horarios';
import {resolverInicial, type Pedido} from '@/features/agendamento/lib/parametros';
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {primeiroNome as primeiroNomeDe, type Dados} from '@/features/agendamento/lib/validacao';
import FormularioConta from '@/features/conta/FormularioConta.vue';
import ResumoAgendamento from '@/features/agendamento/ResumoAgendamento.vue';
import {marca} from '@/data/marca';
import {buscarPorSlug} from '@/features/agendamento/lib/servicos';

const {pedido} = defineProps<{pedido: Pedido}>();

const {servicos, erro, carregar} = useServicos();
const {usuario, sair} = useSessao();

const PASSOS = ['Serviço', 'Dia e horário', 'Seus dados', 'Revisão'] as const;
const AVISOS = [
  'Escolha um serviço para continuar.',
  'Escolha o dia e o horário para continuar.',
  'Entre ou crie sua conta para continuar.',
];
const TITULOS = ['Qual serviço você quer?', 'Escolha o dia e o horário', 'Seus dados', 'Confira e confirme'];

const passo = ref(0);
const servicoId = ref(pedido.slug ?? ''); // slug do serviço; um slug que não existe é limpo em resolver()
const data = ref<string | null>(null);
const hora = ref('');
// Link com serviço: o passo inicial só se decide depois de ler os serviços e os horários dele.
const resolvido = ref(!pedido.slug);
// Dados pessoais só na memória da página: nada vai para localStorage, sessionStorage ou URL.
const dados = reactive<Dados>({nome: '', email: '', celular: '', aceite: false});
const enviando = ref(false);
const concluido = ref(false);
const aviso = ref('');
const titulo = useTemplateRef<HTMLHeadingElement>('titulo');

const servico = computed(() => buscarPorSlug(servicos.value ?? [], servicoId.value));
const {horarios, erro: erroHorarios, recarregar} = useHorarios(computed(() => servico.value?.id ?? null));
const porDia = computed(() => agruparPorDia(horarios.value ?? []));
const dias = computed(() => [...porDia.value.keys()]);
const horasDoDia = computed(() => (data.value ? (porDia.value.get(data.value) ?? []) : []));
const podeAvancar = computed(
  () =>
    (passo.value === 0 && !!servico.value) ||
    (passo.value === 1 && !!data.value && !!hora.value) ||
    (passo.value === 2 && !!usuario.value),
);

// Calendário do Reka trabalha com DateValue; o resto do fluxo, com 'AAAA-MM-DD'.
// Só são lidos com horários na tela, então `dias` não está vazio.
const minDia = computed(() => parseDate(dias.value[0]!));
const maxDia = computed(() => parseDate(dias.value[dias.value.length - 1]!));
const dia = computed({
  get: () => (data.value ? parseDate(data.value) : undefined),
  set: (v: DateValue | undefined) => {
    data.value = v ? v.toString() : null;
    hora.value = '';
  },
});
// O calendário abre no mês do primeiro dia com vaga (perto da virada do mês, o atual pode não ter nenhum).
const diaSemVaga = (d: DateValue) => !porDia.value.has(d.toString());

// Leva o foco ao título da etapa quando ela muda, para leitor de tela e teclado (não ao abrir a página).
const trocou = ref(false);
// Fixar o passo do link ao abrir não é "trocar de etapa": sem foco e sem animação.
let abrindo = false;
// O resumo só anima quando aparece (da etapa 0 para a 1), não ao abrir a página nem a cada etapa em que já está lá.
const mostrarResumo = computed(() => !!servico.value && passo.value > 0 && passo.value < 3);
const resumoEntra = ref(false);
// Por mudança de etapa (não por mostrarResumo): os serviços chegam depois, e isso não pode animar o resumo.
watch(passo, (p, o) => {
  const visivel = (n: number) => n > 0 && n < 3;
  if (!abrindo && visivel(p) !== visivel(o)) resumoEntra.value = visivel(p);
});
watch([passo, concluido], () => {
  if (abrindo) return;
  trocou.value = true;
  nextTick(() => titulo.value?.focus());
});

watch(
  [servicos, horarios],
  () => {
    if (resolvido.value || !servicos.value || (servico.value && !horarios.value)) return;
    const i = resolverInicial(pedido, servicos.value, horarios.value);
    abrindo = true;
    ({passo: passo.value, servicoId: servicoId.value, data: data.value, hora: hora.value} = i);
    resolvido.value = true;
    nextTick(() => (abrindo = false)); // depois dos observadores de passo
  },
  {immediate: true},
);
// Horários recarregados (outro serviço, "tentar de novo"): o dia ou a hora escolhidos podem ter deixado de existir.
watch(horarios, (h) => {
  if (!h || !resolvido.value || concluido.value) return;
  if (data.value && !porDia.value.has(data.value)) data.value = null;
  if (!horasDoDia.value.includes(hora.value)) hora.value = '';
});

function escolherServico(id: unknown) {
  aviso.value = '';
  servicoId.value = String(id);
  hora.value = '';
}

function escolherHora(h: string) {
  aviso.value = '';
  hora.value = h;
}

function voltarPara(etapa: unknown) {
  const i = Number(etapa) - 1;
  if (i >= passo.value) return;
  aviso.value = '';
  passo.value = i;
}

function avancar() {
  if (!podeAvancar.value) {
    aviso.value = AVISOS[passo.value] ?? '';
    return;
  }
  aviso.value = '';
  passo.value++;
}

// Última reserva enviada. Se a resposta se perdeu (internet, limite de tempo), o banco pode tê-la gravado: antes de
// enviar outra, os agendamentos da cliente dizem se ela já existe.
type Tentativa = {slug: string; nome: string; data: string; hora: string; inicio: string};
let tentativa: Tentativa | null = null;
const jaEstavaGravada = ref(false); // a cliente trocou a escolha, mas a reserva anterior tinha sido gravada
const PODE_TER_GRAVADO = ['REDE', 'HORARIO_INDISPONIVEL', 'LIMITE_AGENDAMENTOS'];

async function foiGravada(t: Tentativa) {
  const {data: linhas, error} = await useSupabase()
    .from('meus_agendamentos')
    .select('id')
    .eq('inicio', t.inicio)
    .eq('servico_nome', t.nome)
    .in('status', ['confirmado', 'reagendamento_pendente'])
    .limit(1);
  if (error) throw error;
  return linhas.length > 0;
}

function concluir(t: Tentativa) {
  jaEstavaGravada.value = t.slug !== servicoId.value || t.data !== data.value || t.hora !== hora.value;
  concluido.value = true;
  servicoId.value = t.slug;
  data.value = t.data;
  hora.value = t.hora;
}

async function confirmar() {
  const inicio = horarios.value?.find((h) => h.data === data.value && h.hora === hora.value)?.inicio;
  if (enviando.value || !servico.value || !data.value || !inicio) return;
  const {id, slug, nome, preco} = servico.value;
  const atual: Tentativa = {slug, nome, data: data.value, hora: hora.value, inicio};
  enviando.value = true;
  aviso.value = '';
  try {
    if (tentativa && (await foiGravada(tentativa))) return concluir(tentativa);
    tentativa = atual;
    const {error} = await useSupabase().rpc('criar_agendamento', {
      p_servico_id: id,
      p_data: atual.data,
      p_hora: atual.hora,
      p_preco_centavos: preco,
    });
    if (error) throw error;
    concluir(atual);
  } catch (e) {
    const {codigo, mensagem} = traduzirErro(e);
    if (tentativa === atual && PODE_TER_GRAVADO.includes(codigo) && (await foiGravada(atual).catch(() => false)))
      return concluir(atual);
    aviso.value = mensagem;
    if (codigo === 'HORARIO_INDISPONIVEL') {
      hora.value = '';
      passo.value = 1;
      recarregar();
    } else if (codigo === 'PRECO_ALTERADO') {
      await carregar();
      if (erro.value) aviso.value = traduzirErro({status: 0}).mensagem; // sem o preço novo na tela não há o que conferir
    } else if (codigo === 'NAO_AUTENTICADA') {
      passo.value = 2;
      sair(); // o token já não vale: zera a sessão local para o formulário pedir a entrada
    }
  } finally {
    enviando.value = false;
  }
}

function recomecar() {
  aviso.value = '';
  tentativa = null;
  concluido.value = false;
  passo.value = 0;
  servicoId.value = '';
  data.value = null;
  hora.value = '';
  limparDados();
}

function limparDados() {
  Object.assign(dados, {nome: '', email: '', celular: '', aceite: false});
}
// Sair (ou a sessão expirar) num computador compartilhado leva embora os dados pessoais; serviço e horário ficam.
watch(usuario, (u) => {
  if (u) return;
  limparDados();
  // A sessão acabou na revisão (expirou): sem conta não se confirma.
  if (passo.value === 3 && !concluido.value) {
    aviso.value = traduzirErro({message: 'NAO_AUTENTICADA'}).mensagem;
    passo.value = 2;
  }
});

const {contato} = useContato();
const primeiroNome = computed(() => primeiroNomeDe(dados.nome));
</script>

<template>
  <div v-if="concluido && servico && data" class="entrada flex flex-col gap-6">
    <h2 ref="titulo" tabindex="-1">{{ primeiroNome ? `Pronto, ${primeiroNome}.` : 'Pronto.' }}</h2>
    <Alert variant="success" role="status">
      <AlertTitle>{{ servico.nome }}: {{ formatarDataLonga(data) }}, às {{ hora }}</AlertTitle>
      <AlertDescription>
        Endereço: {{ contato.linha1 }}, {{ contato.linha2 }}.
      </AlertDescription>
    </Alert>
    <p v-if="jaEstavaGravada">
      Sua tentativa anterior já tinha sido gravada, então não marcamos o segundo horário. Para trocar, fale com a Rachel.
    </p>
    <p>Guarde este horário: não enviamos e-mail de confirmação.</p>
    <div class="flex flex-wrap gap-3">
      <Button size="lg" as-child><NuxtLink to="/meus-agendamentos">Ver meus agendamentos</NuxtLink></Button>
      <Button variant="secondary" size="lg" as-child><NuxtLink to="/">Voltar ao início</NuxtLink></Button>
      <Button variant="secondary" size="lg" @click="recomecar">Marcar outro horário</Button>
      <!-- Computador emprestado: a sessão em memória continuaria até fechar a página. -->
      <Button v-if="usuario" variant="secondary" size="lg" @click="sair">Sair desta conta</Button>
    </div>
    <p v-if="!usuario" role="status">Você saiu desta conta.</p>
  </div>

  <div v-else class="flex flex-col gap-8">
    <!-- Barras douradas nas etapas feitas e na atual. No celular só as barras;
         o nome da etapa fica para o leitor de tela. -->
    <Stepper
      :model-value="passo + 1"
      aria-label="Etapas do agendamento"
      :announce="(etapa: number, total: number) => `Etapa ${etapa} de ${total}`"
      class="grid w-full grid-cols-4 gap-1 sm:gap-2"
      @update:model-value="voltarPara"
    >
      <StepperItem
        v-for="(p, i) in PASSOS"
        :key="p"
        :step="i + 1"
        :disabled="i > passo"
        class="flex-col items-stretch"
      >
        <StepperTrigger class="flex w-full flex-col items-stretch gap-2 rounded-sm p-0 py-1 text-left">
          <span
            aria-hidden="true"
            :class="['h-1 w-full rounded-pill transicao-controle', i <= passo ? 'bg-indicator' : 'bg-border']"
          />
          <StepperTitle
            as="span"
            class="sr-only flex items-center gap-2 text-lg font-normal whitespace-normal sm:not-sr-only"
          >
            <span
              v-if="i < passo"
              class="flex size-5 shrink-0 items-center justify-center rounded-full bg-indicator text-surface"
            >
              <Check class="size-3.5" aria-hidden="true" />
            </span>
            <span
              v-else-if="i === passo"
              class="flex size-5 shrink-0 items-center justify-center rounded-full ring-2 ring-indicator ring-inset"
            >
              <span class="size-2 rounded-full bg-indicator" />
            </span>
            <span
              v-else
              class="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground tabular-nums"
            >
              {{ i + 1 }}
            </span>
            <span :class="[i === passo && 'font-semibold', i > passo && 'text-muted-foreground']">
              {{ ` ${p}` }}<span v-if="i < passo" class="sr-only">, concluída</span>
            </span>
          </StepperTitle>
        </StepperTrigger>
      </StepperItem>
    </Stepper>

    <div class="flex flex-col gap-8 lg:grid lg:grid-cols-3 lg:items-start">
      <Card class="py-0 lg:col-span-2">
        <div class="flex flex-col gap-6 p-4 md:p-6">
          <!-- Link com serviço: até saber o passo (serviços e horários lidos), só o esqueleto ou o erro com nova tentativa. -->
          <div v-if="!resolvido" :aria-busy="!erro && !erroHorarios" class="flex flex-col gap-6">
            <ErroServicos v-if="erro" @tentar="carregar" />
            <ErroServicos v-else-if="erroHorarios" assunto="os horários" @tentar="recarregar" />
            <template v-else>
              <span class="sr-only">Carregando…</span>
              <Skeleton class="h-64" />
            </template>
          </div>
          <!-- A chave refaz o bloco a cada etapa, e a entrada toca só depois da primeira troca (não ao abrir a
               página). Os botões ficam fora: o que a cliente acabou de tocar não pisca. -->
          <div v-else :key="passo" :class="['flex flex-col gap-6', trocou && 'entrada']">
            <h2 ref="titulo" tabindex="-1">{{ TITULOS[passo] }}</h2>

            <template v-if="passo === 0">
              <ErroServicos v-if="erro" @tentar="carregar" />
              <div v-else-if="!servicos" aria-busy="true">
                <span class="sr-only">Carregando…</span>
                <Skeleton class="h-64" />
              </div>
              <SemServicos v-else-if="!servicos.length" />
              <RadioGroup
                v-else
                :model-value="servicoId"
                aria-label="Serviço"
                class="gap-0"
                @update:model-value="escolherServico"
              >
                <Label
                  v-for="s in servicos"
                  :key="s.id"
                  :for="`servico-${s.slug}`"
                  class="flex cursor-pointer items-start gap-3 py-2 text-base leading-normal font-normal"
                >
                  <RadioGroupItem :id="`servico-${s.slug}`" :value="s.slug" class="mt-0.5" />
                  <span class="flex flex-1 flex-col gap-1">
                    <span>{{ s.nome }}</span>
                    <span class="text-supporting text-muted-foreground">{{ s.descricao }}</span>
                  </span>
                  <PrecoDuracao :preco="s.preco" :duracao-min="s.duracaoMin" :mostrar-duracao="s.mostrarDuracao" />
                </Label>
              </RadioGroup>
            </template>

            <div
              v-if="passo === 1 && servico"
              :aria-busy="!horarios && !erroHorarios"
              class="flex flex-col gap-6"
            >
              <ErroServicos v-if="erroHorarios" assunto="os horários" @tentar="recarregar" />
              <template v-else-if="!horarios">
                <span class="sr-only">Carregando…</span>
                <Skeleton class="h-64" />
              </template>
              <SemHorarios v-else-if="!horarios.length" />
              <div v-else class="flex flex-col gap-6 md:grid md:grid-cols-2 md:items-start">
                <div class="flex flex-col gap-2">
                  <span class="font-medium">Dia</span>
                  <!-- O Calendar tem mais de um nó na raiz: o realce que desliza fica nesta caixa. -->
                  <div
                    v-deslizante="{
                      ativo: '[data-selected]:not([data-outside-view])',
                      classe: 'bg-primary ring-2 ring-inset ring-selected-border',
                    }"
                  >
                    <Calendar
                      v-model="dia"
                      locale="pt-BR"
                      :min-value="minDia"
                      :max-value="maxDia"
                      :is-date-disabled="diaSemVaga"
                      :default-placeholder="dia ?? minDia"
                      calendar-label="Dia do atendimento"
                      weekday-format="short"
                      prevent-deselect
                    />
                  </div>
                  <p class="text-supporting text-muted-foreground">
                    Dias sem horário livre para {{ servico.nome.toLowerCase() }} ficam desativados.
                  </p>
                </div>
                <div class="flex flex-col gap-2">
                  <p v-if="!data" class="text-muted-foreground">Escolha um dia para ver os horários.</p>
                  <template v-else>
                    <span class="font-medium">Horários livres em {{ formatarDataLonga(data) }}</span>
                    <!-- Botões soltos (não um grupo de rádio): quebram de linha quando há muitos horários. -->
                    <div
                      v-deslizante="{ativo: '[data-state=on]', classe: 'bg-primary ring-2 ring-inset ring-selected-border'}"
                      role="group"
                      :aria-label="`Horários livres em ${formatarDataLonga(data)}`"
                      class="flex flex-wrap gap-2"
                    >
                      <Toggle
                        v-for="h in horasDoDia"
                        :key="h"
                        :model-value="hora === h"
                        @update:model-value="escolherHora(h)"
                      >
                        {{ h }}
                      </Toggle>
                    </div>
                  </template>
                </div>
              </div>
            </div>

            <FormularioConta v-if="passo === 2" v-model:dados="dados" @entrou="avancar" />

            <div v-if="passo === 3 && servico && data" class="flex flex-col gap-5">
              <ResumoAgendamento
                :servico="servico.nome"
                :data="data"
                :hora="hora"
                :duracao-min="servico.duracaoMin"
:mostrar-duracao="servico.mostrarDuracao"
                :preco="servico.preco"
              />
              <Alert variant="info" role="note">
                <AlertTitle
                  >Cancelamento e reagendamento até {{ marca.prazoCancelamentoHoras }} h antes</AlertTitle
                >
                <AlertDescription>Depois desse prazo, fale direto com a Rachel.</AlertDescription>
              </Alert>
            </div>
          </div>

          <Alert v-if="aviso" variant="warning" class="entrada">
            <AlertDescription>{{ aviso }}</AlertDescription>
          </Alert>
          <div v-if="resolvido" class="flex flex-row-reverse flex-wrap justify-end gap-3">
            <Button v-if="passo < 2 || (passo === 2 && usuario)" size="lg" @click="avancar">Continuar</Button>
            <SegurarParaConfirmar v-else-if="passo === 3 && usuario" size="lg" :aria-busy="enviando" @confirmar="confirmar">
              Segure para confirmar
            </SegurarParaConfirmar>
            <AvisoEnvio :ativo="enviando" />
            <Button v-if="passo > 0" variant="secondary" size="lg" @click="voltarPara(passo)">Voltar</Button>
          </div>
        </div>
      </Card>

      <Card
        v-if="servico && mostrarResumo"
        :class="['hidden bg-muted px-6 lg:flex', resumoEntra && 'entrada']"
      >
        <div class="flex flex-col gap-3">
          <h2>Resumo</h2>
          <ResumoAgendamento
            :servico="servico.nome"
            :data="data"
            :hora="hora"
            :duracao-min="servico.duracaoMin"
:mostrar-duracao="servico.mostrarDuracao"
            :preco="servico.preco"
          />
        </div>
      </Card>
    </div>
  </div>
</template>
