<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {formatarPreco} from '@/features/agendamento/lib/agenda';
import {formatarInicio, rotuloStatus} from '@/features/conta/lib/agendamentos';
import {buscarClientes, type ClienteResumo} from './lib/marcar';
import {hojeSP} from './lib/semana';

type Cliente = ClienteResumo & {
  origem: 'cadastro' | 'manual';
  total_agendamentos: number;
  ultimo_agendamento: string | null;
};
type Reserva = {id: string; inicio: string; servico_nome: string; status: string; valor_final_centavos: number};

const supabase = useSupabasePainel();
const lista = ref<Cliente[] | null>(null);
const falhou = ref(false);
const busca = ref('');
const aberta = ref<Cliente | null>(null);
const historico = ref<Reserva[] | null>(null);
const falhouHistorico = ref(false);
const modo = ref<'ver' | 'editar' | 'apagar' | 'senha'>('ver');
const comConta = ref(new Set<string>());
// A senha provisória só existe aqui, na memória da tela: some ao trocar de ficha, voltar ou sair da página.
const provisoria = ref('');
const f = reactive({nome: '', celular: '', email: ''});
const erros = ref<Record<string, string>>({});
const erro = ref('');
const aviso = ref('');
const cortada = ref(false);
const ocupado = ref(false);

const visiveis = computed(() => (busca.value.trim() ? buscarClientes(lista.value ?? [], busca.value) : (lista.value ?? [])));
const nomeDe = (c: Cliente) => c.nome ?? 'Sem nome';
const origemDe = (c: Cliente) => (c.origem === 'manual' ? 'Manual' : 'Conta');
// O histórico atravessa anos: aqui a data leva o ano.
const quando = (iso: string) => formatarInicio(iso).replace(' às', `/${hojeSP(new Date(iso)).slice(0, 4)} às`);
const focar = (id: string) => nextTick(() => document.getElementById(id)?.focus());

// A view não diz quem foi anonimizada: os ids que ainda valem vêm de `clientes`.
// shortcut: a lista inteira vem de uma vez (limite do PostgREST, 1000 linhas), trocar por busca no servidor se passar disso.
async function carregar() {
  falhou.value = false;
  const [resumo, validas, sessao] = await Promise.all([
    supabase
      .from('resumo_clientes')
      .select('cliente_id, nome, celular, email, origem, total_agendamentos, ultimo_agendamento')
      .order('nome'),
    supabase.from('clientes').select('id, user_id').is('anonimizado_em', null),
    supabase.auth.getSession(),
  ]);
  const falha = resumo.error ?? validas.error;
  if (falha) {
    falhou.value = true;
    erro.value = traduzirErro(falha).mensagem;
    return;
  }
  erro.value = '';
  cortada.value = resumo.data!.length >= 1000 || validas.data!.length >= 1000;
  const ids = new Set((validas.data ?? []).map((c) => c.id as string));
  // "tem conta" é o user_id, não a origem: ficha manual pode ter sido vinculada a uma conta
  // A própria ficha da administradora fica fora; a de outra quem recusa é o banco.
  const eu = sessao.data.session?.user.id;
  comConta.value = new Set((validas.data ?? []).filter((c) => c.user_id && c.user_id !== eu).map((c) => c.id as string));
  lista.value = (resumo.data as Cliente[]).filter((c) => ids.has(c.cliente_id));
}
onMounted(carregar);

async function carregarHistorico(id: string) {
  historico.value = null;
  falhouHistorico.value = false;
  const {data, error} = await supabase
    .from('agenda_admin')
    .select('id, inicio, servico_nome, status, valor_final_centavos')
    .eq('cliente_id', id)
    .order('inicio', {ascending: false});
  if (aberta.value?.cliente_id !== id) return; // chegou depois de trocar de ficha
  if (error) falhouHistorico.value = true;
  else historico.value = data as Reserva[];
}

function abrir(c: Cliente) {
  aberta.value = c;
  modo.value = 'ver';
  erro.value = '';
  aviso.value = '';
  provisoria.value = '';
  carregarHistorico(c.cliente_id);
  focar('ficha-titulo');
}

