<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {formatarPreco} from '@/features/agendamento/lib/agenda';
import {centavosDeReais, mascaraReais, reaisDeCentavos} from './lib/reais';
import {slugDe} from './lib/servicos';

type Linha = {
  id: string;
  slug: string;
  nome: string;
  nome_curto: string;
  descricao: string;
  duracao_min: number;
  mostrar_duracao: boolean;
  preco_centavos: number;
  categoria_id: number;
  ordem: number;
  ativo: boolean;
};
type Categoria = {id: number; nome: string; ordem: number};

const NOVA = 'nova';
const supabase = useSupabasePainel();
const lista = ref<Linha[] | null>(null);
const categorias = ref<Categoria[]>([]);
const erro = ref('');
const erros = ref<Record<string, string>>({});
const enviando = ref(false);
const editando = ref<Linha | null>(null);
const aberto = ref(false);
const falhou = ref(false);

const vazio = () => ({
  nome: '',
  nomeCurto: '',
  descricao: '',
  preco: '',
  duracao: '60',
  mostrarDuracao: true,
  categoria: '' as string,
  categoriaNova: '',
  ordem: String((lista.value ?? []).reduce((m, s) => Math.max(m, s.ordem), 0) + 1),
  ativo: true,
});
const f = reactive(vazio());

const nomeDaCategoria = (id: number) => categorias.value.find((c) => c.id === id)?.nome ?? '';

async function carregar() {
  const [s, c] = await Promise.all([
    supabase
      .from('servicos')
      .select('id,slug,nome,nome_curto,descricao,duracao_min,mostrar_duracao,preco_centavos,categoria_id,ordem,ativo')
      .order('ordem'),
    supabase.from('categorias_servico').select('id,nome,ordem').order('ordem'),
  ]);
  if (s.error || c.error) {
    falhou.value = true;
    erro.value = traduzirErro(s.error ?? c.error).mensagem;
    return;
  }
  falhou.value = false;
  erro.value = '';
  lista.value = s.data as Linha[];
  categorias.value = c.data as Categoria[];
}
onMounted(carregar);

async function abrir(s: Linha | null) {
  editando.value = s;
  erros.value = {};
  erro.value = '';
  Object.assign(
    f,
    s
      ? {
          nome: s.nome,
          nomeCurto: s.nome_curto,
          descricao: s.descricao,
          preco: reaisDeCentavos(s.preco_centavos),
          duracao: String(s.duracao_min),
          mostrarDuracao: s.mostrar_duracao,
          categoria: String(s.categoria_id),
          categoriaNova: '',
          ordem: String(s.ordem),
          ativo: s.ativo,
        }
      : vazio(),
  );
  aberto.value = true;
  await nextTick();
  document.getElementById('serv-titulo')?.focus();
}

const inteiro = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t) : null);

function validar() {
  const e: Record<string, string> = {};
  const nome = f.nome.trim();
  if (nome.length < 2 || nome.length > 80) e.nome = 'Digite o nome, de 2 a 80 letras.';
  else if (!editando.value && !slugDe(nome)) e.nome = 'Use pelo menos uma letra ou número no nome.';
  if (!f.nomeCurto.trim() || f.nomeCurto.trim().length > 20) e.nomeCurto = 'Digite o nome curto, até 20 letras.';
  if (f.descricao.length > 500) e.descricao = 'A descrição pode ter até 500 letras.';
  if (centavosDeReais(f.preco) === null) e.preco = 'Informe o valor do serviço.';
  const d = inteiro(f.duracao);
  if (d === null || d < 5 || d > 720) e.duracao = 'Informe a duração em minutos, de 5 a 720.';
  if (!f.categoria) e.categoria = 'Escolha a categoria.';
  else if (f.categoria === NOVA && (f.categoriaNova.trim().length < 2 || f.categoriaNova.trim().length > 40))
    e.categoriaNova = 'Digite o nome da categoria, de 2 a 40 letras.';
  const o = inteiro(f.ordem);
  if (o === null || o > 32767) e.ordem = 'Informe a ordem com um número inteiro.';
  erros.value = e;
  return Object.keys(e).length === 0;
}

