import {COLUNAS_PORTFOLIO, urlDaFoto, type ItemPortfolio} from '@/features/portfolio/lib/portfolio';

/** Fotos ativas do portfólio, lidas do banco no navegador. `null` = carregando; lista vazia = ainda sem fotos. */
export function usePortfolio() {
  const itens = ref<ItemPortfolio[] | null>(null);
  const erro = ref(false);

  async function carregar() {
    erro.value = false;
    try {
      const {data, error} = await useSupabase()
        .from('portfolio_itens')
        .select(COLUNAS_PORTFOLIO)
        .eq('ativo', true)
        .order('ordem')
        .order('criado_em')
        .overrideTypes<ItemPortfolio[], {merge: false}>();
      if (error) throw error;
      itens.value = data;
    } catch {
      erro.value = true;
    }
  }

  onMounted(carregar);

  const url = (path: string) => urlDaFoto(useRuntimeConfig().public.supabaseUrl, path);
  return {itens, erro, carregar, url};
}
