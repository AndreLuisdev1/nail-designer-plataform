// Prévia do portfólio: fotos reais servidas de public/portfolio-previa, mostradas enquanto o painel ainda não tem fotos.
// O número é o mesmo da folha de contato usada para classificar as fotos. As fotos estão juntas por trabalho
// (a mesma unha fotografada de vários ângulos), olhando uma a uma. Título e descrição dizem só o que se vê na foto,
// porque ainda não sabemos o serviço de cada trabalho; o trecho entre asteriscos sai na fonte de destaque.
const TRABALHOS_PREVIA: {titulo: string; descricao: string; fotos: number[]}[] = [
  {titulo: 'Rosa com *traços em preto*', descricao: 'Pink e nude com linhas e estrelas desenhadas à mão.', fotos: [1, 2, 3, 4, 5]},
  {titulo: 'Azul *petróleo*', descricao: 'Uma cor só, profunda, com brilho.', fotos: [6, 32, 33, 34, 35, 36, 37, 38]},
  {titulo: 'Vermelho com *folhas brancas*', descricao: 'Vermelho intenso e folhas desenhadas em algumas unhas.', fotos: [7, 8, 9, 10]},
  {titulo: 'Azul-marinho *com glitter*', descricao: 'Marinho com degradê de glitter prata nas pontas.', fotos: [11, 12, 13, 14]},
  {titulo: 'Marrom *chocolate*', descricao: 'Tom quente e brilhante, em formato amendoado.', fotos: [15, 16, 17, 18]},
  {titulo: 'Pink com *linhas nude*', descricao: 'Pink com unhas de destaque em nude e traços curvos.', fotos: [19, 28, 56]},
  {titulo: 'Azul com *bolinhas*', descricao: 'Azul liso e unhas de destaque com bolinhas em tom claro.', fotos: [20, 21, 22, 23]},
  {titulo: '*Terracota*', descricao: 'Terracota em unhas longas e amendoadas.', fotos: [24, 25, 26, 27]},
  {titulo: 'Francesinha *amarela*', descricao: 'Base nude com a ponta contornada em amarelo.', fotos: [29, 30, 31]},
  {titulo: 'Rosa *cintilante*', descricao: 'Rosa com glitter fino, em unhas curtas.', fotos: [39, 50, 51, 52]},
  {titulo: 'Cromado *prata*', descricao: 'Efeito espelho em unhas curtas.', fotos: [40, 41, 42, 43, 44, 45, 46, 47, 48, 49]},
  {titulo: 'Branco *leitoso*', descricao: 'Branco translúcido em unhas amendoadas.', fotos: [53, 54, 55]},
];

export type FotoPrevia = {id: string; src: string; titulo: string; descricao: string; trabalho: string};

export const fotosPrevia: FotoPrevia[] = TRABALHOS_PREVIA.flatMap(({titulo, descricao, fotos}, t) =>
  fotos.map((numero) => {
    const n = String(numero).padStart(2, '0');
    return {id: `previa-${n}`, src: `/portfolio-previa/${n}.webp`, titulo, descricao, trabalho: `previa-${t}`};
  }),
);
