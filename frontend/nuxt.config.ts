// https://nuxt.com/docs/api/configuration/nuxt-config
import {fileURLToPath} from 'node:url';
import tailwindcss from '@tailwindcss/vite';

const marca = fileURLToPath(new URL('../design-system/brand', import.meta.url));

export default defineNuxtConfig({
  compatibilityDate: '2026-11-28',
  devtools: {enabled: false},
  modules: ['@nuxt/eslint', 'shadcn-nuxt'],
  typescript: {strict: true},
  // 404.html renderizada no servidor (com conteúdo no HTML), e não a casca vazia de SPA.
  experimental: {prerenderErrorPages: true},
  // Vazios por padrão: o build não depende deles; vêm de NUXT_PUBLIC_SUPABASE_* (chave anon é pública) e de
  // NUXT_PUBLIC_TURNSTILE_SITE_KEY (chave pública do captcha; vazia, o captcha não aparece).
  runtimeConfig: {public: {supabaseUrl: '', supabaseAnonKey: '', turnstileSiteKey: ''}},
  css: ['~/assets/css/main.css'],
  // Logos vêm direto de design-system/brand (fonte única), sem cópia em public/.
  alias: {'#marca': marca},
  // Sem link no site, o `generate` não acharia o painel sozinho.
  nitro: {prerender: {routes: ['/painel', '/painel/marcar', '/painel/servicos', '/painel/horarios', '/painel/clientes', '/painel/avaliacoes', '/painel/site']}},
  vite: {plugins: [tailwindcss()]},
  // Componentes nossos sem prefixo de pasta (<Faixa>, não <LayoutFaixa>); os do shadcn-vue vêm do módulo.
  components: [{path: '~/components', pathPrefix: false, ignore: ['ui/**']}],
  shadcn: {prefix: '', componentDir: '@/components/ui'},
  app: {
    head: {
      htmlAttrs: {lang: 'pt-BR'},
      // Tema antes da primeira pintura (ver composables/useTema.ts): escolha guardada ou, sem ela, o sistema.
      script: [
        {
          innerHTML:
            "try{var t=localStorage.getItem('tema');if(t?t==='escuro':matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}",
        },
      ],
      link: [
        {
          rel: 'preload',
          href: '/fonts/jost-latin-wght-normal.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: '',
        },
        {
          rel: 'preload',
          href: '/fonts/cinzel-latin-500-normal.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: '',
        },
        {
          rel: 'preload',
          href: '/fonts/fraunces-latin-400-italic-soft.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: '',
        },
      ],
    },
  },
});
