import favicon from '#marca/favicon.svg';

// Ícones da aba e da tela inicial em todas as páginas: site, painel e erro (cada um com seu layout).
// O SVG troca de cor com o tema do sistema; o .ico atende navegador sem SVG; o PNG é o do iOS.
// Os dois arquivos de public/ saem de scripts/gerar-icones.mjs.
export default defineNuxtPlugin(() => {
  useHead({
    link: [
      {key: 'icon', rel: 'icon', href: '/favicon.ico', sizes: '32x32'},
      {key: 'icon-svg', rel: 'icon', type: 'image/svg+xml', href: favicon},
      {key: 'apple-touch-icon', rel: 'apple-touch-icon', href: '/apple-touch-icon.png'},
    ],
  });
});
