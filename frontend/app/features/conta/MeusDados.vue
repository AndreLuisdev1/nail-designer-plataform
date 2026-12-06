<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {validarNomeCelular, validarSenha} from '@/features/agendamento/lib/validacao';

type Secao = 'dados' | 'promo' | 'senha' | 'baixar';

const emit = defineEmits<{expirou: []}>();
const {usuario, sair} = useSessao();

const nome = ref('');
const celular = ref('');
const senhaNova = ref('');
const promo = ref(false);
const carregado = ref(false);
const falhaAoCarregar = ref(false);
const erros = ref<Partial<Record<'nome' | 'celular' | 'senha', string>>>({});
const ocupado = reactive<Record<Secao, boolean>>({dados: false, promo: false, senha: false, baixar: false});
const erro = reactive<Record<Secao, string>>({dados: '', promo: '', senha: '', baixar: ''});
const aviso = reactive<Record<Secao, string>>({dados: '', promo: '', senha: '', baixar: ''});

// Resposta que chega depois de sair (ou de trocar de conta) não pode mexer em nada: o componente já não existe.
let ativo = true;
onBeforeUnmount(() => {
  ativo = false;
  senhaNova.value = '';
});

const erroId = (campo: keyof typeof erros.value) =>
  erros.value[campo] ? `meus-dados-erro-${campo}` : undefined;
const focarInvalido = () =>
  nextTick(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

async function tratar(e: unknown): Promise<string> {
  const {codigo, mensagem} = traduzirErro(e);
  if (codigo === 'NAO_AUTENTICADA') {
    emit('expirou'); // antes de sair: ao sair o componente desmonta e o evento se perderia
    await sair(); // o token já não vale: zera a sessão local
  }
  return mensagem;
}

/** Uma ação por vez em cada seção; `acao` devolve o aviso de sucesso e só roda o resto se o componente seguir vivo. */
async function executar(secao: Secao, acao: () => Promise<string | undefined>) {
  if (ocupado[secao]) return;
  ocupado[secao] = true;
  erro[secao] = '';
  aviso[secao] = '';
  try {
    const ok = await acao();
    if (ativo) aviso[secao] = ok ?? '';
  } catch (e) {
    if (ativo) erro[secao] = await tratar(e);
  } finally {
    ocupado[secao] = false;
  }
}

async function carregar() {
  falhaAoCarregar.value = false;
  carregado.value = false;
  try {
    const supabase = useSupabase();
    const [cliente, consentimento] = await Promise.all([
      supabase.from('clientes').select('nome,celular').single(),
      supabase
        .from('consentimentos')
        .select('concedido')
        .eq('tipo', 'promocoes_email')
        .order('registrado_em', {ascending: false})
        .limit(1),
    ]);
    if (cliente.error) throw cliente.error;
    if (consentimento.error) throw consentimento.error;
    if (!ativo) return;
    nome.value = cliente.data.nome ?? '';
    celular.value = cliente.data.celular ?? '';
    promo.value = consentimento.data[0]?.concedido ?? false;
    carregado.value = true;
  } catch (e) {
    if (!ativo) return;
    if (traduzirErro(e).codigo === 'NAO_AUTENTICADA') await tratar(e);
    else falhaAoCarregar.value = true;
  }
}

const salvarDados = () =>
  executar('dados', async () => {
    erros.value = {...validarNomeCelular({nome: nome.value, celular: celular.value})};
    if (Object.keys(erros.value).length) return void focarInvalido();
    const {data, error} = await useSupabase().rpc('atualizar_meus_dados', {
      p_nome: nome.value,
      p_celular: celular.value,
    });
    if (error) throw error;
    if (!ativo) return;
    nome.value = data.nome ?? nome.value; // o banco devolve o celular já normalizado
    celular.value = data.celular ?? celular.value;
    return 'Dados salvos.';
  });

const trocarPromocoes = () =>
  executar('promo', async () => {
    const {data, error} = await useSupabase().rpc('definir_consentimento_promocoes', {
      p_concedido: !promo.value,
    });
    if (error) throw error;
    if (!ativo) return;
    promo.value = data.concedido;
    return promo.value ? 'Promoções por e-mail ligadas.' : 'Promoções por e-mail desligadas.';
  });

const alterarSenha = () =>
  executar('senha', async () => {
    const msg = validarSenha(senhaNova.value);
    erros.value = msg ? {senha: msg} : {};
    if (msg) return void focarInvalido();
    const {error} = await useSupabase().auth.updateUser({password: senhaNova.value});
    if (error) throw error;
    senhaNova.value = '';
    return 'Senha alterada.';
  });

const baixarDados = () =>
  executar('baixar', async () => {
    const {data, error} = await useSupabase().rpc('exportar_meus_dados');
    if (error) throw error;
    if (!ativo) return; // não entregar os dados de quem já saiu
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], {type: 'application/json;charset=utf-8'}),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'meus-dados.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url));
    return 'Arquivo meus-dados.json gerado.';
  });

onMounted(carregar);
</script>

