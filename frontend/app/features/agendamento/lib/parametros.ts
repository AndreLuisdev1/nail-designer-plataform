import {agruparPorDia, type Horario} from './horarios';
import {buscarPorSlug, type Servico} from './servicos';

export type Inicial = {passo: number; servicoId: string; data: string | null; hora: string};
export type Pedido = {slug: string | null; data: string | null; hora: string | null};

/** Parâmetros da URL vêm de fora: só valem se o serviço existe e o horário está mesmo livre. */
export function resolverInicial(p: Pedido, servicos: Servico[], horarios: Horario[] | null): Inicial {
  const vazio = {passo: 0, servicoId: '', data: null, hora: ''};
  const s = buscarPorSlug(servicos, p.slug);
  if (!s) return vazio;
  const horas = p.data ? agruparPorDia(horarios ?? []).get(p.data) : undefined;
  if (!p.data || !horas) return {...vazio, passo: 1, servicoId: s.slug};
  return p.hora && horas.includes(p.hora)
    ? {passo: 2, servicoId: s.slug, data: p.data, hora: p.hora}
    : {...vazio, passo: 1, servicoId: s.slug, data: p.data};
}
