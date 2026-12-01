// Escreve frontend/.env com a URL e a chave anon do stack local. Uso: npm run db:env (stack no ar).
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';

// Chaves de `supabase status -o env` (CLI 3.4): API_URL e ANON_KEY
const saida = execFileSync('npx', ['supabase', '--workdir', '..', 'status', '-o', 'env'], {
  encoding: 'utf8',
  shell: true,
});
const env = Object.fromEntries([...saida.matchAll(/^(\w+)="(.*)"$/gm)].map((m) => [m[1], m[2]]));
const {API_URL, ANON_KEY} = env;
if (!API_URL || !ANON_KEY) throw new Error('API_URL/ANON_KEY ausentes: o stack local está no ar (npm run db:start)?');

writeFileSync(
  new URL('../.env', import.meta.url),
  `NUXT_PUBLIC_SUPABASE_URL=${API_URL}\nNUXT_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY}\n`,
);
console.log('frontend/.env escrito com a URL e a chave anon do stack local');
