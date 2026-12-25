<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {formatarDataLonga, formatarPreco} from '@/features/agendamento/lib/agenda';
import {rotuloStatus} from '@/features/conta/lib/agendamentos';
import {agruparPorDia, eNova, horaSP, selo, type LinhaAgenda} from './lib/agenda';
import {diaValido, hojeSP, limiteSP, semanaDe, somarDias} from './lib/semana';

const ULTIMA_VISITA = 'painel-ultima-visita';

// Ação por situação atual; o banco confere de novo (inclusive "concluído" só depois do horário).
const ACOES: Record<string, {para: string; rotulo: string}[]> = {
  confirmado: [
    {para: 'concluido', rotulo: 'Marcar concluído'},
    {para: 'faltou', rotulo: 'Marcar faltou'},
  ],
  concluido: [
    {para: 'faltou', rotulo: 'Marcar faltou'},
    {para: 'confirmado', rotulo: 'Voltar para confirmado'},
  ],
  faltou: [
    {para: 'concluido', rotulo: 'Marcar concluído'},
    {para: 'confirmado', rotulo: 'Voltar para confirmado'},
  ],
  cancelado: [{para: 'confirmado', rotulo: 'Voltar para confirmado'}],
};

const supabase = useSupabasePainel();
const modo = ref<'semana' | 'dia'>('semana');
// Ao voltar de "Marcar", `?dia=` leva a agenda ao dia da nova reserva.
const diaPedido = useRoute().query.dia;
const dia = ref(typeof diaPedido === 'string' && diaValido(diaPedido) ? diaPedido : hojeSP());
const linhas = ref<LinhaAgenda[]>([]);
const carregando = ref(true);
const falhou = ref(false); // sem a leitura, um dia vazio pareceria dia livre
const erro = ref('');
const ocupado = ref(false);
const cancelando = ref<string | null>(null);
const motivo = ref('');

// Lida uma vez ao abrir; é a visita anterior que define o "Nova" desta sessão de uso.
let ultimaVisita: string | null = null;
try {
  ultimaVisita = localStorage.getItem(ULTIMA_VISITA);
} catch {
  /* sem armazenamento: nada é marcado como novo */
}

const dias = computed(() => (modo.value === 'semana' ? semanaDe(dia.value).dias : [dia.value]));
const porDia = computed(() => agruparPorDia(linhas.value));
const passo = computed(() => (modo.value === 'semana' ? 7 : 1));
const hoje = hojeSP();
const unidade = computed(() => (modo.value === 'semana' ? 'Semana' : 'Dia'));

let pedido = 0;
async function carregar() {
  const meu = ++pedido;
  carregando.value = true;
  const inicioDaCarga = new Date().toISOString();
  const de = limiteSP(dias.value[0]!);
  const ate = limiteSP(somarDias(dias.value.at(-1)!, 1));
  const [agenda, criadas] = await Promise.all([
    supabase
      .from('agenda_admin')
      .select('id, inicio, fim, status, servico_nome, valor_final_centavos, cliente_nome, cliente_celular')
      .gte('inicio', de).lt('inicio', ate),
    supabase.from('agendamentos').select('id, criado_em').gte('inicio', de).lt('inicio', ate),
  ]);
  if (meu !== pedido) return; // chegou depois de a Rachel já ter mudado de semana
  const falha = agenda.error ?? criadas.error;
  falhou.value = !!falha;
  erro.value = falha ? traduzirErro(falha).mensagem : '';
  const quando = new Map((criadas.data ?? []).map((c) => [c.id as string, c.criado_em as string]));
  linhas.value = falha ? [] : (agenda.data ?? []).map((l) => ({...l, criado_em: quando.get(l.id) ?? l.inicio}) as LinhaAgenda);
  carregando.value = false;
  if (!falha) gravarVisita(inicioDaCarga);
}

// Semana ou dia novo: as linhas antigas saem para o esqueleto aparecer.
watch(
  [modo, dia],
  () => {
    linhas.value = [];
    carregar();
  },
  {immediate: true},
);

// Só o instante da visita fica no aparelho, nunca dado de cliente. Gravado só depois de a agenda carregar, e o "Nova"
// desta tela continua valendo o que foi lido ao abrir.
function gravarVisita(quando: string) {
  try {
    localStorage.setItem(ULTIMA_VISITA, quando);
  } catch {
    /* sem armazenamento */
  }
}

async function mudar(l: LinhaAgenda, status: string, porque?: string) {
  if (ocupado.value) return;
  ocupado.value = true;
  erro.value = '';
  const {error} = await supabase.rpc('admin_alterar_status', {
    p_agendamento_id: l.id,
    p_status: status,
    p_motivo: porque?.trim() || null,
  });
  ocupado.value = false;
  if (!error) cancelando.value = null;
  await carregar();
  if (!error) return;
  // depois de recarregar, que limpa o aviso
  erro.value = traduzirErro(error).mensagem;
  await nextTick();
  document.getElementById('agenda-erro')?.focus();
}

