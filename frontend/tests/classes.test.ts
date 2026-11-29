import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

// Duas classes coladas (`min-w-0has-[>svg]`) viram uma classe que não existe, e o estilo some sem erro nenhum.
// Variante legítima vem depois de espaço, `-`, `:`, `*` ou aspas; colada fica logo depois de dígito ou `]`.
export const coladas = (texto: string) => texto.match(/[0-9\]](?:has|data|aria|group|peer)-[a-z[]/g) ?? [];

function arquivos(dir: string): string[] {
  return readdirSync(dir, {withFileTypes: true}).flatMap((e) =>
    e.isDirectory() ? arquivos(join(dir, e.name)) : /\.(vue|ts)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

describe('classes do Tailwind', () => {
  it('reconhece classes coladas', () => {
    expect(coladas('*:min-w-0has-[>svg]:grid-cols-[auto_1fr]')).toHaveLength(1);
    expect(coladas('w-3/4data-[side=left]:h-full')).toHaveLength(1);
  });

  it('aceita variantes bem separadas', () => {
    expect(
      coladas('*:min-w-0 has-[>svg]:grid-cols-[auto_1fr] group-has-[a]:p-2 w-3/4 data-[side=left]:h-full'),
    ).toEqual([]);
  });

  it('nenhuma classe colada em app/', () => {
    const raiz = fileURLToPath(new URL('../app', import.meta.url));
    const achados = arquivos(raiz).filter((f) => coladas(readFileSync(f, 'utf8')).length > 0);
    expect(achados.map((f) => f.slice(raiz.length + 1))).toEqual([]);
  });
});