<template>
  <section aria-labelledby="meus-dados-titulo" class="flex flex-col gap-6">
    <h2 id="meus-dados-titulo">Meus dados</h2>

    <ErroServicos v-if="falhaAoCarregar" assunto="seus dados" @tentar="carregar" />
    <div v-else-if="!carregado" aria-busy="true" class="flex flex-col gap-3">
      <span class="sr-only">Carregando…</span>
      <Skeleton class="h-24" />
      <Skeleton class="h-24" />
    </div>
    <div v-else class="entrada flex flex-col gap-8">
      <form novalidate class="flex flex-col gap-5" @submit.prevent="salvarDados">
        <h3>Nome e celular</h3>
        <Field>
          <FieldLabel for="meus-dados-email">E-mail</FieldLabel>
          <FieldDescription id="meus-dados-email-dica">
            O e-mail é o da sua conta e não pode ser alterado aqui.
          </FieldDescription>
          <Input
            id="meus-dados-email"
            type="email"
            :model-value="usuario?.email"
            readonly
            autocomplete="email"
            aria-describedby="meus-dados-email-dica"
          />
        </Field>
        <Field>
          <FieldLabel for="meus-dados-nome">Nome</FieldLabel>
          <Input
            id="meus-dados-nome"
            :model-value="nome"
            autocomplete="name"
            autocapitalize="words"
            required
            :aria-invalid="!!erros.nome"
            :aria-describedby="erroId('nome')"
            @update:model-value="nome = String($event).slice(0, 80)"
          />
          <FieldError v-if="erros.nome" id="meus-dados-erro-nome">{{ erros.nome }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="meus-dados-celular">Celular com DDD</FieldLabel>
          <Input
            id="meus-dados-celular"
            type="tel"
            :model-value="celular"
            autocomplete="tel-national"
            inputmode="tel"
            required
            :aria-invalid="!!erros.celular"
            :aria-describedby="erroId('celular')"
            @update:model-value="celular = String($event).slice(0, 20)"
          />
          <FieldError v-if="erros.celular" id="meus-dados-erro-celular">{{ erros.celular }}</FieldError>
        </Field>
        <Alert v-if="erro.dados" variant="warning">
          <AlertDescription>{{ erro.dados }}</AlertDescription>
        </Alert>
        <Alert v-if="aviso.dados" variant="success" role="status">
          <AlertDescription>{{ aviso.dados }}</AlertDescription>
        </Alert>
        <div>
          <Button type="submit" :aria-busy="ocupado.dados">Salvar dados</Button>
          <AvisoEnvio :ativo="ocupado.dados" />
        </div>
      </form>

      <div class="flex flex-col gap-4">
        <h3>Promoções</h3>
        <p>
          Receber promoções por e-mail:
          <strong class="font-semibold">{{ promo ? 'ligado' : 'desligado' }}</strong>
        </p>
        <Alert v-if="erro.promo" variant="warning">
          <AlertDescription>{{ erro.promo }}</AlertDescription>
        </Alert>
        <Alert v-if="aviso.promo" variant="success" role="status">
          <AlertDescription>{{ aviso.promo }}</AlertDescription>
        </Alert>
        <div>
          <Button variant="secondary" :aria-busy="ocupado.promo" @click="trocarPromocoes">
            {{ promo ? 'Desligar promoções' : 'Ligar promoções' }}
          </Button>
          <AvisoEnvio :ativo="ocupado.promo" />
        </div>
      </div>

      <form novalidate class="flex flex-col gap-5" @submit.prevent="alterarSenha">
        <h3>Alterar senha</h3>
        <Field>
          <FieldLabel for="meus-dados-senha">Nova senha</FieldLabel>
          <FieldDescription id="meus-dados-senha-dica">De 8 a 72 caracteres.</FieldDescription>
          <Input
            id="meus-dados-senha"
            v-model="senhaNova"
            type="password"
            autocomplete="new-password"
            required
            :aria-invalid="!!erros.senha"
            :aria-describedby="['meus-dados-senha-dica', erroId('senha')].filter(Boolean).join(' ')"
          />
          <FieldError v-if="erros.senha" id="meus-dados-erro-senha">{{ erros.senha }}</FieldError>
        </Field>
        <Alert v-if="erro.senha" variant="warning">
          <AlertDescription>{{ erro.senha }}</AlertDescription>
        </Alert>
        <Alert v-if="aviso.senha" variant="success" role="status">
          <AlertDescription>{{ aviso.senha }}</AlertDescription>
        </Alert>
        <div>
          <Button type="submit" :aria-busy="ocupado.senha">Alterar senha</Button>
          <AvisoEnvio :ativo="ocupado.senha" />
        </div>
      </form>

      <div class="flex flex-col gap-4">
        <h3>Baixar meus dados</h3>
        <p class="text-muted-foreground">
          Um arquivo com os dados da sua conta, seus consentimentos e seus agendamentos.
        </p>
        <Alert v-if="erro.baixar" variant="warning">
          <AlertDescription>{{ erro.baixar }}</AlertDescription>
        </Alert>
        <Alert v-if="aviso.baixar" variant="success" role="status">
          <AlertDescription>{{ aviso.baixar }}</AlertDescription>
        </Alert>
        <div>
          <Button variant="secondary" :aria-busy="ocupado.baixar" @click="baixarDados"
            >Baixar meus dados</Button
          >
          <AvisoEnvio :ativo="ocupado.baixar" />
        </div>
      </div>
    </div>
  </section>
</template>
