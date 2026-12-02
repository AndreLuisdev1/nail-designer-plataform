<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';

const emit = defineEmits<{expirou: []; excluida: []}>();
const {usuario, sair} = useSessao();

const aberto = ref(false);
const ocupado = ref(false);
const erro = ref('');

// Resposta que chega depois de sair (ou de trocar de conta) não pode mexer em nada: o componente já não existe.
let ativo = true;
onBeforeUnmount(() => (ativo = false));

const focar = (id: string) => nextTick(() => document.getElementById(id)?.focus());
const falha = (codigo: string) => Object.assign(new Error(codigo), {code: codigo});

function abrir() {
  aberto.value = true;
  focar('excluir-conta-titulo');
}

function cancelar() {
  if (ocupado.value) return;
  aberto.value = false;
  erro.value = '';
  focar('excluir-conta-abrir');
}

async function excluir() {
  if (ocupado.value) return;
  ocupado.value = true;
  erro.value = '';
  try {
    const supabase = useSupabase();
    const {data} = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw falha('NAO_AUTENTICADA');
    const {supabaseUrl, supabaseAnonKey} = useRuntimeConfig().public;
    const r = await fetch(`${supabaseUrl}/functions/v1/excluir-conta`, {
      method: 'POST',
      headers: {Authorization: `Bearer ${token}`, apikey: supabaseAnonKey},
    });
    if (!r.ok) throw falha(r.status === 401 ? 'NAO_AUTENTICADA' : 'EXCLUSAO_FALHOU');
    if (!ativo) return; // a conta foi apagada, mas quem está na tela agora é outra: não sair por ela
    emit('excluida'); // antes de sair: ao sair o componente desmonta e o evento se perderia
    await sair().catch(() => (usuario.value = null)); // a conta já não existe: zera a sessão local
  } catch (e) {
    if (!ativo) return;
    const {codigo, mensagem} = traduzirErro(e);
    if (codigo === 'NAO_AUTENTICADA') {
      emit('expirou');
      await sair().catch(() => (usuario.value = null));
    } else erro.value = mensagem;
  } finally {
    ocupado.value = false;
  }
}
</script>

<template>
  <section aria-labelledby="excluir-conta-secao" class="flex flex-col gap-4">
    <h2 id="excluir-conta-secao">Excluir conta</h2>
    <template v-if="!aberto">
      <p class="text-muted-foreground">
        Apaga sua conta e seus dados pessoais. Você pode baixar seus dados antes, em “Meus dados”.
      </p>
      <div>
        <Button id="excluir-conta-abrir" variant="secondary" @click="abrir">Excluir minha conta</Button>
      </div>
    </template>
    <template v-else>
      <Alert variant="warning" class="entrada">
        <AlertTitle id="excluir-conta-titulo" tabindex="-1">Excluir minha conta?</AlertTitle>
        <AlertDescription>
          Seus dados pessoais (nome, e-mail e celular) serão apagados e seus horários futuros serão
          cancelados. Não dá para desfazer.
        </AlertDescription>
      </Alert>
      <Alert v-if="erro" variant="warning">
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>
      <div class="flex flex-wrap gap-3">
        <Button :aria-busy="ocupado" @click="excluir">Sim, excluir minha conta</Button>
        <Button variant="secondary" :disabled="ocupado" @click="cancelar">Cancelar</Button>
      </div>
    </template>
  </section>
</template>
