const SETE_DIAS = 7 * 24 * 60 * 60 * 1000;

export const ENTROU_EM = 'painel-entrou-em';

/** A sessão do painel vale até 7 dias no aparelho; sem registro, ilegível ou com data no futuro, já está vencida. */
export const sessaoVencida = (entrouEm: number | null, agora: number): boolean =>
  entrouEm === null || !(agora - entrouEm >= 0 && agora - entrouEm <= SETE_DIAS);
