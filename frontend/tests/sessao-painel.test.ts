import {beforeEach, describe, expect, it, vi} from 'vitest';
import {ENTROU_EM} from '../app/features/painel/lib/sessao';

type Armazenamento = {getItem(k: string): string | null; setItem(k: string, v: string): void};
let armazenamento: Armazenamento;
vi.mock('@supabase/supabase-js', () => ({
  createClient: (_u: string, _k: string, o: {auth: {storage: Armazenamento}}) => {
    armazenamento = o.auth.storage;
    return {};
  },
}));

const disco = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => disco.get(k) ?? null,
  setItem: (k: string, v: string) => void disco.set(k, v),
  removeItem: (k: string) => void disco.delete(k),
});
vi.stubGlobal('useRuntimeConfig', () => ({public: {supabaseUrl: 'http://x', supabaseAnonKey: 'k'}}));

const carregar = async () => {
  vi.resetModules();
  const m = await import('../app/composables/useSupabasePainel');
  m.useSupabasePainel();
  return m;
};

describe('sessão do painel no aparelho', () => {
  beforeEach(() => disco.clear());

  it('leva a sessão da memória ao aparelho ao concluir a entrada', async () => {
    const {guardarNoAparelho} = await carregar();
    armazenamento.setItem('painel-sessao', 'nova');
    expect(disco.size).toBe(0);
    guardarNoAparelho();
    expect(disco.get('painel-sessao')).toBe('nova');
  });

  it('com o aparelho já valendo, a sobra da memória não passa por cima da sessão guardada', async () => {
    const {guardarNoAparelho} = await carregar();
    armazenamento.setItem('painel-sessao', 'velha, sem o código');
    disco.set(ENTROU_EM, '1'); // outra aba concluiu a entrada
    disco.set('painel-sessao', 'a que vale');
    guardarNoAparelho();
    expect(disco.get('painel-sessao')).toBe('a que vale');
  });

  it('esquecerDoAparelho apaga a sessão e o início dos 7 dias', async () => {
    const {esquecerDoAparelho} = await carregar();
    disco.set(ENTROU_EM, '1');
    disco.set('painel-sessao', 'sobra');
    esquecerDoAparelho();
    expect(disco.size).toBe(0);
    armazenamento.setItem('painel-sessao', 'nova');
    expect(disco.size).toBe(0); // a próxima entrada nasce na memória
  });
});
