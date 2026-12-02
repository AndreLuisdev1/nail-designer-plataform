<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import type {Dados} from '@/features/agendamento/lib/validacao';
import FormularioConta from '@/features/conta/FormularioConta.vue';
import MeusAgendamentos from '@/features/conta/MeusAgendamentos.vue';

useSeoMeta({title: 'Meus agendamentos', description: 'Veja seus horários marcados.', robots: 'noindex'});

const {usuario} = useSessao();
// Só na memória da página; sair (ou a sessão expirar) leva embora o que foi digitado.
const dados = reactive<Dados>({nome: '', email: '', celular: '', aceite: false});
const aviso = ref('');
const excluida = ref(false);

watch(usuario, (u) => {
  if (u) return;
  Object.assign(dados, {nome: '', email: '', celular: '', aceite: false});
});

const entrou = () => {
  aviso.value = '';
  excluida.value = false;
};
const expirou = () => (aviso.value = traduzirErro({message: 'NAO_AUTENTICADA'}).mensagem);
</script>

<template>
  <Faixa label="meus-agendamentos-titulo" compacta>
    <div class="flex flex-col gap-3">
      <h1 id="meus-agendamentos-titulo">Meus agendamentos</h1>
      <p class="text-muted-foreground">Veja os horários que você marcou.</p>
    </div>
    <ClientOnly>
      <MeusAgendamentos v-if="usuario" @expirou="expirou" @excluida="excluida = true" />
      <Card v-else class="py-0">
        <div class="flex flex-col gap-5 p-4 md:p-6">
          <h2>Entrar</h2>
          <Alert v-if="aviso" variant="warning" class="entrada">
            <AlertDescription>{{ aviso }}</AlertDescription>
          </Alert>
          <Alert v-if="excluida" variant="success" role="status" class="entrada">
            <AlertDescription>Conta excluída.</AlertDescription>
          </Alert>
          <FormularioConta v-model:dados="dados" aba-inicial="entrada" @entrou="entrou" />
        </div>
      </Card>
      <template #fallback><span class="sr-only">Carregando…</span><Skeleton class="h-96" /></template>
    </ClientOnly>
  </Faixa>
</template>
