<script setup lang="ts">
import {parseDate, type DateValue} from '@internationalized/date';
import {
  aplicarCupom,
  formatarDataLonga,
  horariosLivres,
  proximosDias,
  type Agora,
} from '@/features/agendamento/lib/agenda';
import type {Inicial} from '@/features/agendamento/lib/parametros';
import {validarDados, type Dados} from '@/features/agendamento/lib/validacao';
import ResumoAgendamento from '@/features/agendamento/ResumoAgendamento.vue';
import {cupons, expediente, regras, reservasDeExemplo} from '@/data/agenda-exemplo';
import {marca} from '@/data/marca';
import {buscarServico, servicos} from '@/data/servicos';

const {agora, inicial} = defineProps<{agora: Agora; inicial: Inicial}>();

const PASSOS = ['Serviço', 'Dia e horário', 'Seus dados', 'Revisão'] as const;
const TITULOS = ['Qual serviço você quer?', 'Escolha o dia e o horário', 'Seus dados', 'Confira e confirme'];

const passo = ref(inicial.passo);
const servicoId = ref(inicial.servicoId);
const data = ref<string | null>(inicial.data);
const hora = ref(inicial.hora);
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

const servico = computed(() => buscarServico(servicoId.value));
const dias = proximosDias(agora.data, regras.diasAbertos, expediente, true);
const reservas = reservasDeExemplo(dias);
const livres = (d: string) =>
  servico.value
    ? horariosLivres({...regras, data: d, duracaoMin: servico.value.duracaoMin, expediente, reservas, agora})
    : [];
const horasDoDia = computed(() => (data.value ? livres(data.value) : []));
const diasComHorario = computed(() => new Set(dias.filter((d) => livres(d).length > 0)));
const valorFinal = computed(() => (cupom.value?.ok ? cupom.value.valorFinal : (servico.value?.preco ?? 0)));
const podeAvancar = computed(
  () =>
    (passo.value === 0 && !!servico.value) ||
    (passo.value === 1 && !!data.value && !!hora.value) ||
    passo.value === 2,
);

// Calendário do Reka trabalha com DateValue; o resto do fluxo, com 'AAAA-MM-DD'.
const minDia = parseDate(dias[0]!);
const maxDia = parseDate(dias[dias.length - 1]!);
const dia = computed({
  get: () => (data.value ? parseDate(data.value) : undefined),
  set: (v: DateValue | undefined) => {
    data.value = v ? v.toString() : null;
    hora.value = '';
  },
});
// Abre no mês do primeiro dia com vaga (perto da virada do mês, o mês atual pode não ter nenhum).
const primeiroComVaga = computed(() => parseDate(dias.find((d) => diasComHorario.value.has(d)) ?? dias[0]!));
const diaSemVaga = (d: DateValue) => !diasComHorario.value.has(d.toString());

// Leva o foco ao título da etapa quando ela muda, para leitor de tela e teclado (não ao abrir a página).
watch([passo, concluido], () => nextTick(() => titulo.value?.focus()));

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
    servicoId: servico.value.id,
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

const primeiroNome = computed(() => dados.nome.trim().split(/\s+/)[0]);
const erroId = (campo: keyof Dados) => (erros.value[campo] ? `erro-${campo}` : undefined);
</script>

