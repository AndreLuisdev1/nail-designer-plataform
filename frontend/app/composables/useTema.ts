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

  function trocar() {
    aplicar(!escuro.value);
    localStorage.setItem(CHAVE_TEMA, escuro.value ? 'escuro' : 'claro');
  }

  // O tema novo se espalha num círculo a partir do botão tocado (View Transitions; CSS em main.css).
  // Troca seca quando o navegador não tem a API, com movimento reduzido e pelo teclado (detail 0).
  function alternar(evento?: MouseEvent) {
    const botao = evento?.currentTarget;
    if (
      !evento?.detail ||
      !(botao instanceof HTMLElement) ||
      !document.startViewTransition ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return trocar();
    const r = botao.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const raiz = document.documentElement;
    raiz.style.setProperty('--tema-x', `${x}px`);
    raiz.style.setProperty('--tema-y', `${y}px`);
    raiz.style.setProperty('--tema-raio', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
    raiz.dataset.temaTrocando = '';
    document.startViewTransition(trocar).finished.finally(() => delete raiz.dataset.temaTrocando);
  }

  return {escuro, alternar};
}
