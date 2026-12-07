// Tema claro ou escuro. Sem escolha guardada, segue o sistema; o botão do topo grava a escolha em
// localStorage ('tema'), que guarda só essa preferência, nenhum dado pessoal. O script do <head>
// (nuxt.config) aplica a classe .dark antes da primeira pintura, para a página não piscar clara.
export const CHAVE_TEMA = 'tema';

export function useTema() {
  const escuro = useState('tema-escuro', () => false);

  onMounted(() => {
    escuro.value = document.documentElement.classList.contains('dark');
    // Sem escolha guardada, acompanha a troca de tema do sistema com a página aberta.
    const sistema = matchMedia('(prefers-color-scheme: dark)');
    const seguir = (e: MediaQueryListEvent) => {
      if (localStorage.getItem(CHAVE_TEMA)) return;
      aplicar(e.matches);
    };
    sistema.addEventListener('change', seguir);
    onBeforeUnmount(() => sistema.removeEventListener('change', seguir));
  });

  function aplicar(valor: boolean) {
    escuro.value = valor;
    document.documentElement.classList.toggle('dark', valor);
  }

  function alternar() {
    aplicar(!escuro.value);
    localStorage.setItem(CHAVE_TEMA, escuro.value ? 'escuro' : 'claro');
  }

  return {escuro, alternar};
}
