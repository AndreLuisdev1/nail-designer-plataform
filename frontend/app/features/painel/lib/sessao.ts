const SETE_DIAS = 7 * 24 * 60 * 60 * 1000;

/** A sessão do painel vale até 7 dias no aparelho; sem registro de entrada (ou ilegível) já está vencida. */
export const sessaoVencida = (entrouEm: number | null, agora: number): boolean =>
  entrouEm === null || !(agora - entrouEm <= SETE_DIAS);
