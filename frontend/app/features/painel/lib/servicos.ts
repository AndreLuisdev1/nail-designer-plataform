/** Endereço curto do serviço: minúsculas, sem acento, hífens, até 40 (o banco exige `^[a-z0-9]+(-[a-z0-9]+)*$`). */
export const slugDe = (nome: string): string =>
  nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
