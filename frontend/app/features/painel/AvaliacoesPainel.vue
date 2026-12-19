<script setup lang="ts">
import {Star} from '@lucide/vue';
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {formatarInicio} from '@/features/conta/lib/agendamentos';

type Status = 'pendente' | 'aprovado' | 'oculto';
type Linha = {
  id: string;
  criado_em: string;
  status: Status;
  nota: number;
  comentario: string | null;
  autoriza_publicacao: boolean;
  cliente_nome: string | null;
  servico_nome: string;
  inicio: string;
};

const ROTULO: Record<Status, string> = {pendente: 'Aguardando revisão', aprovado: 'Publicada no site', oculto: 'Oculta'};

const supabase = useSupabasePainel();
const lista = ref<Linha[] | null>(null);
const falhou = ref(false);
const erro = ref('');
const ocupado = ref('');

async function carregar() {
  falhou.value = false;
  const {data, error} = await supabase
    .from('feedbacks_admin')
    .select('id,criado_em,status,nota,comentario,autoriza_publicacao,cliente_nome,servico_nome,inicio')
    .order('criado_em', {ascending: false})
    .overrideTypes<Linha[], {merge: false}>();
  if (error) {
    falhou.value = true;
    erro.value = traduzirErro(error).mensagem;
    return;
  }
  // Pendentes primeiro: é o que pede ação.
  lista.value = [...data].sort((a, b) => Number(b.status === 'pendente') - Number(a.status === 'pendente'));
}

async function moderar(l: Linha, status: Status) {
  if (ocupado.value) return;
  ocupado.value = l.id;
  erro.value = '';
  const {error} = await supabase.rpc('admin_moderar_feedback', {p_id: l.id, p_status: status});
  ocupado.value = '';
  if (error) erro.value = traduzirErro(error).mensagem;
  else l.status = status;
}

onMounted(carregar);
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col gap-5 p-4 md:p-6">
    <h1>Avaliações</h1>
    <Alert v-if="erro" variant="warning" role="alert">
      <AlertDescription>{{ erro }}</AlertDescription>
    </Alert>
    <Button v-if="falhou" variant="secondary" class="self-start" @click="carregar">Tentar de novo</Button>
    <div v-else-if="!lista" aria-busy="true"><span class="sr-only">Carregando…</span><Skeleton class="h-32" /></div>
    <p v-else-if="!lista.length" class="text-muted-foreground">
      Nenhuma avaliação ainda. Elas chegam depois que a cliente avalia um atendimento concluído.
    </p>
    <ul v-else class="flex flex-col gap-3">
      <li v-for="(l, ordem) in lista" :key="l.id" class="entrada" :style="{'--ordem': ordem}">
        <Card class="gap-3 p-4">
          <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p class="font-semibold">{{ l.cliente_nome ?? 'Cliente sem nome' }}</p>
            <p class="text-supporting font-medium">{{ ROTULO[l.status] }}</p>
          </div>
          <p class="text-supporting text-muted-foreground tabular-nums">
            {{ l.servico_nome }} · {{ formatarInicio(l.inicio) }}
          </p>
          <p class="flex" role="img" :aria-label="`Nota ${l.nota} de 5`">
            <Star
              v-for="n in 5"
              :key="n"
              :class="['size-5', n <= l.nota ? 'fill-current text-accent-text' : 'text-muted-foreground']"
              aria-hidden="true"
            />
          </p>
          <p v-if="l.comentario" class="wrap-anywhere">{{ l.comentario }}</p>
          <p v-else class="text-muted-foreground">Sem comentário.</p>
          <p class="text-supporting text-muted-foreground">
            {{ l.autoriza_publicacao ? 'A cliente autorizou a publicação.' : 'A cliente não autorizou a publicação.' }}
          </p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="l.status !== 'aprovado' && l.autoriza_publicacao && l.comentario"
              :aria-busy="ocupado === l.id"
              @click="moderar(l, 'aprovado')"
            >
              Publicar no site
            </Button>
            <Button
              v-if="l.status !== 'oculto'"
              variant="secondary"
              :aria-busy="ocupado === l.id"
              @click="moderar(l, 'oculto')"
            >
              {{ l.status === 'aprovado' ? 'Tirar do site' : 'Ocultar' }}
            </Button>
          </div>
        </Card>
      </li>
    </ul>
  </div>
</template>
