<script setup lang="ts">
import {LockKeyhole} from '@lucide/vue';
import logo from '#marca/logo-principal.svg';
import logoOuro from '#marca/logo-principal-ouro.svg';
import {traduzirErro} from '@/features/agendamento/lib/erros';

const {estado, entrar, verificarCodigo, iniciarAtivacao, confirmarAtivacao} = usePainel();

const email = ref('');
const senha = ref('');
const codigo = ref('');
const erro = ref('');
const enviando = ref(false);
const qr = ref<{qrSvg: string; segredo: string} | null>(null);
const titulo = ref<HTMLElement | null>(null);
const captcha = ref<{token(): Promise<string | undefined>; reiniciar(): void} | null>(null);

async function executar(acao: () => Promise<void>) {
  if (enviando.value) return;
  erro.value = '';
  enviando.value = true;
  try {
    await acao();
    senha.value = '';
    codigo.value = '';
  } catch (e) {
    erro.value = traduzirErro(e).mensagem;
  } finally {
    enviando.value = false;
  }
}

const enviarSenha = () =>
  executar(async () => {
    try {
      await entrar(email.value, senha.value, await captcha.value?.token());
    } finally {
      captcha.value?.reiniciar(); // o token vale uma tentativa só
    }
  });
const enviarCodigo = () => executar(() => verificarCodigo(codigo.value));
const enviarAtivacao = () => executar(() => confirmarAtivacao(codigo.value));

// Cada passo novo leva o foco para o título dele (leitor de tela anuncia a mudança).
watch(
  estado,
  async (e) => {
    erro.value = '';
    qr.value = null;
    // Sem o guarda de executar(): este passo nasce de dentro de um envio ainda em andamento.
    if (e === 'ativar') {
      try {
        qr.value = await iniciarAtivacao();
      } catch (x) {
        erro.value = traduzirErro(x).mensagem;
      }
    }
    await nextTick();
    titulo.value?.focus();
  },
  {immediate: true},
);
</script>

<template>
  <div class="flex flex-1 items-center justify-center bg-brand p-4 md:p-6">
    <Card class="w-full max-w-md gap-5 p-6 md:p-8">
    <div class="flex flex-col items-center gap-3">
      <img :src="logo" alt="" width="156" height="96" class="dark:hidden" />
      <img :src="logoOuro" alt="" width="156" height="96" class="hidden dark:block" />
      <span class="flex size-12 items-center justify-center rounded-full bg-muted text-nav-foreground">
        <LockKeyhole class="size-6" aria-hidden="true" />
      </span>
    </div>
    <Skeleton v-if="estado === 'carregando'" class="h-64" />
    <span v-if="estado === 'carregando'" class="sr-only">Carregando…</span>

    <template v-else-if="estado === 'negado'">
      <h1 ref="titulo" tabindex="-1" class="text-center outline-none">Painel</h1>
      <Alert variant="warning" role="alert">
        <AlertDescription>Acesso só da administradora.</AlertDescription>
      </Alert>
      <Button as-child variant="secondary" size="lg"><NuxtLink to="/">Voltar ao site</NuxtLink></Button>
    </template>

    <template v-else>
      <h1 ref="titulo" tabindex="-1" class="text-center outline-none">
        {{ estado === 'entrar' ? 'Entrar no painel' : estado === 'codigo' ? 'Código do aplicativo' : 'Ativar o código' }}
      </h1>
      <p v-if="estado === 'entrar'" class="text-center text-muted-foreground">Área da Rachel. Entre com o e-mail e a senha do painel.</p>
      <Alert v-if="erro" variant="warning" role="alert">
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>

      <form v-if="estado === 'entrar'" novalidate class="flex flex-col gap-5" @submit.prevent="enviarSenha">
        <Field>
          <FieldLabel for="painel-email">E-mail</FieldLabel>
          <Input id="painel-email" v-model="email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" required />
        </Field>
        <Field>
          <FieldLabel for="painel-senha">Senha</FieldLabel>
          <Input id="painel-senha" v-model="senha" type="password" autocomplete="current-password" required />
        </Field>
        <Captcha ref="captcha" />
        <Button type="submit" size="lg" :disabled="enviando">Entrar</Button>
      </form>

      <form v-else class="flex flex-col gap-5" novalidate @submit.prevent="estado === 'codigo' ? enviarCodigo() : enviarAtivacao()">
        <template v-if="estado === 'ativar'">
          <p>
            Abra o aplicativo autenticador, leia o QR code (ou digite a chave abaixo) e digite o código de 6 dígitos que ele mostrar.
          </p>
          <img v-if="qr" :src="qr.qrSvg" alt="QR code para o aplicativo autenticador" class="size-48 self-center rounded-md bg-qr p-2" />
          <p v-if="qr">
            Chave: <code class="font-semibold wrap-anywhere" data-testid="segredo-totp">{{ qr.segredo }}</code>
          </p>
        </template>
        <p v-else class="text-muted-foreground">Digite o código de 6 dígitos do aplicativo autenticador.</p>
        <Field>
          <FieldLabel for="painel-codigo">Código</FieldLabel>
          <Input id="painel-codigo" v-model="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required />
        </Field>
        <Button type="submit" size="lg" :disabled="enviando || (estado === 'ativar' && !qr)">
          {{ estado === 'codigo' ? 'Verificar' : 'Ativar e entrar' }}
        </Button>
      </form>
    </template>
    <NuxtLink to="/" class="link self-center text-supporting">Voltar ao site</NuxtLink>
    </Card>
  </div>
</template>
