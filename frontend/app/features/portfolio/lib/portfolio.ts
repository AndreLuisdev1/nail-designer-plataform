export type ItemPortfolio = {
  id: string;
  titulo: string;
  descricao: string | null;
  imagem_path: string;
  ordem: number;
  ativo: boolean;
};

export const COLUNAS_PORTFOLIO = 'id,titulo,descricao,imagem_path,ordem,ativo';
export const BUCKET = 'portfolio';

/** Endereço público da foto no Storage (o bucket é público). */
export const urlDaFoto = (supabaseUrl: string, path: string): string =>
  `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${path}`;

/** Próxima posição do fim da fila. */
export const proximaOrdem = (itens: Pick<ItemPortfolio, 'ordem'>[]): number =>
  itens.reduce((m, i) => Math.max(m, i.ordem), 0) + 1;
