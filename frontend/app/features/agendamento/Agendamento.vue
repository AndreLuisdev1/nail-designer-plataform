<script setup lang="ts">
import {parseDate, type DateValue} from '@internationalized/date';
import {Check} from '@lucide/vue';
import {aplicarCupom, formatarDataLonga, type Agora} from '@/features/agendamento/lib/agenda';
import {agruparPorDia} from '@/features/agendamento/lib/horarios';
import {resolverInicial, type Pedido} from '@/features/agendamento/lib/parametros';
import {primeiroNome as primeiroNomeDe, validarDados, type Dados} from '@/features/agendamento/lib/validacao';
import ResumoAgendamento from '@/features/agendamento/ResumoAgendamento.vue';
import {cupons} from '@/data/agenda-exemplo';
import {marca} from '@/data/marca';
import {buscarPorSlug} from '@/features/agendamento/lib/servicos';

const {agora, pedido} = defineProps<{agora: Agora; pedido: Pedido}>();

const {servicos, erro, carregar} = useServicos();

const PASSOS = ['Serviço', 'Dia e horário', 'Seus dados', 'Revisão'] as const;
const TITULOS = ['Qual serviço você quer?', 'Escolha o dia e o horário', 'Seus dados', 'Confira e confirme'];

const passo = ref(0);
const servicoId = ref(pedido.slug ?? ''); // slug do serviço; um slug que não existe é limpo em resolver()
const data = ref<string | null>(null);
const hora = ref('');
// Link com serviço: o passo inicial só se decide depois de ler os serviços e os horários dele.
const resolvido = ref(!pedido.slug);
// Dados pessoais só na memória da página: nada vai para localStorage, sessionStorage ou URL.
const dados = reactive<Dados>({nome: '', email: '', celular: '', aceite: false});
const promo = ref(false);
const erros = ref<Partial<Record<keyof Dados, string>>>({});
const cupomTexto = ref('');
const cupom = ref<ReturnType<typeof aplicarCupom> | null>(null);
const enviando = ref(false);
const concluido = ref(false);
const aviso = ref('');
const titulo = useTemplateRef<HTMLHeadingElement>('titulo');

const servico = computed(() => buscarPorSlug(servicos.value ?? [], servicoId.value));
const {horarios, erro: erroHorarios, recarregar} = useHorarios(computed(() => servico.value?.id ?? null));
const porDia = computed(() => agruparPorDia(horarios.value ?? []));
const dias = computed(() => [...porDia.value.keys()]);
const horasDoDia = computed(() => (data.value ? (porDia.value.get(data.value) ?? []) : []));
const valorFinal = computed(() => (cupom.value?.ok ? cupom.value.valorFinal : (servico.value?.preco ?? 0)));
const podeAvancar = computed(
  () =>
    (passo.value === 0 && !!servico.value) ||
    (passo.value === 1 && !!data.value && !!hora.value) ||
    passo.value === 2,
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
  if (!h || !resolvido.value) return;
  if (data.value && !porDia.value.has(data.value)) data.value = null;
  if (!horasDoDia.value.includes(hora.value)) hora.value = '';
});

function escolherServico(id: unknown) {
  aviso.value = '';
  servicoId.value = String(id);
  hora.value = '';
  cupom.value = null;
}

function escolherHora(h: string) {
  aviso.value = '';
  hora.value = h;
}

function voltarPara(etapa: unknown) {
  const i = Number(etapa) - 1;
  if (i < passo.value) passo.value = i;
}

function aplicar() {
  if (!servico.value) return;
  cupom.value = aplicarCupom({
    codigo: cupomTexto.value,
    servicoId: servico.value.slug,
    preco: servico.value.preco,
    cupons,
    hoje: agora.data,
  });
}

