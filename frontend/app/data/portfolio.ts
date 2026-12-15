// Prévia do portfólio: fotos reais servidas de public/portfolio-previa, mostradas enquanto o painel ainda não tem fotos.
// Os títulos são provisórios (só o número), porque ainda não sabemos o tipo de cada trabalho.
// O número é o mesmo da folha de contato usada para classificar as fotos.
export const TOTAL_FOTOS_PREVIA = 56;

export const fotosPrevia = Array.from({length: TOTAL_FOTOS_PREVIA}, (_, i) => {
  const n = String(i + 1).padStart(2, '0');
  return {id: `previa-${n}`, src: `/portfolio-previa/${n}.webp`, titulo: `Trabalho ${n}`};
});
