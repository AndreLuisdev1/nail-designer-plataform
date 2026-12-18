<script setup lang="ts">
import ProximosHorarios from '@/features/agendamento/ProximosHorarios.vue';
import Depoimentos from '@/features/feedback/Depoimentos.vue';
import {marca} from '@/data/marca';
import {fotosPrevia} from '@/data/portfolio';
import {agruparPorTrabalho} from '@/features/portfolio/lib/portfolio';

const {servicos, erro, carregar} = useServicos();
const {contato} = useContato();
const {itens: fotos, url: urlFoto} = usePortfolio();
// Os três primeiros trabalhos, pela capa: três fotos da mesma unha não mostram o que a Rachel faz.
const capas = <T extends {trabalho: string}>(lista: T[]) => agruparPorTrabalho(lista).slice(0, 3).map((t) => t[0]!);

const passos = [
  ['Escolha o serviço e um horário livre', 'Você vê a duração e o valor antes de decidir.'],
  ['Crie sua conta e confirme', 'Na etapa de dados, use e-mail e senha. Só o necessário.'],
  ['Pronto, horário marcado', 'A confirmação aparece na hora, com dia, horário e endereço.'],
] as const;
</script>

<template>
  <div>
    <Faixa label="inicio-titulo" compacta holofote>
      <div class="grid items-start gap-10 md:grid-cols-2">
        <div class="flex flex-col gap-5 lg:pt-8">
          <h1 id="inicio-titulo" class="text-display-1">
            Unhas alongadas, <em class="font-accent font-normal text-display-accent">com hora marcada</em>
          </h1>
          <p class="text-large text-muted-foreground">
            Atendimento em casa, com a {{ marca.profissional }}. Escolha um horário livre e confirme em poucos
            toques, sem esperar resposta no WhatsApp.
          </p>
          <div class="flex flex-wrap gap-3">
            <Button v-magnetico size="lg" as-child><NuxtLink to="/agendar">Ver todos os horários</NuxtLink></Button>
            <Button variant="secondary" size="lg" as-child>
              <NuxtLink to="/servicos">Serviços e valores</NuxtLink>
            </Button>
          </div>
        </div>
        <ProximosHorarios />
      </div>
    </Faixa>

    <Faixa fundo="marca" label="servicos-titulo">
      <h2 id="servicos-titulo">Serviços e valores</h2>
      <ErroServicos v-if="erro" @tentar="carregar" />
      <div v-else-if="!servicos" aria-busy="true">
        <span class="sr-only">Carregando…</span>
        <Skeleton class="h-64" />
      </div>
      <SemServicos v-else-if="!servicos.length" />
      <Card v-else class="py-2">
        <ItemGroup as="ul" class="gap-0 divide-y divide-border">
          <li v-for="s in servicos.slice(0, 4)" :key="s.id">
            <Item as-child class="rounded-none py-3 hover:bg-secondary-hover">
              <NuxtLink :to="`/agendar?servico=${s.slug}`">
                <ItemContent>
                  <ItemTitle>{{ s.nome }}</ItemTitle>
                  <ItemDescription class="line-clamp-2">{{ s.descricao }}</ItemDescription>
                </ItemContent>
                <ItemActions class="self-start">
                  <PrecoDuracao :preco="s.preco" :duracao-min="s.duracaoMin" :mostrar-duracao="s.mostrarDuracao" />
                </ItemActions>
              </NuxtLink>
            </Item>
          </li>
        </ItemGroup>
      </Card>
      <div>
        <Button variant="secondary" size="lg" as-child>
          <NuxtLink to="/servicos">Ver todos os serviços</NuxtLink>
        </Button>
      </div>
    </Faixa>

    <Faixa label="como-titulo">
      <div class="grid items-start gap-10 md:grid-cols-2">
        <div class="flex flex-col gap-4">
          <h2 id="como-titulo">Como funciona</h2>
          <ol class="flex flex-col gap-5">
            <li v-for="([titulo, texto], i) in passos" :key="titulo" class="flex items-start gap-4">
              <span class="font-display text-heading-1 text-accent-text tabular-nums" aria-hidden="true">
                {{ i + 1 }}
              </span>
              <span class="flex flex-col gap-1">
                <span class="font-semibold">{{ titulo }}</span>
                <span class="text-muted-foreground">{{ texto }}</span>
              </span>
            </li>
          </ol>
        </div>
        <div class="flex flex-col gap-4">
          <h2>Onde</h2>
          <p>
            Atendimento na casa da {{ marca.profissional }}, em {{ contato.linha2 }}. O endereço
            completo está na página de contato.
          </p>
          <Alert variant="info" role="note">
            <AlertTitle>Cancelamento até {{ marca.prazoCancelamentoHoras }} h antes</AlertTitle>
            <AlertDescription>Depois disso, fale direto com a Rachel para combinar.</AlertDescription>
          </Alert>
          <div>
            <Button variant="secondary" as-child
              ><NuxtLink to="/contato">Endereço e contato</NuxtLink></Button
            >
          </div>
        </div>
      </div>
    </Faixa>

    <Depoimentos />

    <Faixa fundo="marca" label="portfolio-titulo">
      <div class="flex flex-wrap items-center gap-3">
        <h2 id="portfolio-titulo">Trabalhos recentes</h2>
        <Exemplo v-if="fotos && !fotos.length" label="Prévia" />
      </div>
      <div v-if="fotos?.length" class="grid gap-4 xs:grid-cols-2 md:grid-cols-3">
        <FotoPortfolio v-for="f in capas(fotos)" :key="f.id" :src="urlFoto(f.imagem_path)" :titulo="f.titulo" :descricao="f.descricao" />
      </div>
      <div v-else class="grid gap-4 xs:grid-cols-2 md:grid-cols-3">
        <FotoPortfolio v-for="f in capas(fotosPrevia)" :key="f.id" :src="f.src" :titulo="f.titulo" :descricao="f.descricao" />
      </div>
      <div>
        <Button variant="secondary" size="lg" as-child
          ><NuxtLink to="/portfolio">Ver portfólio</NuxtLink></Button
        >
      </div>
    </Faixa>
  </div>
</template>
