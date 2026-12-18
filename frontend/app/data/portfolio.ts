// Prévia do portfólio: fotos reais servidas de public/portfolio-previa, mostradas enquanto o painel ainda não tem fotos.
// O número é o mesmo da folha de contato usada para classificar as fotos. As fotos estão juntas por trabalho
// (a mesma unha fotografada de vários ângulos), olhando uma a uma; os títulos dizem só o que se vê na foto,
// porque ainda não sabemos o serviço de cada trabalho.
const TRABALHOS_PREVIA: {titulo: string; fotos: number[]}[] = [
  {titulo: 'Rosa com desenhos em preto', fotos: [1, 2, 3, 4, 5]},
  {titulo: 'Azul petróleo', fotos: [6, 32, 33, 34, 35, 36, 37, 38]},
  {titulo: 'Vermelho com folhas brancas', fotos: [7, 8, 9, 10]},
  {titulo: 'Azul-marinho com glitter prata', fotos: [11, 12, 13, 14]},
  {titulo: 'Marrom chocolate', fotos: [15, 16, 17, 18]},
  {titulo: 'Rosa com linhas em nude', fotos: [19, 28, 56]},
  {titulo: 'Azul com bolinhas', fotos: [20, 21, 22, 23]},
  {titulo: 'Terracota', fotos: [24, 25, 26, 27]},
  {titulo: 'Francesinha amarela', fotos: [29, 30, 31]},
  {titulo: 'Rosa com glitter', fotos: [39, 50, 51, 52]},
  {titulo: 'Cromado prata', fotos: [40, 41, 42, 43, 44, 45, 46, 47, 48, 49]},
  {titulo: 'Branco leitoso', fotos: [53, 54, 55]},
];

export type FotoPrevia = {id: string; src: string; titulo: string; trabalho: string};

export const fotosPrevia: FotoPrevia[] = TRABALHOS_PREVIA.flatMap(({titulo, fotos}, t) =>
  fotos.map((numero) => {
    const n = String(numero).padStart(2, '0');
    return {id: `previa-${n}`, src: `/portfolio-previa/${n}.webp`, titulo, trabalho: `previa-${t}`};
  }),
);
