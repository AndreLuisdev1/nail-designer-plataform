import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

// O repositório é público: artefato e cache do Actions podem ser baixados por qualquer conta do GitHub.
// Release em rascunho só aparece para quem tem permissão de escrita.
const workflow = readFileSync(new URL('../../.github/workflows/backup.yml', import.meta.url), 'utf8');

describe('workflow de backup', () => {
  it('guarda a cópia só em release em rascunho', () => {
    expect(workflow).not.toMatch(/actions\/(upload-artifact|cache)/);
    const criacoes = workflow.match(/gh release create.*/g) ?? [];
    expect(criacoes).toHaveLength(1);
    expect(criacoes[0]).toContain('--draft');
  });

  // Rascunho não expira sozinho, ao contrário do artefato: sem a limpeza, a cópia fica para sempre.
  it('apaga as cópias com 30 dias, mesmo quando o dump falha', () => {
    expect(workflow).toMatch(/name: Apagar cópias antigas\n\s+if: \$\{\{ !cancelled\(\) \}\}/);
    expect(workflow).toContain("date -u -d '30 days ago'");
  });
});
