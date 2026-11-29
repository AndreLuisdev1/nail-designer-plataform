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

As skills marcadas com `/` só rodam quando eu chamo (`/nome`); as outras o agente usa sozinho quando a tarefa pede.

### Interface e movimento (skills do Emil Kowalski, em `.claude/skills/`, licença MIT)

Fluxo de uma tela ou componente novo:

1. **Visual em aberto:** `/prototype` monta de 3 a 5 versões realmente diferentes atrás de um seletor no navegador; eu escolho e a vencedora vai para o código. Toda decisão de visual passa por aqui (exemplo no navegador para eu escolher), nunca por descrição em texto.
2. **Construir:**
   - `emil-design-eng`: polimento e detalhes de interação (hover, pressionar, origem de popover, transições). É a referência geral quando nenhuma outra se encaixa.
   - `apple-design`: gestos, molas, profundidade, tipografia e redução de movimento.
   - `animate`: uma animação do zero (se deve animar, propriedade, curva, duração, interrupção, saída). Usa os tokens de movimento do DESIGN.md; não cria curva nova.
3. **Tentar quebrar antes de fechar:**
   - `break-ui`: dados de pior caso (nome longo, e-mail sem quebra, lista vazia, números grandes).
   - `mobile-native`: o site no celular (hover preso, bug do 100vh, zoom em campo, área segura, toque lento).
   - `/review-animations`: revisão rígida do movimento no diff.
   - `animation-performance`: quando uma animação trava ou perde quadros.
4. **Fim da sessão:** `/learn-taste` transforma as correções de design que fiz em regras, com o porquê, no DESIGN.md.

Na dúvida sobre qual usar: `/ask-emil`. Ele pode indicar skills do mesmo autor que não estão instaladas (`choreograph`, `gestures`, `pick-ui-library`, `improve-animations`…); instalar só quando fizer falta.

Animações estão liberadas: usar `animate` e revisar com `/review-animations`.

### Revisão

- Tela pronta: `/impeccable critique` (heurísticas e crítica de design) e `/impeccable audit` (acessibilidade, desempenho, responsivo). Para animar, polir ou gerar variações, usar as skills acima no lugar dos comandos equivalentes do impeccable (`animate`, `polish`, `delight`, `live`, `generate`).
- Antes de fechar uma feature: `frontend-security` e `review-security` no diff.

### Domínio

- Tokens e tema: `design-system`, sempre partindo de `design-system/tokens.json`.
- Código que toca dados pessoais (cadastro, agenda, clientes): `lgpd`.
- `ui-styling` fica só como referência de Tailwind (é escrita para shadcn/ui em React); para componentes, valem as regras de shadcn-vue acima.
