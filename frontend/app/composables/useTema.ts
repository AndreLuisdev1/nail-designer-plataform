// Tema claro ou escuro. Sem escolha guardada, segue o sistema; o botão do topo grava a escolha em
// localStorage ('tema'), que guarda só essa preferência, nenhum dado pessoal. O script do <head>
// (nuxt.config) aplica a classe .dark antes da primeira pintura, para a página não piscar clara.
export const CHAVE_TEMA = 'tema';

let trocas = 0;
let tinta: ReturnType<typeof desenharTinta> | undefined;

const podeAnimar = () =>
  !!document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;

function desenharTinta(botao: HTMLElement) {
  const icone = botao.querySelector<HTMLElement>('[data-icone-tema]') ?? botao;
  const r = icone.getBoundingClientRect();
  return {icone, quadros: quadrosDeTinta(r.left + r.width / 2, r.top + r.height / 2, innerWidth, innerHeight)};
}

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
    if (!evento?.detail || !(botao instanceof HTMLElement) || !podeAnimar()) return trocar();
    const {icone, quadros} = tinta ?? desenharTinta(botao);
    tinta = undefined;
    const raiz = document.documentElement;
    icone.style.setProperty('view-transition-name', 'icone-tema');
    const transicao = document.startViewTransition(() => {
      // Junto com a classe .dark, para o navegador recalcular o estilo uma vez só.
      raiz.dataset.temaTrocando = '';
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
    const vez = ++trocas;
    transicao.finished.finally(() => {
      if (vez !== trocas) return; // outra troca já começou e limpa no fim dela
      icone.style.removeProperty('view-transition-name');
      // Religar as transições recalcula o estilo da página: espera uma folga, com tudo já parado.
      (window.requestIdleCallback ?? setTimeout)(() => {
        if (vez === trocas) delete raiz.dataset.temaTrocando;
      });
    });
  }

  // Desenhar a mancha é a parte cara do JavaScript: feita ao encostar o dedo, quando o clique chega já está pronta.
  function preparar(evento: PointerEvent) {
    if (podeAnimar()) tinta = desenharTinta(evento.currentTarget as HTMLElement);
  }

  return {escuro, alternar, preparar};
}
