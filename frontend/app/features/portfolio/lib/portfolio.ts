export type ItemPortfolio = {
  id: string;
  titulo: string;
  descricao: string | null;
  imagem_path: string;
  ordem: number;
  ativo: boolean;
  /** Fotos com o mesmo valor são do mesmo trabalho e abrem juntas, em leque. */
  trabalho: string;
};

export const COLUNAS_PORTFOLIO = 'id,titulo,descricao,imagem_path,ordem,ativo,trabalho';
export const BUCKET = 'portfolio';

/** Endereço público da foto no Storage (o bucket é público). */
export const urlDaFoto = (supabaseUrl: string, path: string): string =>
  `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${path}`;

/** Próxima posição do fim da fila. */
export const proximaOrdem = (itens: Pick<ItemPortfolio, 'ordem'>[]): number =>
  itens.reduce((m, i) => Math.max(m, i.ordem), 0) + 1;

/**
 * Junta as fotos do mesmo trabalho, na ordem em que a primeira foto de cada um aparece, sem mudar a ordem
 * das fotos dentro dele. A lista vem já ordenada (o painel define a ordem).
 */
export function agruparPorTrabalho<T extends {trabalho: string}>(fotos: readonly T[]): T[][] {
  const grupos = new Map<string, T[]>();
  for (const f of fotos) {
    const g = grupos.get(f.trabalho);
    if (g) g.push(f);
    else grupos.set(f.trabalho, [f]);
  }
  return [...grupos.values()];
}
