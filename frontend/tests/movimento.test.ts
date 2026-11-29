import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

// Regras de movimento do DESIGN.md e das skills de animação, checadas no código-fonte.
// Cada regra vira uma mensagem; o teste do site passa só se nenhum arquivo tiver problema.
const LACOS = /animate-(spin|pulse|ping|bounce)/;

export function problemasDeMovimento(arquivo: string, texto: string): string[] {
  const achados: string[] = [];
  if (/transition-all|transition:\s*all\b|transition-property:\s*all\b/.test(texto))
    achados.push('transition: all (liste as propriedades)');
  if (/(?<![\w-])ease-in(?![\w-])/.test(texto)) achados.push('ease-in em interface (use ease-out)');
  if (/(?<![\w-])scale-0(?![\w-])|scale\(0\)/.test(texto))
    achados.push('scale(0): comece em 0.95 com opacidade');
  if (LACOS.test(texto) && !texto.includes('motion-reduce:animate-none'))
    achados.push('animação em loop sem motion-reduce:animate-none');
  return achados.map((a) => `${arquivo}: ${a}`);
}

function arquivos(dir: string): string[] {
  return readdirSync(dir, {withFileTypes: true}).flatMap((e) =>
    e.isDirectory() ? arquivos(join(dir, e.name)) : /\.(vue|ts|css)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

describe('movimento no código do site', () => {
  it('reconhece cada violação (o verificador pega o que promete)', () => {
    expect(problemasDeMovimento('a.vue', 'class="transition-all"')).toHaveLength(1);
    expect(problemasDeMovimento('a.css', 'transition: all 200ms')).toHaveLength(1);
    expect(problemasDeMovimento('a.vue', 'class="ease-in duration-200"')).toHaveLength(1);
    expect(problemasDeMovimento('a.vue', 'class="scale-0"')).toHaveLength(1);
    expect(problemasDeMovimento('a.css', 'transform: scale(0)')).toHaveLength(1);
    expect(problemasDeMovimento('a.vue', 'class="animate-spin"')).toHaveLength(1);
  });

  it('aceita o que é permitido', () => {
    expect(problemasDeMovimento('a.vue', 'class="ease-in-out ease-(--ease-entrance) scale-97"')).toEqual([]);
    expect(problemasDeMovimento('a.vue', 'class="animate-pulse motion-reduce:animate-none"')).toEqual([]);
  });

  it('nenhum arquivo de app/ quebra as regras', () => {
    const raiz = fileURLToPath(new URL('../app', import.meta.url));
    const problemas = arquivos(raiz).flatMap((f) =>
      problemasDeMovimento(f.slice(raiz.length + 1), readFileSync(f, 'utf8')),
    );
    expect(problemas).toEqual([]);
  });

  it('o main.css trata prefers-reduced-motion', () => {
    const css = readFileSync(fileURLToPath(new URL('../app/assets/css/main.css', import.meta.url)), 'utf8');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});
