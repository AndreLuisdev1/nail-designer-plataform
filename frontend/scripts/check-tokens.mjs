// Procura hex/px soltos no código do site. components/ui fica de fora: é código gerado pelo shadcn-vue.
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';

const validador = '../.claude/skills/design-system/scripts/validate-tokens.cjs';
for (const dir of [
  'app/pages',
  'app/layouts',
  'app/components/layout',
  'app/features',
  'app/data',
  'app/composables',
]) {
  if (existsSync(dir)) execFileSync(process.execPath, [validador, '--dir', dir], {stdio: 'inherit'});
}
