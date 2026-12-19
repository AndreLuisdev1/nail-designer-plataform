<script setup lang="ts">
/** Link para os termos de uso ou a política de privacidade: abre o texto num dialog, sem sair da página. */
const {tipo} = defineProps<{tipo: 'termos' | 'privacidade'}>();

const aberto = ref(false);
const rota = computed(() => (tipo === 'termos' ? '/termos' : '/privacidade'));
const termos = useTextoTermos();
const privacidade = useTextoPrivacidade();
const texto = computed(() => (tipo === 'termos' ? termos.value : privacidade.value));
</script>

<template>
  <!-- O href real fica para quem abre em outra aba; o clique comum abre o dialog. -->
  <a :href="rota" class="link text-link hover:text-link-hover" @click.prevent="aberto = true"><slot /></a>
  <Dialog v-model:open="aberto">
    <DialogContent class="gap-6">
      <DialogHeader class="pr-12">
        <DialogTitle class="text-xl">{{ texto.titulo }}</DialogTitle>
        <DialogDescription
          >Versão em rascunho, em revisão. Atualizada em {{ texto.atualizado }}.</DialogDescription
        >
      </DialogHeader>
      <section v-for="s in texto.secoes" :key="s.titulo" class="flex flex-col gap-3">
        <h2 class="text-lg">{{ s.titulo }}</h2>
        <p v-for="p in s.paragrafos" :key="p">{{ p }}</p>
      </section>
    </DialogContent>
  </Dialog>
</template>
