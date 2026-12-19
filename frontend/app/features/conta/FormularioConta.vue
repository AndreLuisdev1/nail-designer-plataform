<script setup lang="ts">
import LinkLegal from './LinkLegal.vue';
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {validarDados, validarEntrada, validarSenha, type Dados} from '@/features/agendamento/lib/validacao';

const emit = defineEmits<{entrou: []}>();
// O assistente é dono dos dados pessoais (para limpá-los ao sair); a senha nunca sai daqui.
const dados = defineModel<Dados>('dados', {required: true});
const {abaInicial = 'cadastro'} = defineProps<{abaInicial?: 'cadastro' | 'entrada'}>();
const {usuario, cadastrar, entrar, sair} = useSessao();

const aba = ref(abaInicial);
// E-mail e senha valem nas duas abas: quem descobre que já tem conta não digita tudo de novo.
const senha = ref('');
const promo = ref(false);
const erros = ref<Partial<Record<'nome' | 'email' | 'celular' | 'senha' | 'aceite', string>>>({});
const erroServidor = ref('');
const enviando = ref(false);
// Um por aba: o conteúdo da aba que sai desmonta, e cada formulário guarda o seu.
type CaptchaExposto = {token(): Promise<string | undefined>; reiniciar(): void};
const captchaCadastro = ref<CaptchaExposto | null>(null);
const captchaEntrada = ref<CaptchaExposto | null>(null);

// O token vale uma tentativa só: pede outro depois de cada envio, deu certo ou não.
async function comCaptcha(captcha: CaptchaExposto | null, acao: (token?: string) => Promise<void>) {
  try {
    await acao(await captcha?.token());
  } finally {
    captcha?.reiniciar();
  }
}

watch(aba, () => {
  erros.value = {};
  erroServidor.value = '';
});

const erroId = (campo: keyof typeof erros.value) => (erros.value[campo] ? `erro-${campo}` : undefined);
const {contato} = useContato();
const esqueci = computed(
  () => `${contato.value.linkWhatsApp}?text=${encodeURIComponent('Oi, Rachel! Esqueci a senha do site de agendamento. Pode me ajudar?')}`,
);

async function enviar(validar: () => typeof erros.value, acao: () => Promise<void>) {
  if (enviando.value) return;
  erroServidor.value = '';
  erros.value = validar();
  if (Object.keys(erros.value).length) {
    nextTick(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    return;
  }
  enviando.value = true;
  try {
    await acao();
    senha.value = '';
    emit('entrou');
  } catch (e) {
    erroServidor.value = traduzirErro(e).mensagem;
  } finally {
    enviando.value = false;
  }
}

const criarConta = () =>
  enviar(
    () => {
      const e: typeof erros.value = validarDados(dados.value);
      const s = validarSenha(senha.value);
      if (s) e.senha = s;
      return e;
    },
    () => comCaptcha(captchaCadastro.value, (t) => cadastrar({...dados.value, senha: senha.value}, promo.value, t)),
  );

const entrarNaConta = () =>
  enviar(
    () => validarEntrada({email: dados.value.email, senha: senha.value}),
    () => comCaptcha(captchaEntrada.value, (t) => entrar(dados.value.email, senha.value, t)),
  );

async function trocarConta() {
  erroServidor.value = '';
  await sair();
  promo.value = false;
}
</script>

<template>
  <div v-if="usuario" class="flex flex-col gap-5">
    <p>
      Você entrou como <strong class="font-semibold wrap-anywhere">{{ usuario.email }}</strong>.
    </p>
    <div>
      <Button variant="secondary" size="lg" @click="trocarConta">Sair e usar outra conta</Button>
    </div>
  </div>

  <div v-else class="flex flex-col gap-5">
    <p class="text-muted-foreground">
      Usamos seus dados só para confirmar e lembrar o horário. Veja a
      <LinkLegal tipo="privacidade">política de privacidade</LinkLegal>.
    </p>
    <Tabs v-model="aba">
      <TabsList v-deslizante="{ativo: '[data-state=active]', classe: 'bg-primary'}" aria-label="Já tem conta?">
        <TabsTrigger value="cadastro">Primeira vez</TabsTrigger>
        <TabsTrigger value="entrada">Já tenho conta</TabsTrigger>
      </TabsList>

      <TabsContent value="cadastro">
        <form novalidate class="flex flex-col gap-5" @submit.prevent="criarConta">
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
              autocomplete="username"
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
          <Field>
            <FieldLabel for="senha"
              >Senha <span class="font-normal text-muted-foreground">(obrigatório)</span></FieldLabel
            >
            <FieldDescription id="senha-dica">De 8 a 72 caracteres.</FieldDescription>
            <Input
              id="senha"
              v-model="senha"
              type="password"
              autocomplete="new-password"
              required
              :aria-invalid="!!erros.senha"
              :aria-describedby="['senha-dica', erroId('senha')].filter(Boolean).join(' ')"
            />
            <FieldError v-if="erros.senha" id="erro-senha">{{ erros.senha }}</FieldError>
          </Field>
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
                  >Li e aceito os <LinkLegal tipo="termos">termos de uso</LinkLegal> e estou ciente da
                  <LinkLegal tipo="privacidade">política de privacidade</LinkLegal>.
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
          <Captcha ref="captchaCadastro" />
          <Alert v-if="erroServidor" variant="warning">
            <AlertDescription>{{ erroServidor }}</AlertDescription>
          </Alert>
          <div>
            <Button type="submit" size="lg" :disabled="!dados.aceite" :aria-busy="enviando"
              >Criar conta e continuar</Button
            >
            <AvisoEnvio :ativo="enviando" />
          </div>
        </form>
      </TabsContent>

      <TabsContent value="entrada">
        <form novalidate class="flex flex-col gap-5" @submit.prevent="entrarNaConta">
          <Field>
            <FieldLabel for="entrada-email"
              >E-mail <span class="font-normal text-muted-foreground">(obrigatório)</span></FieldLabel
            >
            <Input
              id="entrada-email"
              type="email"
              :model-value="dados.email"
              autocomplete="username"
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
            <FieldLabel for="entrada-senha"
              >Senha <span class="font-normal text-muted-foreground">(obrigatório)</span></FieldLabel
            >
            <Input
              id="entrada-senha"
              v-model="senha"
              type="password"
              autocomplete="current-password"
              required
              :aria-invalid="!!erros.senha"
              :aria-describedby="erroId('senha')"
            />
            <FieldError v-if="erros.senha" id="erro-senha">{{ erros.senha }}</FieldError>
          </Field>
          <p>
            <a
              :href="esqueci"
              target="_blank"
              rel="noopener noreferrer"
              class="link text-link hover:text-link-hover"
              >Esqueci minha senha</a
            >
          </p>
          <Captcha ref="captchaEntrada" />
          <Alert v-if="erroServidor" variant="warning">
            <AlertDescription>{{ erroServidor }}</AlertDescription>
          </Alert>
          <p class="text-muted-foreground">
            Ao entrar, você aceita a versão atual dos
            <LinkLegal tipo="termos">termos de uso</LinkLegal> e declara estar ciente da
            <LinkLegal tipo="privacidade">política de privacidade</LinkLegal>.
          </p>
          <div>
            <Button type="submit" size="lg" :aria-busy="enviando">Entrar e continuar</Button>
            <AvisoEnvio :ativo="enviando" />
          </div>
        </form>
      </TabsContent>
    </Tabs>
  </div>
</template>
