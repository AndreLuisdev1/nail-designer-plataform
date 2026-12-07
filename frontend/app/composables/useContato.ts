import {COLUNAS_CONTATO, CONTATO_PADRAO, paraExibicao, type Contato} from '@/features/contato/lib/contato';

let pendente: Promise<void> | null = null;

/** Contato lido do banco no navegador. Até a leitura chegar (ou se falhar) valem os dados publicados em CONTATO_PADRAO. */
export function useContato() {
  const linha = useState<Contato>('contato', () => CONTATO_PADRAO);
  const lido = useState('contato-lido', () => false);

  function carregar() {
    pendente ??= (async () => {
      try {
        const {data, error} = await useSupabase().from('contato').select(COLUNAS_CONTATO).maybeSingle<Contato>();
        if (!error && data) {
          linha.value = data;
          lido.value = true;
        }
      } catch {
        /* segue com os dados padrão */
      }
    })().finally(() => (pendente = null));
    return pendente;
  }

  onMounted(() => {
    if (!lido.value) void carregar();
  });

  return {contato: computed(() => paraExibicao(linha.value)), linha, carregar};
}
