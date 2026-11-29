// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2026-11-28',
  devtools: {enabled: false},
  modules: ['@nuxt/eslint', 'shadcn-nuxt'],
  typescript: {strict: true},
  css: ['~/assets/css/main.css'],
  vite: {plugins: [tailwindcss()]},
  shadcn: {prefix: '', componentDir: '@/components/ui'},
  app: {
    head: {htmlAttrs: {lang: 'pt-BR'}},
  },
});
