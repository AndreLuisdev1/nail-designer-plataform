<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {formatarDataLonga} from '@/features/agendamento/lib/agenda';
import {formatarInicio} from '@/features/conta/lib/agendamentos';
import HoraCampo from './HoraCampo.vue';
import {coberta, copiarSemana, cruza, foraDoHorizonte, semanasVazias, trechoDe, type Faixa} from './lib/faixas';
import {hojeSP, limiteSP, semanaDe, somarDias} from './lib/semana';

type Linha = Faixa & {id: number};
type Reserva = {id: string; inicio: string; fim: string; servico_nome: string; cliente_nome: string | null};
type Form = {data: string; antiga: Linha | null; inicio: string; fim: string};
type Confirmacao = {pergunta: string; reservas: Reserva[]; executar: () => Promise<void>};

const supabase = useSupabasePainel();
const hoje = ref(hojeSP());
const semana = ref(semanaDe(hoje.value));
const faixas = ref<Linha[]>([]);
const proximas = ref<Linha[]>([]);
const diasAbertos = ref(30);
// Início da semana que está na tela: enquanto não for a escolhida, mostra o esqueleto em vez de dias "sem horário".
const carregada = ref('');
const falhou = ref(false);
const erro = ref('');
const aviso = ref('');
const ocupado = ref(false);
const form = ref<Form | null>(null);
const erroForm = ref('');
const confirmacao = ref<Confirmacao | null>(null);

const passada = computed(() => semana.value.fim < hoje.value);
const travado = computed(() => ocupado.value || !!confirmacao.value);
const vazias = computed(() => semanasVazias(proximas.value, hoje.value));
const doDia = (data: string) => faixas.value.filter((f) => f.data === data);
const horas = (f: Faixa) => `${f.horaInicio}–${f.horaFim}`;
const nomeDaSemana = (inicio: string) =>
  `Semana de ${formatarDataLonga(inicio)} a ${formatarDataLonga(somarDias(inicio, 6))}`;

async function buscarFaixas(de: string, ate: string): Promise<Linha[]> {
  const {data, error} = await supabase
    .from('faixas_atendimento')
    .select('id,data,hora_inicio,hora_fim')
    .gte('data', de)
    .lte('data', ate)
    .order('data')
    .order('hora_inicio');
  if (error) throw error;
  return data.map((f) => ({
    id: f.id as number,
    data: f.data as string,
    horaInicio: (f.hora_inicio as string).slice(0, 5),
    horaFim: (f.hora_fim as string).slice(0, 5),
  }));
}

async function reservas(de: string, ate: string): Promise<Reserva[]> {
  const {data, error} = await supabase
    .from('agenda_admin')
    .select('id, inicio, fim, servico_nome, cliente_nome')
    .in('status', ['confirmado', 'reagendamento_pendente'])
    .gte('inicio', limiteSP(de))
    .lt('inicio', limiteSP(somarDias(ate, 1)))
    .order('inicio');
  if (error) throw error;
  return data as Reserva[];
}

let pedido = 0;
async function carregar() {
  const meu = ++pedido;
  hoje.value = hojeSP();
  const {inicio, fim} = semana.value;
  try {
    const [daSemana, adiante, cfg] = await Promise.all([
      buscarFaixas(inicio, fim),
      buscarFaixas(hoje.value, somarDias(semanaDe(hoje.value).inicio, 34)),
      supabase.from('configuracoes').select('dias_abertos').single(),
    ]);
    if (cfg.error) throw cfg.error;
    if (meu !== pedido) return; // chegou depois de a Rachel já ter mudado de semana
    faixas.value = daSemana;
    proximas.value = adiante;
    diasAbertos.value = cfg.data.dias_abertos as number;
    carregada.value = inicio;
    falhou.value = false;
  } catch (e) {
    if (meu !== pedido) return;
    carregada.value = '';
    falhou.value = true;
    erro.value = traduzirErro(e).mensagem;
  }
}
onMounted(carregar);

function irPara(data: string) {
  semana.value = semanaDe(data);
  form.value = null;
  erro.value = '';
  aviso.value = '';
  carregar();
}

function tentarDeNovo() {
  erro.value = '';
  falhou.value = false;
  carregar();
}

const focar = async (id: string) => {
  await nextTick();
  document.getElementById(id)?.focus();
};

async function agir(acao: () => Promise<void>) {
  if (ocupado.value) return;
  ocupado.value = true;
  erro.value = '';
  aviso.value = '';
  try {
    await acao();
  } catch (e) {
    // a semana na tela pode estar velha (outro aparelho): relê antes, para o aviso não ser trocado pelo da carga
    await carregar();
    erro.value = traduzirErro(e).mensagem;
    await focar('horarios-erro');
  } finally {
    ocupado.value = false;
  }
}

async function perguntar(c: Confirmacao) {
  confirmacao.value = c;
  await focar('horarios-confirmacao');
}

function desistir() {
  confirmacao.value = null;
  focar('horarios-semana');
}

