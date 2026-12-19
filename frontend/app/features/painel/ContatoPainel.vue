<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {COLUNAS_CONTATO, paraCampos, paraLinha, validarContato, type Contato} from '@/features/contato/lib/contato';

const supabase = useSupabasePainel();
const {linha} = useContato(); // o site público lê a mesma linha; atualizar aqui já vale ao voltar para ele
const f = reactive({whatsapp: '', instagram: '', email: '', endereco_linha1: '', endereco_linha2: '', observacao: ''});
const carregado = ref(false);
const falhou = ref(false);
const erros = ref<Record<string, string>>({});
const erro = ref('');
const salvo = ref(false);
const enviando = ref(false);

async function carregar() {
  falhou.value = false;
  const {data, error} = await supabase.from('contato').select(COLUNAS_CONTATO).single<Contato>();
  if (error) {
    falhou.value = true;
    erro.value = traduzirErro(error).mensagem;
    return;
  }
  Object.assign(f, paraCampos(data));
  carregado.value = true;
}

async function salvar() {
  if (enviando.value) return;
  erro.value = '';
  salvo.value = false;
  erros.value = validarContato(f);
  if (Object.keys(erros.value).length) {
    await nextTick();
    document.querySelector<HTMLElement>('#contato-form [aria-invalid="true"]')?.focus();
    return;
  }
  enviando.value = true;
  const nova = paraLinha(f);
  const {data, error} = await supabase.from('contato').update(nova).eq('id', true).select('id');
  enviando.value = false;
  if (error || !data?.length) {
    erro.value = error ? traduzirErro(error).mensagem : 'Não foi possível salvar. Entre de novo no painel e tente outra vez.';
    return;
  }
  linha.value = nova;
  Object.assign(f, paraCampos(nova));
  salvo.value = true;
}

onMounted(carregar);
</script>

<template>
  <section aria-labelledby="contato-painel" class="flex flex-col gap-4">
    <h2 id="contato-painel">Contato e endereço</h2>
    <p class="text-supporting text-muted-foreground">
      Aparecem na página de contato, no rodapé e nos textos que citam o WhatsApp ou o endereço.
    </p>
    <Alert v-if="erro" variant="warning" role="alert"><AlertDescription>{{ erro }}</AlertDescription></Alert>
    <Alert v-if="salvo" variant="success" role="status" class="entrada"><AlertDescription>Contato salvo. O site já mostra os dados novos.</AlertDescription></Alert>
    <Button v-if="falhou" variant="secondary" class="self-start" @click="carregar">Tentar de novo</Button>
    <div v-else-if="!carregado" aria-busy="true"><span class="sr-only">Carregando…</span><Skeleton class="h-32" /></div>
    <form v-else id="contato-form" class="flex flex-col gap-4" novalidate @submit.prevent="salvar">
      <Field>
        <FieldLabel for="ct-whatsapp">WhatsApp (com DDD)</FieldLabel>
        <Input id="ct-whatsapp" v-model="f.whatsapp" inputmode="tel" autocomplete="off" :aria-invalid="!!erros.whatsapp" />
        <FieldError v-if="erros.whatsapp">{{ erros.whatsapp }}</FieldError>
      </Field>
      <Field>
        <FieldLabel for="ct-instagram">Instagram (usuário)</FieldLabel>
        <Input id="ct-instagram" v-model="f.instagram" maxlength="31" autocomplete="off" :aria-invalid="!!erros.instagram" />
        <FieldError v-if="erros.instagram">{{ erros.instagram }}</FieldError>
      </Field>
      <Field>
        <FieldLabel for="ct-email">E-mail (opcional)</FieldLabel>
        <Input id="ct-email" v-model="f.email" type="email" maxlength="254" autocomplete="off" :aria-invalid="!!erros.email" />
        <FieldDescription>Sem e-mail, a linha some da página de contato.</FieldDescription>
        <FieldError v-if="erros.email">{{ erros.email }}</FieldError>
      </Field>
      <Field>
        <FieldLabel for="ct-linha1">Endereço: rua e número</FieldLabel>
        <Input id="ct-linha1" v-model="f.endereco_linha1" maxlength="120" autocomplete="off" :aria-invalid="!!erros.endereco_linha1" />
        <FieldError v-if="erros.endereco_linha1">{{ erros.endereco_linha1 }}</FieldError>
      </Field>
      <Field>
        <FieldLabel for="ct-linha2">Endereço: bairro e cidade</FieldLabel>
        <Input id="ct-linha2" v-model="f.endereco_linha2" maxlength="120" autocomplete="off" :aria-invalid="!!erros.endereco_linha2" />
        <FieldError v-if="erros.endereco_linha2">{{ erros.endereco_linha2 }}</FieldError>
      </Field>
      <Field>
        <FieldLabel for="ct-obs">Observação (opcional)</FieldLabel>
        <Input id="ct-obs" v-model="f.observacao" maxlength="160" autocomplete="off" :aria-invalid="!!erros.observacao" />
        <FieldError v-if="erros.observacao">{{ erros.observacao }}</FieldError>
      </Field>
      <div><Button type="submit" size="lg" :disabled="enviando" :aria-busy="enviando">Salvar contato</Button></div>
    </form>
  </section>
</template>
