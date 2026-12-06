import {hojeSP} from './semana';

/** Colunas lidas de `agenda_admin` mais `criado_em` (vem de `agendamentos`). */
export type LinhaAgenda = {
  id: string;
  inicio: string;
  status: string;
  servico_nome: string;
  cliente_nome: string | null;
  cliente_celular: string | null;
  valor_final_centavos: number;
  criado_em: string;
};

/** Dia (em São Paulo) → reservas do dia por horário. */
export function agruparPorDia(linhas: LinhaAgenda[]): Map<string, LinhaAgenda[]> {
  const grupos = new Map<string, LinhaAgenda[]>();
  for (const l of [...linhas].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))) {
    const dia = hojeSP(new Date(l.inicio));
    grupos.set(dia, [...(grupos.get(dia) ?? []), l]);
  }
  return grupos;
}

/** Sem visita anterior (primeira vez) nada é novo. */
export const eNova = (criadoEm: string, ultimaVisita: string | null): boolean =>
  ultimaVisita !== null && Date.parse(criadoEm) > Date.parse(ultimaVisita);
