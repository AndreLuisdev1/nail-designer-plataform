<script setup lang="ts">
export type Secao = {titulo: string; paragrafos: string[]};

/** Página de texto legal em rascunho: largura de leitura e aviso de revisão. */
defineProps<{titulo: string; secoes: Secao[]; atualizado: string}>();
</script>

<template>
  <Faixa label="legal-titulo">
    <div class="flex max-w-reading flex-col gap-8">
      <div class="flex flex-col gap-3">
        <h1 id="legal-titulo">{{ titulo }}</h1>
        <p class="text-muted-foreground">Versão em rascunho, em revisão. Atualizada em {{ atualizado }}.</p>
      </div>
      <Alert variant="warning" role="note">
        <AlertTitle>Rascunho</AlertTitle>
        <AlertDescription>
          Este texto ainda não foi aprovado pela Rachel. Precisa ser revisado por um profissional antes de o
          site receber dados reais.
        </AlertDescription>
      </Alert>
      <section v-for="s in secoes" :key="s.titulo" class="flex flex-col gap-3">
        <h2>{{ s.titulo }}</h2>
        <p v-for="p in s.paragrafos" :key="p">{{ p }}</p>
      </section>
    </div>
  </Faixa>
</template>