function confirmar() {
  const c = confirmacao.value;
  if (!c) return;
  confirmacao.value = null;
  agir(c.executar);
}

async function terminar(mensagem: string) {
  form.value = null;
  aviso.value = mensagem;
  await carregar();
  await focar('horarios-semana');
}

// Escrita que a RLS ignora (faixa já apagada, ou o dia acabou de passar) não devolve erro, só zero linhas.
async function conferir(r: {data: unknown[] | null; error: unknown}, data: string) {
  if (r.error) throw r.error;
  if (r.data?.length) return;
  throw data < hojeSP() ? {code: 'P0001', message: 'FAIXA_PASSADA'} : new Error('faixa não encontrada');
}

// Reservas que estão na faixa antiga e deixariam de caber numa faixa do dia.
async function afetadas(antiga: Linha, nova: Faixa | null): Promise<Reserva[]> {
  const depois = [...doDia(antiga.data).filter((f) => f.id !== antiga.id), ...(nova ? [nova] : [])];
  return (await reservas(antiga.data, antiga.data)).filter((r) => {
    const t = trechoDe(r);
    return cruza(t, antiga) && !coberta(t, depois);
  });
}

async function abrirForm(data: string, antiga: Linha | null) {
  form.value = {data, antiga, inicio: antiga?.horaInicio ?? '', fim: antiga?.horaFim ?? ''};
  erroForm.value = '';
  erro.value = '';
  aviso.value = '';
  await focar('faixa-inicio');
}

function salvar() {
  const f = form.value;
  if (!f || travado.value) return;
  erroForm.value = !f.inicio || !f.fim ? 'Preencha o início e o fim.' : f.fim <= f.inicio ? 'A hora de fim precisa ser depois da de início.' : '';
  if (erroForm.value) return focar('faixa-inicio');
  const campos = {data: f.data, hora_inicio: f.inicio, hora_fim: f.fim};
  const {antiga} = f;
  const gravar = async () => {
    if (antiga) await conferir(await supabase.from('faixas_atendimento').update(campos).eq('id', antiga.id).select('id'), f.data);
    else {
      const {error} = await supabase.from('faixas_atendimento').insert(campos);
      if (error) throw error;
    }
    await terminar('Faixa salva.');
  };
  agir(async () => {
    const fora = antiga ? await afetadas(antiga, {data: f.data, horaInicio: f.inicio, horaFim: f.fim}) : [];
    if (fora.length) await perguntar({pergunta: 'Há reserva fora do novo horário. Salvar assim mesmo?', reservas: fora, executar: gravar});
    else await gravar();
  });
}

function remover(faixa: Linha) {
  const apagar = async () => {
    await conferir(await supabase.from('faixas_atendimento').delete().eq('id', faixa.id).select('id'), faixa.data);
    await terminar('Faixa removida.');
  };
  agir(async () => {
    form.value = null;
    const fora = await afetadas(faixa, null);
    if (fora.length) await perguntar({pergunta: 'Há reserva nesta faixa. Remover assim mesmo?', reservas: fora, executar: apagar});
    else await apagar();
  });
}

