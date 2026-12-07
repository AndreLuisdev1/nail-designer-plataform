import {hojeSP} from './semana';

/** Colunas lidas de `agenda_admin` mais `criado_em` (vem de `agendamentos`). */
export type LinhaAgenda = {
  id: string;
  inicio: string;
  fim: string;
  status: string;
  servico_nome: string;
  cliente_nome: string | null;
  cliente_celular: string | null;
  valor_final_centavos: number;
  criado_em: string;
};

const HORA = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
/** "09:30" em São Paulo. */
export const horaSP = (iso: string) => HORA.format(new Date(iso));

/** Cor do selo de cada situação da reserva. */
export const selo = (status: string): 'confirmado' | 'concluido' | 'atencao' | 'encerrado' =>
  ({confirmado: 'confirmado', concluido: 'concluido', reagendamento_pendente: 'atencao', faltou: 'atencao'} as const)[
    status as 'confirmado'
  ] ?? 'encerrado';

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