function voltar() {
  aberta.value = null;
  erro.value = '';
  aviso.value = '';
  provisoria.value = '';
  focar('clientes-titulo');
}

function cancelar() {
  modo.value = 'ver';
  erro.value = '';
  focar('ficha-titulo');
}

// A ficha sumiu (apagada em outro aparelho): volta com a lista atualizada. voltar e carregar limpam o erro, por isso a ordem.
async function falha(error: unknown) {
  const {codigo, mensagem} = traduzirErro(error);
  if (codigo === 'CLIENTE_NAO_ENCONTRADO') {
    voltar();
    await carregar();
  }
  erro.value = mensagem;
}

function editar() {
  const c = aberta.value!;
  Object.assign(f, {nome: c.nome ?? '', celular: c.celular ?? '', email: c.email ?? ''});
  erros.value = {};
  erro.value = '';
  modo.value = 'editar';
  focar('cli-nome');
}

function pedirApagar() {
  erro.value = '';
  modo.value = 'apagar';
  focar('apagar-confirmacao');
}

function pedirSenha() {
  erro.value = '';
  aviso.value = '';
  provisoria.value = '';
  modo.value = 'senha';
  focar('senha-confirmacao');
}

async function redefinir() {
  if (ocupado.value) return;
  ocupado.value = true;
  erro.value = '';
  const {data, error} = await supabase.functions.invoke<{senha: string}>('redefinir-senha', {
    body: {cliente_id: aberta.value!.cliente_id},
  });
  ocupado.value = false;
  if (error || !data?.senha) {
    const status = (error?.context as Response | undefined)?.status;
    erro.value =
      status === 401
        ? traduzirErro({message: 'NAO_AUTENTICADA'}).mensagem
        : status === 404
          ? 'Não dá para redefinir a senha desta ficha.'
          : 'Não foi possível redefinir a senha. Tente de novo: a senha antiga pode já não valer.';
    return;
  }
  provisoria.value = data.senha;
  modo.value = 'ver';
  focar('senha-titulo');
}

async function copiar() {
  aviso.value = '';
  try {
    await navigator.clipboard.writeText(provisoria.value);
    aviso.value = 'Senha copiada.';
  } catch {
    erro.value = 'Não deu para copiar. Selecione a senha e copie à mão.';
  }
}

async function salvar() {
  if (ocupado.value) return;
  erro.value = '';
  const e: Record<string, string> = {};
  const digitos = f.celular.replace(/\D/g, '');
  if (f.nome.trim().length < 2) e.nome = 'Digite o nome, com pelo menos 2 letras.';
  // vazio vale: o banco aceita ficha manual sem celular; o +55 é ele quem tira
  if (f.celular.trim() && !/^(55)?[1-9]\d{9,10}$/.test(digitos)) e.celular = 'Digite o celular com DDD, por exemplo 11 91234-5678.';
  erros.value = e;
  if (Object.keys(e).length) {
    await focar(e.nome ? 'cli-nome' : 'cli-celular');
    return;
  }
  ocupado.value = true;
  const {data, error} = await supabase.rpc('admin_atualizar_cliente_manual', {
    p_cliente_id: aberta.value!.cliente_id,
    p_nome: f.nome.trim(),
    p_celular: f.celular,
    p_email: f.email.trim() || null,
  });
  ocupado.value = false;
  if (error) {
    const {codigo, mensagem} = traduzirErro(error);
    if (codigo !== 'EMAIL_INVALIDO') return falha(error);
    erros.value = {email: mensagem};
    await focar('cli-email');
    return;
  }
  // o banco devolve o que gravou (celular só com dígitos)
  const {nome, celular, email} = data as Cliente;
  Object.assign(aberta.value!, {nome, celular, email});
  modo.value = 'ver';
  focar('ficha-titulo');
}