function copiar() {
  const {inicio, fim} = semana.value;
  agir(async () => {
    form.value = null;
    const dia = hojeSP();
    const de = inicio > dia ? inicio : dia;
    const [origem, destino] = await Promise.all([
      buscarFaixas(somarDias(inicio, -7), somarDias(fim, -7)),
      buscarFaixas(de, fim),
    ]);
    const novas = copiarSemana(origem, inicio, dia);
    // Cópia vazia nunca apaga a semana de destino.
    if (!novas.length) {
      erro.value = 'A semana anterior não tem faixas para copiar nos dias de hoje em diante.';
      await focar('horarios-erro');
      return;
    }
    const substituir = async () => {
      const {error} = await supabase.rpc('admin_substituir_faixas', {
        p_de: de,
        p_ate: fim,
        p_faixas: novas.map((f) => ({data: f.data, hora_inicio: f.horaInicio, hora_fim: f.horaFim})),
      });
      if (error) throw error;
      await terminar('Semana copiada.');
    };
    const fora = (await reservas(de, fim)).filter((r) => !coberta(trechoDe(r), novas));
    if (!destino.length && !fora.length) return substituir();
    await perguntar({
      pergunta: destino.length ? 'Substituir as faixas desta semana pelas da anterior?' : 'Há reserva fora das faixas copiadas. Copiar assim mesmo?',
      reservas: fora,
      executar: substituir,
    });
  });
}
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col gap-5 p-4 md:p-6">
    <h1>Horários da semana</h1>

    <div class="flex flex-wrap items-center gap-2">
      <Button variant="secondary" :disabled="travado" @click="irPara(somarDias(semana.inicio, -7))">Semana anterior</Button>
      <Button variant="secondary" :disabled="travado" @click="irPara(hojeSP())">Semana atual</Button>
      <Button variant="secondary" :disabled="travado" @click="irPara(somarDias(semana.inicio, 7))">Semana seguinte</Button>
    </div>
    <h2 id="horarios-semana" tabindex="-1">{{ nomeDaSemana(semana.inicio) }}</h2>

    <div v-if="erro" id="horarios-erro" tabindex="-1">
      <Alert variant="warning" role="alert">
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>
    </div>
    <p role="status" class="text-muted-foreground">{{ aviso }}</p>

    <div
      v-if="confirmacao"
      id="horarios-confirmacao"
      tabindex="-1"
      role="group"
      aria-label="Confirmação"
      class="flex flex-col gap-3 rounded-md border border-border p-3"
    >
      <p class="font-medium">{{ confirmacao.pergunta }}</p>
      <template v-if="confirmacao.reservas.length">
        <p>Reservas (continuam marcadas, nada muda nelas):</p>
        <ul class="flex flex-col gap-2">
          <li v-for="r in confirmacao.reservas" :key="r.id" class="wrap-anywhere">
            {{ formatarInicio(r.inicio) }} · {{ r.cliente_nome ?? 'Sem nome' }} · {{ r.servico_nome }}
          </li>
        </ul>
      </template>
      <div class="flex flex-wrap gap-2">
        <SegurarParaConfirmar @confirmar="confirmar">Segure para confirmar</SegurarParaConfirmar>
        <Button variant="secondary" @click="desistir">Voltar</Button>
      </div>
    </div>

    <div v-if="falhou"><Button variant="secondary" @click="tentarDeNovo">Tentar de novo</Button></div>
    <div v-else-if="carregada !== semana.inicio" aria-busy="true">
      <span class="sr-only">Carregando…</span><Skeleton class="h-40" />
    </div>
    <template v-else>
      <p v-if="passada" class="text-muted-foreground">Semana que já passou: só para consulta.</p>
      <div v-else><Button :disabled="travado" @click="copiar">Copiar a semana anterior</Button></div>

      <section v-for="(d, n) in semana.dias" :key="d" :aria-labelledby="`dia-${d}`" :style="{'--ordem': n}" class="entrada flex flex-col gap-2">
        <h3 :id="`dia-${d}`">{{ formatarDataLonga(d) }}</h3>
        <p v-if="!doDia(d).length" class="text-muted-foreground">Sem horários neste dia.</p>
        <p v-else-if="d >= hoje && foraDoHorizonte(d, hoje, diasAbertos)" class="text-muted-foreground">
          Além dos {{ diasAbertos }} dias abertos: o site ainda não mostra estas faixas.
        </p>
        <ul v-if="doDia(d).length" class="flex flex-col gap-2">
          <li v-for="f in doDia(d)" :key="f.id" class="flex flex-wrap items-center gap-2">
            <span class="flex-1 font-medium">{{ horas(f) }}</span>
            <template v-if="d >= hoje">
              <Button variant="secondary" :disabled="travado" :aria-label="`Editar faixa ${horas(f)}, ${formatarDataLonga(d)}`" @click="abrirForm(d, f)"
                >Editar</Button
              >
              <Button variant="secondary" :disabled="travado" :aria-label="`Remover faixa ${horas(f)}, ${formatarDataLonga(d)}`" @click="remover(f)"
                >Remover</Button
              >
            </template>
          </li>
        </ul>

        <form v-if="form?.data === d" novalidate class="flex flex-col gap-3" @submit.prevent="salvar">
          <Field>
            <FieldLabel for="faixa-inicio">Início</FieldLabel>
            <HoraCampo id="faixa-inicio" v-model="form.inicio" :invalido="!!erroForm" />
          </Field>
          <Field>
            <FieldLabel for="faixa-fim">Fim</FieldLabel>
            <HoraCampo id="faixa-fim" v-model="form.fim" :invalido="!!erroForm" />
            <FieldError v-if="erroForm">{{ erroForm }}</FieldError>
          </Field>
          <div class="flex flex-wrap gap-2">
            <Button type="submit" :disabled="travado">Salvar faixa</Button>
            <Button type="button" variant="secondary" :disabled="travado" @click="form = null">Cancelar</Button>
          </div>
        </form>
        <div v-else-if="d >= hoje">
          <Button variant="secondary" :disabled="travado" :aria-label="`Adicionar faixa em ${formatarDataLonga(d)}`" @click="abrirForm(d, null)"
            >Adicionar faixa</Button
          >
        </div>
      </section>

      <section aria-labelledby="semanas-vazias" class="flex flex-col gap-2">
        <h2 id="semanas-vazias">Próximas semanas sem horário</h2>
        <p v-if="!vazias.length" class="text-muted-foreground">As próximas 4 semanas têm horário.</p>
        <ul v-else class="flex flex-col gap-2">
          <li v-for="s in vazias" :key="s">
            <Button variant="secondary" class="h-auto whitespace-normal" :disabled="travado" @click="irPara(s)">{{ nomeDaSemana(s) }}</Button>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
