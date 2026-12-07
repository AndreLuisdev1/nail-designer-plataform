// Linhas da view `meus_agendamentos`; instantes chegam em ISO UTC e são mostrados em São Paulo.

export type LinhaAgendamento = {
  id: string;
  servico_nome: string;
  inicio: string;
  fim: string;
  status: string;
  valor_final_centavos: number;
  avaliado: boolean;
};

export type MeuAgendamento = {
  id: string;
  servico: string;
  inicio: string;
  fim: string;
  status: string;
  valorFinal: number;
  avaliado: boolean;
};

const ROTULOS: Record<string, string> = {
  confirmado: 'Confirmado',
  reagendamento_pendente: 'Aguardando a Rachel',
  concluido: 'Concluído',
  faltou: 'Faltou',
  cancelado: 'Cancelado',
  reagendado: 'Reagendado',
  recusado: 'Pedido recusado',
};

// Só estes ainda valem como horário marcado; cancelado, recusado e reagendado aparecem em "Cancelados" enquanto a data não passa.
export const statusAtivo = (s: string) => s === 'confirmado' || s === 'reagendamento_pendente';

const formato = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const mapearAgendamento = (l: LinhaAgendamento): MeuAgendamento => ({
  id: l.id,
  servico: l.servico_nome,
  inicio: l.inicio,
  fim: l.fim,
  status: l.status,
  valorFinal: l.valor_final_centavos,
  avaliado: l.avaliado,
});

export const rotuloStatus = (s: string) => ROTULOS[s] ?? s;

/** `ter, 02/12 às 14:30`. */
export function formatarInicio(iso: string): string {
  const p = Object.fromEntries(formato.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.weekday!.replace('.', '')}, ${p.day}/${p.month} às ${p.hour}:${p.minute}`;
}

const JANELA_AVALIACAO_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Futuros (ainda no futuro e ativos) do mais próximo ao mais distante. `desmarcados` são os de data futura que não valem mais
 * (a cliente precisa saber). `avaliar` são os concluídos nos últimos 30 dias que ainda não receberam feedback. O resto que já passou
 * some da tela dela e continua com a Rachel e no "Baixar meus dados".
 */
export function separar(lista: MeuAgendamento[], agoraISO: string) {
  const agora = Date.parse(agoraISO);
  const porInicio = (a: MeuAgendamento, b: MeuAgendamento) => Date.parse(a.inicio) - Date.parse(b.inicio);
  const ordenada = [...lista].sort(porInicio);
  const futura = (a: MeuAgendamento) => Date.parse(a.inicio) >= agora;
  return {
    futuros: ordenada.filter((a) => futura(a) && statusAtivo(a.status)),
    desmarcados: ordenada.filter((a) => futura(a) && !statusAtivo(a.status)),
    avaliar: ordenada
      .filter((a) => a.status === 'concluido' && !a.avaliado && Date.parse(a.fim) >= agora - JANELA_AVALIACAO_MS)
      .reverse(),
  };
}