function avancar() {
  if (!podeAvancar.value) {
    aviso.value =
      passo.value === 0 ? 'Escolha um serviço para continuar.' : 'Escolha o dia e o horário para continuar.';
    return;
  }
  aviso.value = '';
  if (passo.value === 2) {
    erros.value = validarDados(dados);
    if (Object.keys(erros.value).length) {
      nextTick(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
  }
  passo.value++;
}

async function confirmar() {
  if (enviando.value) return;
  enviando.value = true;
  // Demonstração: nada é enviado nem guardado.
  await new Promise((r) => setTimeout(r, 700));
  enviando.value = false;
  concluido.value = true;
}

function recomecar() {
  concluido.value = false;
  passo.value = 0;
  servicoId.value = '';
  data.value = null;
  hora.value = '';
  Object.assign(dados, {nome: '', email: '', celular: '', aceite: false});
  promo.value = false;
  cupom.value = null;
  cupomTexto.value = '';
  erros.value = {};
}

const primeiroNome = computed(() => primeiroNomeDe(dados.nome));
const erroId = (campo: keyof Dados) => (erros.value[campo] ? `erro-${campo}` : undefined);
</script>

<template>
  <div v-if="concluido && servico && data" class="entrada flex flex-col gap-6">
    <h2 ref="titulo" tabindex="-1">{{ primeiroNome ? `Pronto, ${primeiroNome}.` : 'Pronto.' }}</h2>
    <Alert variant="success" role="status">
      <AlertTitle>{{ servico.nome }}: {{ formatarDataLonga(data) }}, às {{ hora }}</AlertTitle>
      <AlertDescription>
        Endereço: {{ marca.endereco.linha1 }}, {{ marca.endereco.linha2 }}. Avisos por e-mail ainda estão em
        definição.
      </AlertDescription>
    </Alert>
    <Alert variant="warning" role="note">
      <AlertTitle>Isto é uma demonstração</AlertTitle>
      <AlertDescription>
        Nenhum horário foi reservado e nada do que você digitou foi enviado ou guardado.
      </AlertDescription>
    </Alert>
    <div class="flex flex-wrap gap-3">
      <Button size="lg" as-child><NuxtLink to="/">Voltar ao início</NuxtLink></Button>
      <Button variant="secondary" size="lg" @click="recomecar">Marcar outro horário</Button>
    </div>
  </div>

  <div v-else class="flex flex-col gap-8">
    <!-- Barras como no site anterior: dourada nas etapas feitas e na atual. No celular só as barras;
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
            <Skeleton v-else class="h-64" />
          </div>
          <!-- A chave refaz o bloco a cada etapa, e a entrada toca só depois da primeira troca (não ao abrir a
               página). Os botões ficam fora: o que a cliente acabou de tocar não pisca. -->
          <div v-else :key="passo" :class="['flex flex-col gap-6', trocou && 'entrada']">
            <h2 ref="titulo" tabindex="-1">{{ TITULOS[passo] }}</h2>

            <template v-if="passo === 0">
              <ErroServicos v-if="erro" @tentar="carregar" />
              <Skeleton v-else-if="!servicos" class="h-64" />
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
                  <PrecoDuracao :preco="s.preco" :duracao-min="s.duracaoMin" />
                </Label>
              </RadioGroup>
            </template>

            <div
              v-if="passo === 1 && servico"
              :aria-busy="!horarios && !erroHorarios"
              class="flex flex-col gap-6"
            >
              <ErroServicos v-if="erroHorarios" assunto="os horários" @tentar="recarregar" />
              <Skeleton v-else-if="!horarios" class="h-64" />
              <SemHorarios v-else-if="!horarios.length" />
              <div v-else class="flex flex-col gap-6 md:grid md:grid-cols-2 md:items-start">
                <div class="flex flex-col gap-2">
                  <span class="font-medium">Dia</span>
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

            <form v-if="passo === 2" novalidate class="flex flex-col gap-5" @submit.prevent="avancar">
              <p class="text-muted-foreground">
                Usamos seus dados só para confirmar e lembrar o horário. Veja a
                <NuxtLink to="/privacidade" class="link text-link hover:text-link-hover"
                  >política de privacidade</NuxtLink
                >.
              </p>
              <Field>
                <FieldLabel for="nome"
                  >Nome <span class="font-normal text-muted-foreground">(obrigatório)</span></FieldLabel
                >
                <Input
                  id="nome"
                  :model-value="dados.nome"
                  autocomplete="name"
                  autocapitalize="words"
                  required
                  :aria-invalid="!!erros.nome"
                  :aria-describedby="erroId('nome')"
                  @update:model-value="dados.nome = String($event).slice(0, 80)"
                />
                <FieldError v-if="erros.nome" id="erro-nome">{{ erros.nome }}</FieldError>
              </Field>
              <Field>
                <FieldLabel for="email"
                  >E-mail <span class="font-normal text-muted-foreground">(obrigatório)</span></FieldLabel
                >
                <Input
                  id="email"
                  type="email"
                  :model-value="dados.email"
                  autocomplete="email"
                  inputmode="email"
                  autocapitalize="off"
                  required
                  :aria-invalid="!!erros.email"
                  :aria-describedby="erroId('email')"
                  @update:model-value="dados.email = String($event).slice(0, 254)"
                />
                <FieldError v-if="erros.email" id="erro-email">{{ erros.email }}</FieldError>
              </Field>
              <Field>
                <FieldLabel for="celular"
                  >Celular com DDD
                  <span class="font-normal text-muted-foreground">(obrigatório)</span></FieldLabel
                >
                <FieldDescription id="celular-dica">Só para avisos sobre o seu horário.</FieldDescription>
                <Input
                  id="celular"
                  type="tel"
                  :model-value="dados.celular"
                  autocomplete="tel-national"
                  inputmode="tel"
                  required
                  :aria-invalid="!!erros.celular"
                  :aria-describedby="['celular-dica', erroId('celular')].filter(Boolean).join(' ')"
                  @update:model-value="dados.celular = String($event).slice(0, 20)"
                />
                <FieldError v-if="erros.celular" id="erro-celular">{{ erros.celular }}</FieldError>
              </Field>
              <div class="flex flex-col gap-2">
                <div class="flex flex-wrap items-end gap-2">
                  <Field class="w-56">
                    <FieldLabel for="cupom"
                      >Cupom <span class="font-normal text-muted-foreground">(opcional)</span></FieldLabel
                    >
                    <Input
                      id="cupom"
                      :model-value="cupomTexto"
                      autocapitalize="characters"
                      @update:model-value="((cupomTexto = String($event).slice(0, 30)), (cupom = null))"
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    :disabled="!cupomTexto.trim() || !servico"
                    @click="aplicar"
                  >
                    Aplicar
                  </Button>
                </div>
                <p v-if="cupom" role="status" :class="['font-medium', cupom.ok && 'text-accent-text']">
                  {{ cupom.mensagem }}
                </p>
                <p class="text-supporting text-muted-foreground">Cupom de exemplo para testar: BEMVINDA10.</p>
              </div>
              <Field orientation="horizontal" class="items-start">
                <Checkbox
                  id="aceite"
                  :model-value="dados.aceite"
                  required
                  :aria-invalid="!!erros.aceite"
                  :aria-describedby="erroId('aceite')"
                  class="mt-0.5"
                  @update:model-value="dados.aceite = $event === true"
                />
                <div class="flex flex-col gap-1">
                  <FieldLabel for="aceite" class="text-base font-normal">
                    <span
                      >Li e aceito os termos de uso e estou ciente da política de privacidade.
                      <span class="font-normal text-muted-foreground">(obrigatório)</span></span
                    >
                  </FieldLabel>
                  <FieldError v-if="erros.aceite" id="erro-aceite">{{ erros.aceite }}</FieldError>
                </div>
              </Field>
              <Field orientation="horizontal" class="items-start">
                <Checkbox
                  id="promo"
                  :model-value="promo"
                  aria-describedby="promo-dica"
                  class="mt-0.5"
                  @update:model-value="promo = $event === true"
                />
                <div class="flex flex-col gap-1">
                  <FieldLabel for="promo" class="text-base font-normal">
                    Quero receber promoções por e-mail.
                  </FieldLabel>
                  <FieldDescription id="promo-dica">Opcional. Você pode sair quando quiser.</FieldDescription>
                </div>
              </Field>
            </form>

            <div v-if="passo === 3 && servico && data" class="flex flex-col gap-5">
              <ResumoAgendamento
                :servico="servico.nome"
                :data="data"
                :hora="hora"
                :duracao-min="servico.duracaoMin"
                :preco="servico.preco"
                :valor-final="valorFinal"
              />
              <Alert variant="info" role="note">
                <AlertTitle
                  >Cancelamento e reagendamento até {{ marca.prazoCancelamentoHoras }} h antes</AlertTitle
                >
                <AlertDescription>Depois desse prazo, fale direto com a Rachel.</AlertDescription>
              </Alert>
            </div>
          </div>

          <p v-if="aviso" role="alert" class="entrada font-medium">{{ aviso }}</p>
          <div v-if="resolvido" class="flex flex-row-reverse flex-wrap justify-end gap-3">
            <Button v-if="passo < 3" size="lg" @click="avancar">Continuar</Button>
            <Button v-else size="lg" :aria-busy="enviando" @click="confirmar"> Confirmar agendamento </Button>
            <Button v-if="passo > 0" variant="secondary" size="lg" @click="passo--">Voltar</Button>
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
            :preco="servico.preco"
            :valor-final="valorFinal"
          />
        </div>
      </Card>
    </div>
  </div>
</template>
