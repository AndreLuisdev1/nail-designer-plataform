// Servidor estático mínimo para os e2e: serve o resultado de `nuxt generate` com os mesmos
// cabeçalhos que o Cloudflare Pages aplica (<pasta>/_headers). Uso: node servidor.mjs <pasta> <porta>
import {createServer} from 'node:http';
import {readFileSync, statSync} from 'node:fs';
import {extname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

/** Cabeçalhos do bloco `/*` de um arquivo _headers do Cloudflare Pages. */
export function lerCabecalhos(arquivo) {
  const saida = {};
  let noBloco = false;
  for (const linha of readFileSync(arquivo, 'utf8').split(/\r?\n/)) {
    if (!linha.trim() || linha.trim().startsWith('#')) continue;
    if (!/^\s/.test(linha)) {
      noBloco = linha.trim() === '/*';
      continue;
    }
    const i = linha.indexOf(':');
    if (noBloco && i > 0) saida[linha.slice(0, i).trim()] = linha.slice(i + 1).trim();
  }
  return saida;
}

function arquivo(raiz, caminho) {
  for (const c of [caminho, join(caminho, 'index.html'), `${caminho}.html`]) {
    const alvo = resolve(raiz, `.${sep}${c}`);
    if (alvo !== raiz && !alvo.startsWith(raiz + sep)) return null; // fora da pasta
    try {
      if (statSync(alvo).isFile()) return alvo;
    } catch {
      // não existe: tenta a próxima forma
    }
  }
  return null;
}

/** Sobe o servidor; porta 0 escolhe uma livre. */
export function iniciar(pasta, porta, cabecalhos) {
  const raiz = resolve(pasta);
  const servidor = createServer((req, res) => {
    let caminho;
    try {
      caminho = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    } catch {
      caminho = '/404';
    }
    const achado = arquivo(raiz, caminho.replaceAll('\\', '/'));
    const alvo = achado ?? join(raiz, '404.html');
    res.writeHead(achado ? 200 : 404, {
      ...cabecalhos,
      'Content-Type': tipos[extname(alvo)] ?? 'application/octet-stream',
    });
    try {
      res.end(readFileSync(alvo));
    } catch {
      res.end('404');
    }
  });
  return new Promise((ok) =>
    servidor.listen(porta, '127.0.0.1', () =>
      ok({porta: servidor.address().port, fechar: () => servidor.close()}),
    ),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [pasta = '.output/public', porta = '3100'] = process.argv.slice(2);
  // o _headers já com o marcador trocado (aplicar-csp.mjs), igual ao que vai para produção
  const cabecalhos = lerCabecalhos(join(resolve(pasta), '_headers'));
  iniciar(pasta, Number(porta), cabecalhos).then(({porta: p}) => console.log(`http://127.0.0.1:${p}`));
}
