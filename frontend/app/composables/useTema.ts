// Tema claro ou escuro. Sem escolha guardada, segue o sistema; o botão do topo grava a escolha em
// localStorage ('tema'), que guarda só essa preferência, nenhum dado pessoal. O script do <head>
// (nuxt.config) aplica a classe .dark antes da primeira pintura, para a página não piscar clara.
export const CHAVE_TEMA = 'tema';

let trocas = 0;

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

  // O tema novo se espalha como mancha de tinta a partir do botão tocado (View Transitions; CSS em main.css).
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
    const icone = botao.querySelector<HTMLElement>('[data-icone-tema]') ?? botao;
    const r = icone.getBoundingClientRect();
    // Calculado antes da troca: com ela em curso, a thread principal só anima.
    const quadros = quadrosDeTinta(r.left + r.width / 2, r.top + r.height / 2, innerWidth, innerHeight);
    const raiz = document.documentElement;
    const vez = String(++trocas);
    raiz.dataset.temaTrocando = vez;
    icone.style.setProperty('view-transition-name', 'icone-tema');
    const transicao = document.startViewTransition(() => {
      trocar();
      return nextTick();
    });
    transicao.ready
      .then(() =>
        raiz.animate(
          {clipPath: quadros},
          {
            duration: duracao(raiz, '--duration-reveal'),
            fill: 'both',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      .catch(() => {}); // aba em segundo plano ou outro toque no meio: o tema já trocou, só não há animação
    transicao.finished.finally(() => {
      if (raiz.dataset.temaTrocando !== vez) return; // outra troca já começou e limpa no fim dela
      delete raiz.dataset.temaTrocando;
      icone.style.removeProperty('view-transition-name');
    });
  }

  return {escuro, alternar};
}