<template>
  <div v-if="concluido && servico && data" class="flex flex-col gap-6">
    <h2 ref="titulo" tabindex="-1">Pronto, {{ primeiroNome }}.</h2>
    <Alert variant="success" role="status">
      <AlertTitle>{{ servico.nome }}: {{ formatarDataLonga(data) }}, às {{ hora }}</AlertTitle>
      <AlertDescription>
        Endereço: {{ marca.endereco.linha1 }}, {{ marca.endereco.linha2 }}. Avisos por e-mail ou WhatsApp
        ainda estão em definição.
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
    <Stepper
      :model-value="passo + 1"
      aria-label="Etapas do agendamento"
      :announce="(etapa: number, total: number) => `Etapa ${etapa} de ${total}`"
      class="flex w-full items-center gap-2"
      @update:model-value="voltarPara"
    >
      <StepperItem
        v-for="(p, i) in PASSOS"
        :key="p"
        :step="i + 1"
        :disabled="i > passo"
        class="flex flex-1 items-center gap-2 last:flex-none"
      >
        <StepperTrigger class="flex items-center gap-2 rounded-pill">
          <!-- Número e nome no título: o botão se chama "1 Serviço" (no celular o nome fica só para leitor de tela). -->
          <StepperTitle as="span" class="flex items-center gap-2">
            <StepperIndicator>{{ i + 1 }}</StepperIndicator>
            <span class="sr-only sm:not-sr-only">{{ ` ${p}` }}</span>
          </StepperTitle>
        </StepperTrigger>
        <StepperSeparator v-if="i < PASSOS.length - 1" class="h-px flex-1" />
      </StepperItem>
    </Stepper>

    <div class="flex flex-col gap-8 lg:grid lg:grid-cols-3 lg:items-start">
      <Card class="py-0 lg:col-span-2">
        <div class="flex flex-col gap-6 p-4 md:p-6">
          <h2 ref="titulo" tabindex="-1">{{ TITULOS[passo] }}</h2>

          <RadioGroup
            v-if="passo === 0"
            :model-value="servicoId"
            aria-label="Serviço"
            class="gap-0 divide-y divide-border"
            @update:model-value="escolherServico"
          >
            <Label
              v-for="s in servicos"
              :key="s.id"
              :for="`servico-${s.id}`"
              class="flex cursor-pointer items-start gap-3 py-4 text-base leading-normal font-normal"
            >
              <RadioGroupItem :id="`servico-${s.id}`" :value="s.id" class="mt-0.5" />
              <span class="flex flex-1 flex-col gap-1">
                <span class="font-semibold">{{ s.nome }}</span>
                <span class="text-muted-foreground">{{ s.descricao }}</span>
              </span>
              <PrecoDuracao :preco="s.preco" :duracao-min="s.duracaoMin" />
            </Label>
          </RadioGroup>

          <div
            v-if="passo === 1 && servico"
            class="flex flex-col gap-6 md:grid md:grid-cols-2 md:items-start"
          >
            <div class="flex flex-col gap-2">
              <span class="font-medium">Dia</span>
              <Calendar
                v-model="dia"
                locale="pt-BR"
                :min-value="minDia"
                :max-value="maxDia"
                :is-date-disabled="diaSemVaga"
                :default-placeholder="dia ?? primeiroComVaga"
                calendar-label="Dia do atendimento"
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
                <Exemplo label="Horários de exemplo" />
              </template>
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
              <FieldLabel for="nome">Nome</FieldLabel>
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
              <FieldLabel for="email">E-mail</FieldLabel>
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
              <FieldLabel for="celular">Celular com DDD</FieldLabel>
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
              <FieldDescription id="celular-dica">Só para avisos sobre o seu horário.</FieldDescription>
              <FieldError v-if="erros.celular" id="erro-celular">{{ erros.celular }}</FieldError>
            </Field>
            <div class="flex flex-col gap-2">
              <div class="flex flex-wrap items-end gap-2">
                <Field class="w-56">
                  <FieldLabel for="cupom">Cupom (opcional)</FieldLabel>
                  <Input
                    id="cupom"
                    :model-value="cupomTexto"
                    autocapitalize="characters"
                    @update:model-value="((cupomTexto = String($event).slice(0, 30)), (cupom = null))"
                  />
                </Field>
                <Button type="button" size="lg" :disabled="!cupomTexto.trim() || !servico" @click="aplicar">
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
                  Li e aceito os termos de uso e estou ciente da política de privacidade.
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

          <p v-if="aviso" role="alert" class="font-medium">{{ aviso }}</p>
          <div class="flex flex-row-reverse flex-wrap justify-end gap-3">
            <Button v-if="passo < 3" size="lg" @click="avancar">Continuar</Button>
            <Button v-else size="lg" :disabled="enviando" :aria-busy="enviando" @click="confirmar">
              Confirmar agendamento
            </Button>
            <Button v-if="passo > 0" variant="secondary" size="lg" @click="passo--">Voltar</Button>
          </div>
        </div>
      </Card>

      <Card v-if="servico && passo > 0 && passo < 3" class="hidden bg-muted px-6 lg:flex">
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
