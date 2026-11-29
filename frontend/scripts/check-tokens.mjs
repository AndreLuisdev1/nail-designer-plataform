// Procura hex/px soltos no código do site, inclusive em components/ui (que também passa).
// app.vue e error.vue entram como arquivos soltos: o validador só aceita pasta, então eles vão por uma pasta temporária.
import {execFileSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const validador = '../.claude/skills/design-system/scripts/validate-tokens.cjs';
const validar = (dir) => execFileSync(process.execPath, [validador, '--dir', dir], {stdio: 'inherit'});

for (const dir of [
  'app/pages',
  'app/layouts',
  'app/components',
  'app/features',
  'app/data',
  'app/composables',
]) {
  if (existsSync(dir)) validar(dir);
}

const soltos = mkdtempSync(join(tmpdir(), 'tokens-'));
try {
  for (const arquivo of ['app/app.vue', 'app/error.vue'])
    copyFileSync(arquivo, join(soltos, arquivo.slice(4)));
  validar(soltos);
} finally {
  rmSync(soltos, {recursive: true, force: true});
}
