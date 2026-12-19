# design-system/brand/: logo Rachel Ferreira Nail Designer

A logo desta pasta é a **oficial** da marca. Os SVGs vêm da imagem do Instagram (150 px): o monograma RF foi vetorizado e o nome refeito na fonte Cinzel.

| Arquivo | O que é |
|---|---|
| `logo-principal.svg` | Empilhada, taupe escuro, para fundo claro |
| `logo-principal-ouro.svg` | Empilhada, dourado, para fundo taupe ou escuro |
| `logo-horizontal.svg` / `logo-horizontal-ouro.svg` | Monograma à esquerda, nome à direita. O site não usa desde 19/12/2026 (ver DESIGN.md, seção 3, Logo). Só o `demo.html` a usa |
| `logo-simbolo.svg` | Só o monograma: cabeçalho do site e do painel |
| `logo-simbolo-ouro.svg` | O mesmo monograma em dourado (`#E0C080`), para fundo escuro: rodapé do site e modo escuro |
| `favicon.svg` | Monograma do ícone da aba: taupe na aba clara, dourado na escura. `frontend/scripts/gerar-icones.mjs` gera `favicon.ico` e `apple-touch-icon.png` em `frontend/public/` a partir dele |
| `logo-mono.svg` | Empilhada em uma cor só |
| `demo.html` | Guia visual da marca. Abre sem internet (não tem link externo); lê `../tokens.css`, os SVGs desta pasta e as fontes em `../../frontend/public/fonts/` |
| `LICENSE-lucide.txt` | Licença dos ícones Lucide usados no demo |

## Como trocar por um arquivo melhor

1. Substitua os SVGs **mantendo os mesmos nomes de arquivo**. O site e o demo apontam para esses nomes.
2. Mantenha em cada SVG: `role="img"`, `<title>` e `<desc>`, nenhum `<script>`, nenhuma referência externa (fonte, imagem ou link), e o texto convertido em contorno.
3. Se as cores mudarem, ajuste `design-system/tokens.json` e rode `npm run tokens` e `npm run check:contrast` (dentro de `frontend/`).
