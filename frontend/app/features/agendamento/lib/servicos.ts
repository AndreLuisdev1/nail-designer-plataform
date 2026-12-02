export type Servico = {
  id: string; // uuid do banco (usado nas chamadas ao banco)
  slug: string; // identifica o serviço na interface e em `?servico=`
  nome: string;
  nomeCurto: string; // usado onde o espaço é pouco (opções lado a lado)
  descricao: string;
  duracaoMin: number;
  mostrarDuracao: boolean; // false: a cliente não vê quanto tempo dura
  preco: number; // centavos
  categoria: string;
};

export type LinhaServico = {
  id: string;
  slug: string;
  nome: string;
  nome_curto: string;
  descricao: string;
  duracao_min: number;
  mostrar_duracao: boolean;
  preco_centavos: number;
  categorias_servico: {nome: string} | null;
};

export const mapearServico = (l: LinhaServico): Servico => ({
  id: l.id,
  slug: l.slug,
  nome: l.nome,
  nomeCurto: l.nome_curto,
  descricao: l.descricao,
  duracaoMin: l.duracao_min,
  mostrarDuracao: l.mostrar_duracao,
  preco: l.preco_centavos,
  categoria: l.categorias_servico?.nome ?? '',
});

export const buscarPorSlug = (lista: Servico[], slug: string | null | undefined) =>
  lista.find((s) => s.slug === slug);