async function abrirCancelar(id: string) {
  cancelando.value = id;
  motivo.value = '';
  await nextTick();
  document.getElementById(`motivo-${id}`)?.focus();
}

// O banco recusa concluir/faltar antes do início; aqui nem se oferece.
const acoesDe = (l: LinhaAgenda) =>
  (ACOES[l.status] ?? []).filter((a) => !['concluido', 'faltou'].includes(a.para) || Date.parse(l.inicio) <= Date.now());
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
    <h1>Agenda</h1>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div v-deslizante="{ativo: '[data-state=on]', classe: 'bg-primary ring-2 ring-inset ring-selected-border'}" role="group" aria-label="Ver a agenda por" class="flex gap-2">
        <Toggle :model-value="modo === 'dia'" @update:model-value="modo = 'dia'">Dia</Toggle>
        <Toggle :model-value="modo === 'semana'" @update:model-value="modo = 'semana'">Semana</Toggle>
      </div>
      <div class="flex gap-2">
        <Button variant="secondary" @click="dia = somarDias(dia, -passo)">{{ unidade }} anterior</Button>
        <Button variant="secondary" @click="dia = hojeSP()">Hoje</Button>
        <Button variant="secondary" @click="dia = somarDias(dia, passo)">{{ unidade }} seguinte</Button>
      </div>
    </div>

    <div v-if="erro" id="agenda-erro" tabindex="-1">
      <Alert variant="warning" role="alert" class="entrada">
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>
    </div>

    <Skeleton v-if="carregando && !linhas.length" class="h-40" />
    <div v-else-if="falhou"><Button variant="secondary" @click="carregar">Tentar de novo</Button></div>
    <div v-else class="flex flex-col gap-8" :aria-busy="carregando">
      <section v-for="(d, i) in dias" :key="d" class="entrada flex flex-col gap-3" :style="{'--ordem': i}">
        <h2 class="flex flex-wrap items-baseline gap-x-3">
          {{ formatarDataLonga(d) }}
          <span v-if="d === hoje" class="text-label font-medium text-accent-text">Hoje</span>
        </h2>
        <p v-if="!porDia.get(d)" class="text-muted-foreground">Sem reservas neste dia.</p>
        <ul v-else class="flex flex-col gap-3">
          <li v-for="l in porDia.get(d)" :key="l.id">
            <Card class="p-0">
              <CardContent class="flex gap-4 p-4">
                <div class="flex w-20 flex-none flex-col items-center gap-1 border-r border-border pr-4">
                  <span class="font-display text-heading-3 tabular-nums">{{ horaSP(l.inicio) }}</span>
                  <span class="text-supporting whitespace-nowrap text-muted-foreground tabular-nums">até {{ horaSP(l.fim) }}</span>
                </div>
                <div class="flex min-w-0 flex-1 flex-col gap-3">
                  <div class="flex flex-wrap items-center gap-2">
                    <Badge :variant="selo(l.status)"><span class="sr-only">Situação: </span>{{ rotuloStatus(l.status) }}</Badge>
                    <Badge v-if="eNova(l.criado_em, ultimaVisita)" variant="novo">Nova</Badge>
                  </div>
                  <p class="wrap-anywhere font-semibold">
                    {{ l.servico_nome }}
                    <span class="font-normal text-muted-foreground">· {{ formatarPreco(l.valor_final_centavos) }}</span>
                  </p>
                  <p class="wrap-anywhere">
                    {{ l.cliente_nome ?? 'Sem nome' }}
                    <template v-if="l.cliente_celular">
                      ·
                      <a
                        :href="`https://wa.me/55${l.cliente_celular}`"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="link inline-flex min-h-11 items-center px-2 text-link hover:text-link-hover"
                        >{{ l.cliente_celular }}</a
                      >
                    </template>
                  </p>

                  <form v-if="cancelando === l.id" class="flex flex-col gap-3" @submit.prevent>
                    <Field>
                      <FieldLabel :for="`motivo-${l.id}`">Motivo do cancelamento (opcional)</FieldLabel>
                      <Input :id="`motivo-${l.id}`" v-model="motivo" maxlength="500" />
                    </Field>
                    <div class="flex flex-wrap gap-2">
                      <SegurarParaConfirmar :disabled="ocupado" @confirmar="mudar(l, 'cancelado', motivo)">Segure para cancelar</SegurarParaConfirmar>
                      <Button type="button" variant="secondary" @click="cancelando = null">Voltar</Button>
                    </div>
                  </form>
                  <div v-else-if="acoesDe(l).length || l.status === 'confirmado'" class="flex flex-wrap gap-2">
                    <Button
                      v-for="a in acoesDe(l)"
                      :key="a.para"
                      variant="secondary"
                      :disabled="ocupado"
                      @click="mudar(l, a.para)"
                      >{{ a.rotulo }}</Button
                    >
                    <Button v-if="l.status === 'confirmado'" variant="secondary" :disabled="ocupado" @click="abrirCancelar(l.id)"
                      >Cancelar reserva</Button
                    >
                  </div>
                </div>
              </CardContent>
            </Card>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
