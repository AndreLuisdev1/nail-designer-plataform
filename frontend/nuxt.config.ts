// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-28',
  devtools: {enabled: false},
  modules: ['@nuxt/eslint'],
  typescript: {strict: true},
  app: {
    head: {htmlAttrs: {lang: 'pt-BR'}},
  },
});
