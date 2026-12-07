<script setup lang="ts">
import {Star} from '@lucide/vue';
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {formatarInicio, type MeuAgendamento} from '@/features/conta/lib/agendamentos';

const {agendamento} = defineProps<{agendamento: MeuAgendamento}>();
const emit = defineEmits<{enviado: []; expirou: []}>();
const {sair} = useSessao();

const nota = ref(0);
const comentario = ref('');
const autoriza = ref(false);
const ocupado = ref(false);
const erroNota = ref(false);
const erro = ref('');

// Resposta que chega depois de sair não pode mexer em nada: o componente já não existe.
let ativo = true;
onBeforeUnmount(() => (ativo = false));

async function enviar() {
  if (ocupado.value) return;
  erro.value = '';
  erroNota.value = !nota.value;
  if (erroNota.value) return void nextTick(() => document.getElementById(`nota-${agendamento.id}-1`)?.focus());
  ocupado.value = true;
  try {
    const {error} = await useSupabase().rpc('enviar_feedback', {
      p_agendamento_id: agendamento.id,
      p_nota: nota.value,
      p_comentario: comentario.value,
      p_autoriza: autoriza.value,
    });
    if (error) throw error;
    if (ativo) emit('enviado');
  } catch (e) {
    const {codigo, mensagem} = traduzirErro(e);
    if (!ativo) return;
    if (codigo === 'NAO_AUTENTICADA') {
      emit('expirou'); // antes de sair: ao sair o componente desmonta e o evento se perderia
      await sair();
    } else if (codigo === 'FEEDBACK_JA_ENVIADO') emit('enviado');
    else erro.value = mensagem;
  } finally {
    ocupado.value = false;
  }
}
</script>

<template>
  <Card class="p-4">
    <form novalidate class="flex flex-col gap-4" @submit.prevent="enviar">
      <div>
        <p class="font-semibold">{{ agendamento.servico }}</p>
        <p class="text-supporting text-muted-foreground tabular-nums">{{ formatarInicio(agendamento.inicio) }}</p>
      </div>

      <fieldset class="flex flex-col gap-1">
        <legend class="mb-1 font-medium">Sua nota</legend>
        <div class="flex">
          <label
            v-for="n in 5"
            :key="n"
            class="flex size-11 cursor-pointer items-center justify-center rounded-pill hover:bg-secondary-hover has-focus-visible:ring-3 has-focus-visible:ring-ring"
          >
            <input
              :id="`nota-${agendamento.id}-${n}`"
              v-model.number="nota"
              type="radio"
              :name="`nota-${agendamento.id}`"
              :value="n"
              class="sr-only"
              :aria-label="`${n} de 5`"
              :aria-invalid="erroNota"
              :aria-describedby="erroNota ? `nota-erro-${agendamento.id}` : undefined"
            />
            <Star
              :class="['size-7', n <= nota ? 'fill-current text-accent-text' : 'text-muted-foreground']"
              aria-hidden="true"
            />
          </label>
        </div>
        <FieldError v-if="erroNota" :id="`nota-erro-${agendamento.id}`">Escolha uma nota de 1 a 5.</FieldError>
      </fieldset>

      <Field>
        <FieldLabel :for="`comentario-${agendamento.id}`">Comentário (opcional)</FieldLabel>
        <Textarea
          :id="`comentario-${agendamento.id}`"
          :model-value="comentario"
          @update:model-value="comentario = String($event).slice(0, 500)"
        />
        <FieldDescription class="tabular-nums">{{ comentario.length }}/500</FieldDescription>
      </Field>

      <Field orientation="horizontal" class="items-start">
        <Checkbox
          :id="`autoriza-${agendamento.id}`"
          :model-value="autoriza"
          class="mt-0.5"
          @update:model-value="autoriza = $event === true"
        />
        <FieldLabel :for="`autoriza-${agendamento.id}`" class="text-base font-normal">
          Autorizo a Rachel a publicar minha avaliação no site, só com meu primeiro nome. Ela revisa antes de publicar, e
          você pode pedir para retirar.
        </FieldLabel>
      </Field>

      <Alert v-if="erro" variant="warning">
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>
      <div>
        <Button type="submit" :aria-busy="ocupado">Enviar avaliação</Button>
        <AvisoEnvio :ativo="ocupado" />
      </div>
    </form>
  </Card>
</template>
