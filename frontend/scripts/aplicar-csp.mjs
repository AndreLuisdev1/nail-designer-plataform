// Põe a origem do Supabase no connect-src e no img-src (fotos do portfólio) do _headers gerado. Uso: node scripts/aplicar-csp.mjs
// (depois do nuxt generate). Sem NUXT_PUBLIC_SUPABASE_URL o connect-src fica só 'self'.
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const MARCADOR = ' __SUPABASE_ORIGEM__';

export function aplicarCsp(texto, urlSupabase) {
  let origem = '';
  if (urlSupabase) {
    const url = new URL(urlSupabase);
    const local = url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname);
    if (url.protocol !== 'https:' && !local) {
      throw new Error(`NUXT_PUBLIC_SUPABASE_URL deve ser https (ou http local): ${urlSupabase}`);
    }
    // ; , * $ são legais em hostname mas viram diretiva, coringa ou substituição no CSP
    if (!/^[a-z0-9.-]+$/i.test(url.hostname)) {
      throw new Error(`NUXT_PUBLIC_SUPABASE_URL com host inválido: ${urlSupabase}`);
    }
    origem = ` ${url.origin}`;
  }
  return texto.replaceAll(MARCADOR, () => origem); // função: string de troca interpretaria $&
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arquivo = new URL('../.output/public/_headers', import.meta.url);
  writeFileSync(arquivo, aplicarCsp(readFileSync(arquivo, 'utf8'), process.env.NUXT_PUBLIC_SUPABASE_URL ?? ''));
}