async function apagar() {
  if (ocupado.value) return;
  ocupado.value = true;
  erro.value = '';
  const id = aberta.value!.cliente_id;
  const {error} = await supabase.rpc('admin_anonimizar_ficha_manual', {p_cliente_id: id});
  ocupado.value = false;
  if (error) return falha(error);
  lista.value = (lista.value ?? []).filter((c) => c.cliente_id !== id);
  historico.value = null;
  busca.value = '';
  voltar();
  aviso.value = 'Dados apagados. Horários futuros, se havia, foram cancelados.';
}
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col gap-5 p-4 md:p-6">
    <h1 id="clientes-titulo" tabindex="-1">Clientes</h1>

    <p role="status">{{ aviso }}</p>
    <Alert v-if="erro" variant="warning" role="alert">
      <AlertDescription>{{ erro }}</AlertDescription>
    </Alert>

    <Alert v-if="cortada && !aberta" variant="warning">
      <AlertDescription>A lista chegou ao limite de 1000 clientes: algumas podem não aparecer aqui.</AlertDescription>
    </Alert>

    <template v-if="aberta">
      <div><Button variant="secondary" :disabled="ocupado" @click="voltar">Voltar para a lista</Button></div>
      <h2 id="ficha-titulo" tabindex="-1" class="wrap-anywhere">{{ nomeDe(aberta) }}</h2>

      <form v-if="modo === 'editar'" novalidate class="flex flex-col gap-5" @submit.prevent="salvar">
        <Field>
          <FieldLabel for="cli-nome">Nome</FieldLabel>
          <Input id="cli-nome" v-model="f.nome" maxlength="80" autocomplete="off" :aria-invalid="!!erros.nome" />
          <FieldError v-if="erros.nome">{{ erros.nome }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="cli-celular">Celular</FieldLabel>
          <Input id="cli-celular" v-model="f.celular" type="tel" inputmode="tel" autocomplete="off" :aria-invalid="!!erros.celular" />
          <FieldError v-if="erros.celular">{{ erros.celular }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="cli-email">E-mail (opcional)</FieldLabel>
          <Input id="cli-email" v-model="f.email" type="email" inputmode="email" maxlength="254" autocomplete="off" :aria-invalid="!!erros.email" />
          <FieldError v-if="erros.email">{{ erros.email }}</FieldError>
        </Field>
        <div class="flex flex-wrap gap-2">
          <Button type="submit" :disabled="ocupado">Salvar dados</Button>
          <Button type="button" variant="secondary" :disabled="ocupado" @click="cancelar">Cancelar</Button>
        </div>
      </form>

      <template v-else>
        <div class="flex flex-col">
          <span>Origem: {{ origemDe(aberta) }}</span>
          <span>Celular: {{ aberta.celular ?? 'não informado' }}</span>
          <span class="wrap-anywhere">E-mail: {{ aberta.email ?? 'não informado' }}</span>
        </div>
        <template v-if="comConta.has(aberta.cliente_id)">
          <div v-if="provisoria" data-sem-puxar role="group" aria-labelledby="senha-titulo" class="flex flex-col gap-3 rounded-md border border-border p-3">
            <h3 id="senha-titulo" tabindex="-1">Senha provisória</h3>
            <code class="wrap-anywhere select-all" data-testid="senha-provisoria">{{ provisoria }}</code>
            <p>
              Mande pelo WhatsApp e peça para ela trocar em "Meus dados". Ela some quando você sair desta tela e não dá
              para ver de novo.
            </p>
            <div><Button variant="secondary" @click="copiar">Copiar senha</Button></div>
          </div>
          <div v-if="modo === 'senha'" id="senha-confirmacao" role="group" aria-labelledby="redefinir-titulo" tabindex="-1" class="flex flex-col gap-3">
            <Alert variant="warning">
              <AlertTitle id="redefinir-titulo" class="wrap-anywhere">Redefinir a senha de {{ nomeDe(aberta) }}?</AlertTitle>
              <AlertDescription>
                A senha antiga deixa de funcionar. Confira pelo WhatsApp que é a própria cliente antes.
                Se sair desta tela antes de a senha aparecer, será preciso redefinir de novo.
              </AlertDescription>
            </Alert>
            <div class="flex flex-wrap gap-2">
              <SegurarParaConfirmar :disabled="ocupado" @confirmar="redefinir">Segure para redefinir a senha</SegurarParaConfirmar>
              <Button variant="secondary" :disabled="ocupado" @click="cancelar">Cancelar</Button>
            </div>
          </div>
          <div v-else-if="modo === 'ver' && !provisoria"><Button variant="secondary" @click="pedirSenha">Redefinir senha</Button></div>
        </template>
        <p v-if="aberta.origem !== 'manual'" class="text-muted-foreground">
          Esta cliente tem conta: só ela altera ou apaga os próprios dados.
        </p>
        <div v-else-if="modo === 'ver'" class="flex flex-wrap gap-2">
          <Button variant="secondary" @click="editar">Editar dados</Button>
          <Button variant="secondary" @click="pedirApagar">Apagar dados desta cliente</Button>
        </div>
        <div v-else id="apagar-confirmacao" role="group" aria-labelledby="apagar-titulo" tabindex="-1" class="flex flex-col gap-3">
          <Alert variant="warning">
            <AlertTitle id="apagar-titulo" class="wrap-anywhere">Apagar os dados de {{ nomeDe(aberta) }}?</AlertTitle>
            <AlertDescription>
              <span v-if="aberta.celular">Celular: {{ aberta.celular }}.</span>
              Nome, celular e e-mail serão apagados, os horários futuros serão cancelados e o histórico fica sem
              identificação. Não dá para desfazer.
            </AlertDescription>
          </Alert>
          <div class="flex flex-wrap gap-2">
            <SegurarParaConfirmar :disabled="ocupado" @confirmar="apagar">Segure para apagar os dados</SegurarParaConfirmar>
            <Button variant="secondary" :disabled="ocupado" @click="cancelar">Cancelar</Button>
          </div>
        </div>
      </template>

      <h3>Histórico</h3>
      <div v-if="falhouHistorico" class="flex flex-col items-start gap-2">
        <p role="alert">Não foi possível carregar o histórico.</p>
        <Button variant="secondary" @click="carregarHistorico(aberta.cliente_id)">Tentar de novo</Button>
      </div>
      <div v-else-if="!historico" aria-busy="true"><span class="sr-only">Carregando…</span><Skeleton class="h-24" /></div>
      <p v-else-if="!historico.length" class="text-muted-foreground">Nenhuma reserva ainda.</p>
      <ul v-else class="flex flex-col gap-2">
        <li v-for="(r, n) in historico" :key="r.id" :style="{'--ordem': n}" class="entrada flex flex-col rounded-md border border-border p-3">
          <strong>{{ quando(r.inicio) }}</strong>
          <span class="wrap-anywhere">{{ r.servico_nome }} · {{ formatarPreco(r.valor_final_centavos) }}</span>
          <span>{{ rotuloStatus(r.status) }}</span>
        </li>
      </ul>
    </template>

    <template v-else>
      <div v-if="falhou"><Button variant="secondary" @click="carregar">Tentar de novo</Button></div>
      <div v-else-if="!lista" aria-busy="true"><span class="sr-only">Carregando…</span><Skeleton class="h-32" /></div>
      <p v-else-if="!lista.length" class="text-muted-foreground">Nenhuma cliente ainda.</p>
      <template v-else>
        <Field>
          <FieldLabel for="cli-busca">Buscar por nome ou celular</FieldLabel>
          <Input id="cli-busca" v-model="busca" autocomplete="off" />
        </Field>
        <p v-if="!visiveis.length" class="text-muted-foreground">Ninguém encontrado.</p>
        <ul v-else class="flex flex-col gap-2">
          <li v-for="(c, n) in visiveis" :key="c.cliente_id" :style="{'--ordem': n}" class="entrada flex flex-wrap items-center gap-3 rounded-md border border-border p-3">
            <div class="flex min-w-0 flex-1 flex-col">
              <strong class="wrap-anywhere">{{ nomeDe(c) }}</strong>
              <span class="text-muted-foreground">
                {{ origemDe(c) }} · {{ c.total_agendamentos }} {{ c.total_agendamentos === 1 ? 'reserva' : 'reservas' }}
              </span>
              <span v-if="c.ultimo_agendamento" class="text-muted-foreground">Última reserva: {{ quando(c.ultimo_agendamento) }}</span>
            </div>
            <Button variant="secondary" :aria-label="`Ver ficha de ${nomeDe(c)}`" @click="abrir(c)">Ver ficha</Button>
          </li>
        </ul>
      </template>
    </template>
  </div>
</template>
