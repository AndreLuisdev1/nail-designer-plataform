<script setup lang="ts">
import {traduzirErro} from '@/features/agendamento/lib/erros';
import {agruparPorTrabalho, tituloSemMarcas, BUCKET, COLUNAS_PORTFOLIO, proximaOrdem, urlDaFoto, type ItemPortfolio} from '@/features/portfolio/lib/portfolio';
import RecorteFoto from './RecorteFoto.vue';

// Telas: lista -> (escolher foto) recorte -> dados da foto. Editar um item pula direto para os dados e deixa trocar a foto.
type Etapa = 'lista' | 'recorte' | 'dados';

// Verdadeiro fora da lista (enquadrando ou preenchendo): a página esconde o resto para não distrair.
const foraDaLista = defineModel<boolean>('aberto', {default: false});

const supabase = useSupabasePainel();
const armazem = supabase.storage.from(BUCKET);
const base = useRuntimeConfig().public.supabaseUrl;

const lista = ref<ItemPortfolio[] | null>(null);
const falhou = ref(false);
const erro = ref('');
const erros = ref<Record<string, string>>({});
const etapa = ref<Etapa>('lista');
const editando = ref<ItemPortfolio | null>(null);
const arquivo = ref<File | null>(null);
const recortada = ref<{blob: Blob; previa: string} | null>(null);
const excluindo = ref<string | null>(null);
const ocupado = ref(false);
// trabalho vazio = trabalho novo, só com esta foto.
const f = reactive({titulo: '', descricao: '', ativo: true, autorizada: false, trabalho: ''});
// Fotos do mesmo trabalho abrem juntas no site. A escolha mostra cada trabalho pelo título da primeira foto.
const trabalhos = computed(() => agruparPorTrabalho(lista.value ?? []));
const fotosNoTrabalho = (i: ItemPortfolio) => trabalhos.value.find((t) => t[0]!.trabalho === i.trabalho)?.length ?? 1;
// Juntando uma foto nova a um trabalho, o título e a descrição dele já vêm preenchidos.
watch(
  () => f.trabalho,
  (t) => {
    const primeira = trabalhos.value.find((g) => g[0]!.trabalho === t)?.[0];
    if (!editando.value && primeira && !f.titulo.trim()) Object.assign(f, {titulo: primeira.titulo, descricao: primeira.descricao ?? ''});
  },
);
watch(etapa, (e) => (foraDaLista.value = e !== 'lista'));

async function carregar() {
  falhou.value = false;
  const {data, error} = await supabase
    .from('portfolio_itens')
    .select(COLUNAS_PORTFOLIO)
    .order('ordem')
    .order('criado_em')
    .overrideTypes<ItemPortfolio[], {merge: false}>();
  if (error) {
    falhou.value = true;
    erro.value = traduzirErro(error).mensagem;
    return;
  }
  lista.value = data;
}

function voltar() {
  etapa.value = 'lista';
  editando.value = null;
  arquivo.value = null;
  recortada.value = null;
  erros.value = {};
}

function escolherArquivo(e: Event) {
  const alvo = e.target as HTMLInputElement;
  const escolhido = alvo.files?.[0];
  alvo.value = ''; // permite escolher o mesmo arquivo de novo
  if (!escolhido) return;
  erro.value = '';
  arquivo.value = escolhido;
  etapa.value = 'recorte';
}

function novo() {
  editando.value = null;
  Object.assign(f, {titulo: '', descricao: '', ativo: true, autorizada: false, trabalho: ''});
  recortada.value = null;
  etapa.value = 'dados';
}

function editar(i: ItemPortfolio) {
  editando.value = i;
  Object.assign(f, {titulo: i.titulo, descricao: i.descricao ?? '', ativo: i.ativo, autorizada: true, trabalho: i.trabalho});
  recortada.value = null;
  etapa.value = 'dados';
}

function recorteProntoVeio(blob: Blob) {
  const leitor = new FileReader(); // data: URL, já liberada pela política de segurança (blob: não é)
  leitor.onload = () => {
    recortada.value = {blob, previa: String(leitor.result)};
    etapa.value = 'dados';
  };
  leitor.readAsDataURL(blob);
}

