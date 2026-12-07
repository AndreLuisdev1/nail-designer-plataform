<script setup lang="ts">
import {marca} from '@/data/marca';

useSeoMeta({title: 'Sobre', description: `Conheça a ${marca.profissional} e como é o atendimento.`});

// Texto de EXEMPLO: a Rachel vai escrever a própria apresentação. Nada aqui afirma anos de experiência ou cursos.
const perguntas = [
  [
    'Quanto tempo dura o alongamento?',
    'Com manutenção a cada três ou quatro semanas, o alongamento se mantém bonito e firme. O tempo exato depende do seu crescimento e da sua rotina.',
  ],
  [
    'O alongamento estraga a unha natural?',
    'Quando a aplicação e a remoção são bem feitas, a unha natural é preservada. Por isso a remoção também é um serviço, nunca feita no improviso.',
  ],
  [
    'Posso escolher o formato e a cor na hora?',
    'Pode. Se tiver uma referência, traga uma foto. A duração do atendimento pode mudar conforme o desenho.',
  ],
  [
    'E se eu me atrasar?',
    'Avise assim que puder pelo contato da página. Atrasos longos podem exigir remarcar, para não atrasar a próxima cliente.',
  ],
] as const;
</script>

<template>
  <div>
    <Faixa label="sobre-titulo">
      <div class="grid items-start gap-10 sm:grid-cols-2">
        <div class="flex flex-col gap-5">
          <div class="flex flex-wrap items-center gap-3">
            <h1 id="sobre-titulo">Prazer, eu sou a {{ marca.profissional }}</h1>
            <Exemplo label="Texto de exemplo" />
          </div>
          <p class="text-large">
            Atendo em casa, com hora marcada, para que cada cliente tenha o tempo e a atenção que o
            alongamento pede.
          </p>
          <p class="text-muted-foreground">
            Meu trabalho é deixar a unha do jeito que você imaginou e firme até a próxima manutenção. Gosto de
            ouvir antes de começar: formato, comprimento, cor e a sua rotina mudam o resultado.
          </p>
          <p class="text-muted-foreground">
            Este texto é um exemplo. A apresentação definitiva vai ser escrita pela {{ marca.profissional }}.
          </p>
          <div class="flex flex-wrap gap-3">
            <Button v-magnetico size="lg" as-child><NuxtLink to="/agendar">Agendar horário</NuxtLink></Button>
            <Button variant="secondary" size="lg" as-child>
              <NuxtLink to="/portfolio">Ver portfólio</NuxtLink>
            </Button>
          </div>
        </div>
        <FotoExemplo :titulo="`Retrato da ${marca.profissional}`" detalhe="Foto em breve" />
      </div>
    </Faixa>

    <Faixa fundo="marca" label="perguntas-titulo">
      <div class="flex flex-wrap items-center gap-3">
        <h2 id="perguntas-titulo">Perguntas frequentes</h2>
        <Exemplo label="Respostas de exemplo" />
      </div>
      <div class="grid gap-8 sm:grid-cols-2">
        <div v-for="[p, r] in perguntas" :key="p" class="flex flex-col gap-2">
          <h3>{{ p }}</h3>
          <p class="text-muted-foreground">{{ r }}</p>
        </div>
      </div>
    </Faixa>
  </div>
</template>
