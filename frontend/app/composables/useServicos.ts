import {mapearServico, type LinhaServico, type Servico} from '@/features/agendamento/lib/servicos';

const COLUNAS = 'id,slug,nome,nome_curto,descricao,duracao_min,mostrar_duracao,preco_centavos,categorias_servico(nome)';
let pendente: Promise<void> | null = null;

/** Serviços ativos lidos do banco no navegador (nada vem do build). `null` = ainda carregando. */
export function useServicos() {
  const servicos = useState<Servico[] | null>('servicos', () => null);
  const erro = useState('servicos-erro', () => false);

  // Telas que montam juntas (início) compartilham a mesma chamada.
  function carregar() {
    erro.value = false;
    pendente ??= (async () => {
      try {
        const {data, error} = await useSupabase()
          .from('servicos')
          .select(COLUNAS)
          .eq('ativo', true)
          .order('ordem')
          .overrideTypes<LinhaServico[], {merge: false}>();
        if (error) throw error;
        servicos.value = data.map(mapearServico);
      } catch {
        erro.value = true;
      }
    })().finally(() => (pendente = null)); // .finally fora do async: limpa depois da atribuição, mesmo que falhe na hora
    return pendente;
  }

  onMounted(() => {
    if (servicos.value === null) carregar();
  });

  return {servicos, erro, carregar};
}