const extensaoDe = (blob: Blob) => (blob.type === 'image/webp' ? 'webp' : 'jpg');

async function enviarFoto(blob: Blob): Promise<string> {
  const path = `${crypto.randomUUID()}.${extensaoDe(blob)}`;
  // Um dia de cache, não um ano: se a cliente pedir a retirada, a foto não pode continuar aparecendo por meses.
  const {error} = await armazem.upload(path, blob, {contentType: blob.type, cacheControl: '86400', upsert: false});
  if (error) throw error;
  return path;
}

// remove() não dá erro quando a regra nega: o que importa é o arquivo ter saído.
async function apagarFoto(path: string) {
  const {data, error} = await armazem.remove([path]);
  if (error) throw error;
  if (data?.length) return;
  // Nada removido: ou a regra negou, ou o arquivo já não existe (exclusão que parou no meio). Só o segundo caso segue.
  const {data: existe, error: erroExiste} = await armazem.exists(path);
  if (erroExiste || existe) throw new Error('A foto não foi apagada.');
}

function validar() {
  const e: Record<string, string> = {};
  if (!f.titulo.trim() || f.titulo.trim().length > 80) e.titulo = 'Digite um título de até 80 letras.';
  if (f.descricao.trim().length > 300) e.descricao = 'A descrição cabe em até 300 letras.';
  if (!editando.value && !recortada.value) e.foto = 'Escolha a foto.';
  if (recortada.value && !f.autorizada) e.autorizada = 'Confirme que a cliente autorizou a publicação da foto.';
  erros.value = e;
  return !Object.keys(e).length;
}

async function salvar() {
  if (ocupado.value) return;
  erro.value = '';
  if (!validar()) {
    await nextTick();
    document.querySelector<HTMLElement>('#portfolio-form [aria-invalid="true"]')?.focus();
    return;
  }
  ocupado.value = true;
  let novoPath: string | null = null;
  try {
    const campos = {titulo: f.titulo.trim(), descricao: f.descricao.trim() || null, ativo: f.ativo, trabalho: f.trabalho || crypto.randomUUID()};
    if (recortada.value) novoPath = await enviarFoto(recortada.value.blob);
    if (editando.value) {
      const {error} = await supabase
        .from('portfolio_itens')
        .update(novoPath ? {...campos, imagem_path: novoPath} : campos)
        .eq('id', editando.value.id);
      if (error) throw error;
      // Foto antiga: só depois de o banco já apontar para a nova. Se a remoção falhar, a lista avisa abaixo.
      if (novoPath) {
        const antiga = editando.value.imagem_path;
        await apagarFoto(antiga).catch(() => (erro.value = `A foto nova foi salva, mas a antiga (${antiga}) não pôde ser apagada do armazenamento. Avise quem cuida do sistema.`));
      }
    } else {
      const {error} = await supabase.from('portfolio_itens').insert({...campos, imagem_path: novoPath, ordem: proximaOrdem(lista.value ?? [])});
      if (error) throw error;
    }
    voltar();
    await carregar();
  } catch (e) {
    // Foto enviada que não virou item não pode ficar solta no armazenamento público.
    if (novoPath) await apagarFoto(novoPath).catch(() => undefined);
    erro.value = traduzirErro(e).mensagem;
  } finally {
    ocupado.value = false;
  }
}

async function mover(i: number, delta: -1 | 1) {
  const a = lista.value?.[i];
  const b = lista.value?.[i + delta];
  if (!a || !b || ocupado.value) return;
  ocupado.value = true;
  erro.value = '';
  const r = await Promise.all([
    supabase.from('portfolio_itens').update({ordem: b.ordem}).eq('id', a.id),
    supabase.from('portfolio_itens').update({ordem: a.ordem}).eq('id', b.id),
  ]);
  ocupado.value = false;
  if (r[0].error || r[1].error) erro.value = traduzirErro(r[0].error ?? r[1].error).mensagem;
  await carregar();
}

