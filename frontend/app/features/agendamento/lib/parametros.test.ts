import {describe, expect, it} from 'vitest';
import {resolverInicial} from './parametros';
import type {Horario} from './horarios';
import type {Servico} from './servicos';

const gel = {id: 'uuid-gel', slug: 'gel'} as Servico;
const horarios: Horario[] = [
  {data: '2026-12-02', hora: '09:00', inicio: '2026-12-02T09:00:00-03:00'},
  {data: '2026-12-02', hora: '16:00', inicio: '2026-12-02T16:00:00-03:00'},
];
const pedido = (slug: string | null, data: string | null = null, hora: string | null = null) => ({
  slug,
  data,
  hora,
});
const resolver = (...a: Parameters<typeof pedido>) => resolverInicial(pedido(...a), [gel], horarios);

describe('resolverInicial (dados vindos da URL)', () => {
  it('ignora serviço inexistente', () => {
    expect(resolver('nao-existe', '2026-12-02', '09:00')).toEqual({
      passo: 0,
      servicoId: '',
      data: null,
      hora: '',
    });
    expect(resolver(null)).toEqual({passo: 0, servicoId: '', data: null, hora: ''});
  });
  it('vai para a escolha de horário quando só há serviço', () => {
    expect(resolver('gel')).toEqual({passo: 1, servicoId: 'gel', data: null, hora: ''});
  });
  it('ignora data sem horário livre', () => {
    expect(resolver('gel', '2099-01-01', '09:00')).toEqual({
      passo: 1,
      servicoId: 'gel',
      data: null,
      hora: '',
    });
  });
  it('pula para os dados quando serviço, dia e hora estão livres', () => {
    expect(resolver('gel', '2026-12-02', '16:00')).toEqual({
      passo: 2,
      servicoId: 'gel',
      data: '2026-12-02',
      hora: '16:00',
    });
  });
  it('ignora hora que não está livre, mas guarda o dia', () => {
    expect(resolver('gel', '2026-12-02', '03:00')).toEqual({
      passo: 1,
      servicoId: 'gel',
      data: '2026-12-02',
      hora: '',
    });
  });
  it('ignora lixo em qualquer parâmetro', () => {
    const longo = 'x'.repeat(5000);
    expect(resolver('<script>', '<script>', '<script>').passo).toBe(0);
    expect(resolver('gel', '<script>', longo)).toEqual({passo: 1, servicoId: 'gel', data: null, hora: ''});
    expect(resolver('gel', '__proto__', longo).data).toBeNull();
    expect(resolver(longo, longo, longo).passo).toBe(0);
  });
});
