# nail-designer-plataform

## Stack de UI

- Componentes de interface: somente shadcn-vue, adicionados pela CLI dentro de `frontend/` (`npx shadcn-vue@latest add <nome>`). Antes de usar um componente, ler a doc dele no shadcn-vue; não inventar props. Depois de todo `add`, conferir que a CLI não recolocou o `@import` do Google Fonts no `main.css`.
- Tailwind estiliza tudo, mas só com utilitários ligados a tokens. Cor, fonte, tamanho de texto, raio e sombra vêm dos tokens, via `@theme` em `frontend/app/assets/css/main.css`. O espaçamento pode usar a escala padrão do Tailwind, que tem o mesmo passo de 0,25rem da escala dos tokens.
- Sem valor solto nem valor arbitrário (`[...]`) no código do site. O código gerado em `app/components/ui` é a exceção, porque é do shadcn; o que mudarmos nele usa tokens.
- Variações visuais de um componente ficam nas variantes `cva` do arquivo dele em `app/components/ui/`, não espalhadas pelas páginas.
- Sem outras bibliotecas de componentes.

## Tokens e tema

- Fonte única de verdade: `design-system/tokens.json`. O comando `npm run tokens` (dentro de `frontend/`) gera `design-system/tokens.css`, que alimenta as variáveis do shadcn e o `@theme` em `frontend/app/assets/css/main.css`.
- Não usar valores soltos (hex, px) quando existir token equivalente.

## Processo

- Fluxo de trabalho conduzido pelo plugin `superpowers` (brainstorm, plano, TDD, review).
- `ponytail` mantém o código mínimo: justificar o que for adicionado.
- Segurança e LGPD (Lei 13.709/2018): revisar o diff antes de finalizar; não armazenar dados pessoais no navegador sem necessidade.

## Skills

- Tela ou componente novo: `/impeccable` (critica e polimento depois de pronto).
- Tokens e tema: `design-system`, sempre partindo de `design-system/tokens.json`.
- Animações: `frontend-ui-animator`, só quando eu pedir.
- Código que toca dados pessoais (cadastro, agenda, clientes): `lgpd`.
- Antes de fechar uma feature: `frontend-security` e `review-security` no diff.