async function excluir(i: ItemPortfolio) {
  if (ocupado.value) return;
  ocupado.value = true;
  erro.value = '';
  try {
    // Arquivo primeiro: sem ele a foto sairia do site, mas continuaria acessível por endereço direto.
    await apagarFoto(i.imagem_path);
    const {error} = await supabase.from('portfolio_itens').delete().eq('id', i.id);
    if (error) throw error;
    excluindo.value = null;
    await carregar();
  } catch (e) {
    erro.value = traduzirErro(e).mensagem;
  } finally {
    ocupado.value = false;
  }
}

onMounted(carregar);
</script>

<template>
  <section aria-labelledby="portfolio-painel" :data-sem-puxar="etapa === 'recorte' || undefined" class="flex flex-col gap-4">
    <h2 id="portfolio-painel">Portfólio</h2>
    <Alert v-if="erro" variant="warning" role="alert" class="entrada"><AlertDescription>{{ erro }}</AlertDescription></Alert>

    <template v-if="etapa === 'recorte' && arquivo">
      <h3>Enquadrar a foto</h3>
      <RecorteFoto :arquivo="arquivo" @pronto="recorteProntoVeio" @cancelar="editando || recortada ? (etapa = 'dados') : voltar()" />
    </template>

    <form v-else-if="etapa === 'dados'" id="portfolio-form" class="flex flex-col gap-4" novalidate @submit.prevent="salvar">
      <h3>{{ editando ? `Editar ${editando.titulo}` : 'Nova foto' }}</h3>
      <img
        v-if="recortada || editando"
        :src="recortada ? recortada.previa : urlDaFoto(base, editando!.imagem_path)"
        :alt="`Foto: ${f.titulo || 'sem título'}`"
        width="960"
        height="1200"
        class="aspect-4/5 w-full max-w-xs rounded-xl bg-muted object-cover ring-1 ring-border"
      />
      <Field>
        <FieldLabel for="pf-arquivo">{{ editando || recortada ? 'Trocar a foto' : 'Foto (JPG, PNG ou WebP)' }}</FieldLabel>
        <Input id="pf-arquivo" type="file" accept="image/*" :aria-invalid="!!erros.foto" @change="escolherArquivo" />
        <FieldDescription>Você escolhe o enquadramento na próxima tela.</FieldDescription>
        <FieldError v-if="erros.foto">{{ erros.foto }}</FieldError>
      </Field>
      <Field>
        <FieldLabel for="pf-titulo">Título</FieldLabel>
        <Input id="pf-titulo" v-model="f.titulo" maxlength="80" autocomplete="off" aria-describedby="pf-titulo-dica" :aria-invalid="!!erros.titulo" />
        <FieldDescription id="pf-titulo-dica">
          Para destacar uma palavra na letra itálica da marca, coloque-a entre asteriscos: Azul *petróleo*.
          <template v-if="f.titulo.includes('*')"> Fica assim no site: <strong class="font-heading"><TituloTrabalho :titulo="f.titulo" /></strong></template>
        </FieldDescription>
        <FieldError v-if="erros.titulo">{{ erros.titulo }}</FieldError>
      </Field>
      <Field>
        <FieldLabel for="pf-descricao">Descrição (opcional)</FieldLabel>
        <Textarea id="pf-descricao" v-model="f.descricao" maxlength="300" :aria-invalid="!!erros.descricao" />
        <FieldError v-if="erros.descricao">{{ erros.descricao }}</FieldError>
      </Field>
      <Field v-if="trabalhos.length">
        <FieldLabel for="pf-trabalho">Trabalho</FieldLabel>
        <NativeSelect id="pf-trabalho" v-model="f.trabalho" class="w-full">
          <NativeSelectOption value="">Trabalho novo, só esta foto</NativeSelectOption>
          <NativeSelectOption v-for="t in trabalhos" :key="t[0]!.trabalho" :value="t[0]!.trabalho">
            {{ tituloSemMarcas(t[0]!.titulo) }} ({{ t.length === 1 ? '1 foto' : `${t.length} fotos` }})
          </NativeSelectOption>
        </NativeSelect>
        <FieldDescription>Fotos da mesma unha ficam juntas no site e abrem em leque.</FieldDescription>
      </Field>
      <Field orientation="horizontal">
        <Checkbox id="pf-ativo" v-model="f.ativo" />
        <FieldLabel for="pf-ativo">Aparece no site: {{ f.ativo ? 'sim' : 'não' }}</FieldLabel>
      </Field>
      <Field v-if="recortada" orientation="horizontal">
        <Checkbox id="pf-autorizada" v-model="f.autorizada" :aria-invalid="!!erros.autorizada" />
        <div class="flex flex-col gap-1">
          <FieldLabel for="pf-autorizada">Tenho a autorização da cliente para publicar esta foto</FieldLabel>
          <FieldError v-if="erros.autorizada">{{ erros.autorizada }}</FieldError>
        </div>
      </Field>
      <div class="flex flex-wrap gap-2">
        <Button type="submit" size="lg" :disabled="ocupado" :aria-busy="ocupado">Salvar foto</Button>
        <Button type="button" size="lg" variant="secondary" @click="voltar">Cancelar</Button>
      </div>
    </form>

    <template v-else>
      <div class="flex flex-col gap-2">
        <Button class="self-start" @click="novo">Adicionar foto</Button>
      </div>
      <Button v-if="falhou" variant="secondary" class="self-start" @click="carregar">Tentar de novo</Button>
      <div v-else-if="!lista" aria-busy="true"><span class="sr-only">Carregando…</span><Skeleton class="h-32" /></div>
      <p v-else-if="!lista.length" class="text-muted-foreground">
        Nenhuma foto ainda. Enquanto não houver, o site mostra espaços de exemplo.
      </p>
      <ul v-else class="flex flex-col gap-2">
        <li v-for="(i, n) in lista" :key="i.id" class="entrada flex flex-col gap-3 rounded-md border border-border p-3" :style="{'--ordem': n}">
          <div class="flex items-center gap-3">
            <img :src="urlDaFoto(base, i.imagem_path)" alt="" width="48" height="60" loading="lazy" class="aspect-4/5 w-12 shrink-0 rounded-md bg-muted object-cover" />
            <div class="flex min-w-0 flex-1 flex-col">
              <strong class="wrap-anywhere"><TituloTrabalho :titulo="i.titulo" /></strong>
              <span class="text-supporting text-muted-foreground">
                {{ i.ativo ? 'Aparece no site' : 'Oculta' }}<template v-if="fotosNoTrabalho(i) > 1"> · trabalho com {{ fotosNoTrabalho(i) }} fotos</template>
                <template v-if="!i.ativo"> (o arquivo continua guardado; para retirar de vez, use Excluir)</template>
              </span>
            </div>
          </div>
          <div v-if="excluindo === i.id" class="flex flex-col gap-2" role="group" :aria-label="`Confirmar exclusão de ${i.titulo}`">
            <p>Excluir "{{ i.titulo }}"? A foto sai do site e do armazenamento.</p>
            <div class="flex flex-wrap gap-2">
              <SegurarParaConfirmar :disabled="ocupado" @confirmar="excluir(i)">Segure para excluir</SegurarParaConfirmar>
              <Button variant="secondary" @click="excluindo = null">Não</Button>
            </div>
          </div>
          <div v-else class="flex flex-wrap gap-2">
            <Button variant="secondary" :aria-label="`Editar ${i.titulo}`" @click="editar(i)">Editar</Button>
            <Button variant="secondary" :disabled="n === 0 || ocupado" :aria-label="`Subir ${i.titulo}`" @click="mover(n, -1)">Subir</Button>
            <Button variant="secondary" :disabled="n === lista.length - 1 || ocupado" :aria-label="`Descer ${i.titulo}`" @click="mover(n, 1)">Descer</Button>
            <Button variant="secondary" :aria-label="`Excluir ${i.titulo}`" @click="excluindo = i.id">Excluir</Button>
          </div>
        </li>
      </ul>
    </template>
  </section>
</template>
