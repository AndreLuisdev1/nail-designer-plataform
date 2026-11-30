// Recria o banco local e roda os testes pgTAP em dois fusos (UTC e o mais distante, Pacific/Kiritimati).
// Uso: db-test.mjs [--reset] [--seed] [arquivo.sql ...]
//   --reset só recria o banco; --seed carrega supabase/seed.sql (só vale com --reset).
// Sem --seed o banco fica vazio: os testes criam o próprio catálogo e expediente, e o seed colidiria com eles.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'

// Credenciais padrão do banco local do Supabase CLI; não são segredo.
const DB_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
const HELPERS = resolve(import.meta.dirname, '../../supabase/helpers-teste.sql')
const FUSOS = ['UTC', 'Pacific/Kiritimati']

const args = process.argv.slice(2)
const soReset = args.includes('--reset')
const comSeed = args.includes('--seed')
const arquivos = args.filter((a) => !a.startsWith('--')).map((a) => resolve(a))

const supabase = (...a) =>
  spawnSync('npx', ['supabase', '--workdir', '..', ...a], { stdio: 'inherit', shell: true }).status ?? 1

async function sql(texto) {
  const c = new pg.Client({ connectionString: DB_URL })
  await c.connect()
  try {
    await c.query(texto)
  } finally {
    await c.end()
  }
}

async function reset() {
  if (supabase('db', 'reset', ...(comSeed ? [] : ['--no-seed'])) !== 0) return 1
  // os helpers só existem no banco local; nunca entram numa migração
  await sql(readFileSync(HELPERS, 'utf8'))
  return 0
}

let codigo = await reset()
if (!soReset && codigo === 0) {
  try {
    for (const fuso of FUSOS) {
      console.log(`\n== pgTAP com timezone ${fuso} ==`)
      await sql(`alter database postgres set timezone to '${fuso}'`)
      // roda os dois fusos mesmo se o primeiro falhar, para ver as duas falhas
      codigo = supabase('test', 'db', ...arquivos) || codigo
    }
  } finally {
    await sql(`alter database postgres set timezone to 'UTC'`)
  }
}
process.exit(codigo)