// Categoria nova é criada antes; se já existe uma com o mesmo nome, reaproveita.
async function categoriaId(): Promise<number> {
  if (f.categoria !== NOVA) return Number(f.categoria);
  const nome = f.categoriaNova.trim();
  const igual = categorias.value.find((c) => c.nome.toLowerCase() === nome.toLowerCase());
  if (igual) return igual.id;
  const ordem = categorias.value.reduce((m, c) => Math.max(m, c.ordem), 0) + 1;
  const {data, error} = await supabase.from('categorias_servico').insert({nome, ordem}).select('id').single();
  if (error) throw error;
  // Guarda a categoria criada: se o serviço falhar, a nova tentativa reaproveita em vez de inserir de novo (nome é único).
  categorias.value.push({id: data.id as number, nome, ordem});
  f.categoria = String(data.id);
  return data.id as number;
}

async function salvar() {
  if (enviando.value) return;
  erro.value = '';
  if (!validar()) {
    await nextTick();
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    return;
  }
  enviando.value = true;
  try {
    const campos = {
      nome: f.nome.trim(),
      nome_curto: f.nomeCurto.trim(),
      descricao: f.descricao.trim(),
      preco_centavos: centavosDeReais(f.preco),
      duracao_min: Number(f.duracao),
      mostrar_duracao: f.mostrarDuracao,
      categoria_id: await categoriaId(),
      ordem: Number(f.ordem),
      ativo: f.ativo,
    };
    // O endereço (slug) nasce do nome e não muda na edição: é a URL do serviço.
    const {error} = editando.value
      ? await supabase.from('servicos').update(campos).eq('id', editando.value.id)
      : await supabase.from('servicos').insert({...campos, slug: slugDe(campos.nome)});
    if (error) throw error;
    aberto.value = false;
    await carregar();
  } catch (e) {
    erro.value = traduzirErro(e).mensagem;
    await nextTick();
    document.getElementById('servicos-erro')?.focus();
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col gap-5 p-4 md:p-6">
    <h1>Serviços</h1>

    <div v-if="erro" id="servicos-erro" tabindex="-1">
      <Alert variant="warning" role="alert">
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>
    </div>

    <template v-if="aberto">
      <h2 id="serv-titulo" tabindex="-1" class="wrap-anywhere">{{ editando ? `Editar ${editando.nome}` : 'Novo serviço' }}</h2>
      <form novalidate class="flex flex-col gap-5" @submit.prevent="salvar">
        <Field>
          <FieldLabel for="serv-nome">Nome</FieldLabel>
          <Input id="serv-nome" v-model="f.nome" maxlength="80" autocomplete="off" :aria-invalid="!!erros.nome" />
          <FieldDescription v-if="editando">Endereço do serviço no site: {{ editando.slug }} (não muda).</FieldDescription>
          <FieldError v-if="erros.nome">{{ erros.nome }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="serv-curto">Nome curto (até 20 letras)</FieldLabel>
          <Input id="serv-curto" v-model="f.nomeCurto" maxlength="20" autocomplete="off" :aria-invalid="!!erros.nomeCurto" />
          <FieldError v-if="erros.nomeCurto">{{ erros.nomeCurto }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="serv-descricao">Descrição</FieldLabel>
          <Textarea id="serv-descricao" v-model="f.descricao" maxlength="500" :aria-invalid="!!erros.descricao" />
          <FieldError v-if="erros.descricao">{{ erros.descricao }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="serv-preco">Preço (R$)</FieldLabel>
          <Input
            id="serv-preco"
            :model-value="f.preco"
            inputmode="numeric"
            placeholder="R$ 0,00"
            :aria-invalid="!!erros.preco"
            @update:model-value="f.preco = mascaraReais(String($event))"
          />
          <FieldError v-if="erros.preco">{{ erros.preco }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="serv-duracao">Duração (minutos, de 5 a 720)</FieldLabel>
          <Input id="serv-duracao" v-model="f.duracao" inputmode="numeric" :aria-invalid="!!erros.duracao" />
          <FieldError v-if="erros.duracao">{{ erros.duracao }}</FieldError>
        </Field>
        <Field orientation="horizontal">
          <Checkbox id="serv-mostrar" v-model="f.mostrarDuracao" />
          <FieldLabel for="serv-mostrar">Mostrar a duração para a cliente: {{ f.mostrarDuracao ? 'sim' : 'não' }}</FieldLabel>
        </Field>
        <Field>
          <FieldLabel for="serv-categoria">Categoria</FieldLabel>
          <NativeSelect id="serv-categoria" v-model="f.categoria" :aria-invalid="!!erros.categoria">
            <NativeSelectOption value="">Escolha a categoria</NativeSelectOption>
            <NativeSelectOption v-for="c in categorias" :key="c.id" :value="String(c.id)">{{ c.nome }}</NativeSelectOption>
            <NativeSelectOption :value="NOVA">Nova categoria…</NativeSelectOption>
          </NativeSelect>
          <FieldError v-if="erros.categoria">{{ erros.categoria }}</FieldError>
        </Field>
        <Field v-if="f.categoria === NOVA">
          <FieldLabel for="serv-categoria-nova">Nome da nova categoria</FieldLabel>
          <Input id="serv-categoria-nova" v-model="f.categoriaNova" maxlength="40" autocomplete="off" :aria-invalid="!!erros.categoriaNova" />
          <FieldError v-if="erros.categoriaNova">{{ erros.categoriaNova }}</FieldError>
        </Field>
        <Field>
          <FieldLabel for="serv-ordem">Ordem na lista</FieldLabel>
          <Input id="serv-ordem" v-model="f.ordem" inputmode="numeric" :aria-invalid="!!erros.ordem" />
          <FieldError v-if="erros.ordem">{{ erros.ordem }}</FieldError>
        </Field>
        <Field orientation="horizontal">
          <Checkbox id="serv-ativo" v-model="f.ativo" />
          <FieldLabel for="serv-ativo">Ativo (aparece no site): {{ f.ativo ? 'sim' : 'não' }}</FieldLabel>
        </Field>
        <div class="flex flex-wrap gap-2">
          <Button type="submit" size="lg" :disabled="enviando">Salvar serviço</Button>
          <Button type="button" size="lg" variant="secondary" @click="aberto = false">Cancelar</Button>
        </div>
      </form>
    </template>

    <template v-else>
      <!-- Só depois da lista: a ordem sugerida do serviço novo (última + 1) sai dela. -->
      <div><Button :disabled="!lista" @click="abrir(null)">Novo serviço</Button></div>
      <div v-if="falhou"><Button variant="secondary" @click="carregar">Tentar de novo</Button></div>
      <div v-else-if="!lista" aria-busy="true"><span class="sr-only">Carregando…</span><Skeleton class="h-32" /></div>
      <p v-else-if="!lista.length" class="text-muted-foreground">Nenhum serviço ainda.</p>
      <ul v-else class="flex flex-col gap-2">
        <li v-for="(s, n) in lista" :key="s.id" :style="{'--ordem': n}" class="entrada flex flex-wrap items-center gap-3 rounded-md border border-border p-3">
          <div class="flex min-w-0 flex-1 flex-col">
            <strong class="wrap-anywhere">{{ s.nome }}</strong>
            <span class="text-muted-foreground">
              {{ nomeDaCategoria(s.categoria_id) }} · {{ formatarPreco(s.preco_centavos) }} · {{ s.duracao_min }} min
            </span>
          </div>
          <span class="text-muted-foreground">{{ s.ativo ? 'Ativo' : 'Inativo' }}</span>
          <Button variant="secondary" :aria-label="`Editar ${s.nome}`" @click="abrir(s)">Editar</Button>
        </li>
      </ul>
    </template>
  </div>
</template>
