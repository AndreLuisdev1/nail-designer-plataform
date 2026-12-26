# Design system: Agenda da Rachel

Atualizado em 19/12/2026. Fonte única dos valores: [design-system/tokens.json](design-system/tokens.json). [design-system/tokens.css](design-system/tokens.css) é gerado a partir dele; não edite o CSS à mão.

```bash
# dentro de frontend/
npm run tokens            # gera design-system/tokens.css a partir do tokens.json
npm run check:contrast    # falha se algum par ficar abaixo do WCAG 2.2 AA
npm run check:tokens      # falha se houver cor (hex) ou px soltos no código do site
```

Contexto do produto em [PRODUCT.md](PRODUCT.md) e [docs/product/](docs/product/).

---

## 1. Direção

**O padrão do setor, feito com capricho, nas cores da marca.** Taupe e dourado da logo, serifa para títulos, sans geométrica para o resto, muito respiro, cantos suaves. A escolha foi consciente, numa rodada de direções em que a convenção ganhou de alternativas mais ousadas. A régua de acabamento é a de estúdios de beleza premium brasileiros. A paleta (taupe e dourado) foi escolhida pelo dono numa comparação lado a lado.

Cena física: a cliente abre o link no celular, de dia, muitas vezes no transporte ou no trabalho, com uma mão só. Por isso o fundo é claro, o texto tem alto contraste, os alvos de toque são grandes e a ação principal fica ao alcance do polegar.

Estratégia de cor: **contida**. Neutros taupe como base e o dourado da logo como acento, que faz trabalho real: ação principal, horário marcado, item ativo e ênfase dos títulos. O taupe claro (`--color-background-brand`) aparece em faixas inteiras de seção, e o rodapé é marrom escuro com a logo dourada.

O dourado da logo é claro (1,6:1 contra o branco), então ele tem três tons com papéis diferentes: **gold-300** como fundo de botão, sempre com texto escuro e borda **gold-500**; **gold-500** para indicadores de estado (rádio, caixa marcada, traço do menu) e para a ênfase de títulos de 24 px ou mais; **gold-700** para texto pequeno (links e preços).

A interface não compete com o trabalho da Rachel: quando houver fotos reais, elas são a cor mais forte da página.

---

## 2. Tom de voz

### Três atributos

| Atributo | O que significa | Como aparece |
|---|---|---|
| **Acolhedora** | Fala como a Rachel fala com a cliente: "você", frase curta, sem formalidade de empresa. | "Que bom te ver por aqui." / "Seu horário está marcado." |
| **Clara** | Preço, duração, horário e regra aparecem antes de a cliente precisar perguntar. | "Alongamento em gel · 2 h 30 · R$ 180" |
| **Cuidadosa** | Cuida da mão e dos dados da cliente. Explica o porquê quando pede algo. | "Usamos seu celular só para confirmar o horário." |

### O que a marca diz e o que não diz

| Diz | Não diz |
|---|---|
| Verbos de ação: "Agende", "Escolha", "Confirme" | Superlativos: "a melhor", "perfeitas", "incrível" |
| Preço e duração sempre juntos, em algarismos | "A partir de um precinho especial", preço escondido |
| A regra e a saída: "Até 48 h antes. Depois, fale com a Rachel." | Proibição seca: "Não é permitido cancelar." |
| O primeiro nome da cliente | "Querida", "amiga", "linda" |
| O que aconteceu e o que fazer agora | "Ops!", "Algo deu errado :(" |
| Termos do serviço com explicação curta: "blindagem (camada que protege a unha natural)" | Jargão solto, inglês desnecessário ("nail care experience") |
| Fatos verificáveis | Urgência falsa ("Últimas vagas!"), garantias ("dura 30 dias garantido") |

### Exemplos de frase certa e errada

| Situação | Certa | Errada |
|---|---|---|
| Chamada principal | Escolha o serviço e veja os horários livres. | Clique aqui e agende seu momento mágico de autocuidado! |
| Serviço | Manutenção do alongamento · 1 h 30 · R$ 120 | Manutenção top com preço imperdível |
| Horário tomado | Esse horário acabou de ser reservado. Escolha outro abaixo. | Ops! Erro ao agendar. |
| Erro de campo | Digite o celular com DDD, por exemplo 11 91234-5678. | Campo inválido. |
| Cancelamento fora do prazo | O prazo para cancelar pelo site terminou (48 h antes). Fale com a Rachel pelo WhatsApp. | Cancelamento bloqueado. |
| Confirmação | Pronto, Ana. Quinta, 28/11, às 14:00. Guarde este horário: não enviamos e-mail de confirmação. | Agendamento realizado com sucesso!!! |
| Consentimento | Quero receber promoções por e-mail (opcional, você pode sair quando quiser). | Aceito receber novidades incríveis. |

Regras de escrita: português do Brasil; data `qui, 28/11`; hora `14:00` (24 h); duração `1 h 30`; moeda `R$ 180` ou `R$ 180,00` em valores com centavos; sem caixa alta em frases inteiras; sem ponto de exclamação em mensagens de sistema.

---

## 3. Identidade

### Nome

- **Rachel Ferreira Nail Designer**, igual à logo. "Agenda da Rachel" é o nome do projeto e da área de agendamento.
- No código, o nome fica num lugar só: `frontend/app/data/marca.ts` (`nome`, `nomeCompleto` e `profissional`, o primeiro nome usado nas frases).

### Logo

Monograma **RF** caligráfico sobre **RACHEL FERREIRA** em maiúsculas clássicas e **NAIL DESIGNER** espaçado. É a logo **oficial** da marca (confirmado pela Rachel em 07/12/2026). Os SVGs do projeto vêm da imagem do Instagram (150 px): o monograma foi vetorizado e o nome refeito na fonte Cinzel (SIL OFL), tudo convertido em contorno, sem script e sem referência externa. Se um dia chegar um arquivo em alta resolução (SVG ou PDF), é só trocar, mantendo os nomes de arquivo.

| Arquivo | Uso |
|---|---|
| `logo-principal.svg` | Empilhada, taupe escuro, para fundo claro |
| `logo-principal-ouro.svg` | Empilhada, dourado, para fundo taupe ou escuro |
| `logo-horizontal.svg` / `-ouro.svg` | Guardadas como referência. O site não as usa desde 19/12/2026: o nome vetorizado, pequeno, borrava "Nail Designer". O topo e o rodapé usam `logo-simbolo` com o nome em texto de verdade, na Cinzel (`tracking-logo-nome` e `tracking-logo-linha`, de `tokens.json`) |
| `logo-simbolo.svg` | Só o monograma: cabeçalho no celular, favicon, espaço de foto |
| `favicon.svg` | O monograma do favicon: taupe na aba clara, dourado na escura. `favicon.ico` e `apple-touch-icon.png` (em `frontend/public/`) saem dele por `node scripts/gerar-icones.mjs` |
| `logo-simbolo-ouro.svg` | O mesmo monograma em dourado (`#E0C080`, a cor das outras versões `-ouro`), para o modo escuro |
| `logo-mono.svg` | Uma cor só |

Na logo original, o dourado sobre o taupe tem contraste de 2,1:1. Logotipos são isentos de contraste pela WCAG, mas texto do site não: por isso as cores da logo entram no site com os ajustes da seção de cores. Guia visual: [design-system/brand/demo.html](design-system/brand/demo.html).

### Cores em três níveis

**Primitivas**, valores brutos, nunca usados direto em componente:

| Família | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|
| `taupe` (fundo da logo em 500) | `#F5F2F0` | `#EEE9E5` | `#E6E0DB` | `#CBBEB4` | `#A79381` | `#98806B` | `#857260` | `#6B5B4D` | `#3B322B` | `#241B18` |
| `gold` (letras da logo em 300; sem 50 e 900) | | `#F7EEDB` | `#EED9AE` | `#E0C080` | `#D2A347` | `#AC812A` | `#876521` | `#6B501A` | `#4F3B13` | |

Status: `green` 50/600/700, `amber` 50/600/700, `red` 50/600/700, `blue` 50/600/700. Também `white`.

**Semânticas**, os nomes que os componentes usam (`--color-text-primary`…). O `main.css` liga cada um às variáveis do shadcn-vue:

| Token | Primitiva | Uso |
|---|---|---|
| `--color-background-body` | taupe-50 | Fundo da página |
| `--color-background-surface` / `-card` / `-popover` | white | Cartões, campos, menus |
| `--color-background-muted` | taupe-100 | Faixas neutras, células desativadas |
| `--color-background-brand` | taupe-200 | Faixas de seção de marca |
| `--color-background-inverted` | taupe-800 | Rodapé |
| `--color-text-primary` | taupe-900 | Texto principal |
| `--color-text-secondary` | taupe-700 | Texto de apoio, metadados |
| `--color-text-accent` | gold-700 | Texto de destaque pequeno: links e preços |
| `--color-text-display-accent` | gold-500 | Só ênfase em títulos de 24 px ou mais (3:1, permitido pela WCAG em texto grande) |
| `--color-text-disabled` | taupe-400 | Somente texto desativado (isento de contraste pela WCAG) |
| `--color-accent` / `--color-on-accent` | gold-500 / taupe-900 | Indicadores de estado (rádio, caixa, calendário); o botão principal usa `--button-primary-*` |
| `--color-border` | taupe-200 | Divisórias e borda de cartão (decorativa) |
| `--color-border-emphasized` | taupe-600 | Borda de campo e de controle (3:1) |
| `--color-{success,warning,error,info}` | *-600 | Preenchimento de status |
| `--color-{status}-muted` + `--color-on-{status}-muted` | *-50 + *-700 | Alertas suaves |
| `--color-overlay` | taupe-900 a 50% | Fundo de diálogo |

**De componente**: `--button-*`, `--input-*`, `--link-*`, `--card-*`, `--nav-*`, `--alert-*`, `--sample-label-*`. Ver a seção 4.

A cor nunca carrega informação sozinha. Status leva ícone e texto; link leva sublinhado; erro leva mensagem escrita.

### Contraste WCAG 2.2 AA

Todos os pares abaixo saem de `node design-system/scripts/check-contrast.mjs --md`, calculados a partir do tokens.json. Mínimos: 4,5:1 para texto (1.4.3) e 3:1 para bordas de controle, indicadores e foco (1.4.11). Aplicamos 4,5:1 a todo texto, inclusive aos títulos grandes, em que a WCAG aceitaria 3:1.

<!-- CONTRASTE:INICIO -->
| Par | Cores | Razão | Mínimo | Resultado |
|---|---|---|---|---|
| Texto principal / fundo da página | `#241B18` / `#F5F2F0` | 15.13:1 | 4.5:1 | passa |
| Texto principal / superfície | `#241B18` / `#FFFFFF` | 16.87:1 | 4.5:1 | passa |
| Texto principal / fundo suave | `#241B18` / `#EEE9E5` | 13.99:1 | 4.5:1 | passa |
| Texto principal / fundo da marca | `#241B18` / `#E6E0DB` | 12.89:1 | 4.5:1 | passa |
| Texto secundário / fundo da página | `#6B5B4D` / `#F5F2F0` | 5.84:1 | 4.5:1 | passa |
| Texto secundário / superfície | `#6B5B4D` / `#FFFFFF` | 6.50:1 | 4.5:1 | passa |
| Texto secundário / fundo suave | `#6B5B4D` / `#EEE9E5` | 5.40:1 | 4.5:1 | passa |
| Texto de destaque / fundo da página | `#6B501A` / `#F5F2F0` | 6.76:1 | 4.5:1 | passa |
| Texto de destaque / superfície | `#6B501A` / `#FFFFFF` | 7.53:1 | 4.5:1 | passa |
| Texto de destaque / fundo da marca | `#6B501A` / `#E6E0DB` | 5.76:1 | 4.5:1 | passa |
| Texto invertido / fundo invertido | `#F5F2F0` / `#3B322B` | 11.23:1 | 4.5:1 | passa |
| Texto sobre escuro / fundo invertido | `#F5F2F0` / `#3B322B` | 11.23:1 | 4.5:1 | passa |
| Botão primário: texto / fundo | `#241B18` / `#E0C080` | 9.66:1 | 4.5:1 | passa |
| Botão primário: texto / hover | `#241B18` / `#D2A347` | 7.29:1 | 4.5:1 | passa |
| Botão primário: texto / pressionado | `#241B18` / `#AC812A` | 4.76:1 | 4.5:1 | passa |
| Botão secundário: texto / fundo | `#6B5B4D` / `#FFFFFF` | 6.50:1 | 4.5:1 | passa |
| Botão secundário: texto / hover | `#6B5B4D` / `#F5F2F0` | 5.84:1 | 4.5:1 | passa |
| Botão secundário: borda / página | `#6B5B4D` / `#F5F2F0` | 5.84:1 | 3:1 | passa |
| Botão primário: borda / página | `#AC812A` / `#F5F2F0` | 3.18:1 | 3:1 | passa |
| Botão primário: borda / superfície | `#AC812A` / `#FFFFFF` | 3.54:1 | 3:1 | passa |
| Indicador marcado (rádio, caixa, dia) / superfície | `#AC812A` / `#FFFFFF` | 3.54:1 | 3:1 | passa |
| Indicador marcado (rádio, caixa, dia) / página | `#AC812A` / `#F5F2F0` | 3.18:1 | 3:1 | passa |
| Texto sobre indicador marcado | `#241B18` / `#AC812A` | 4.76:1 | 4.5:1 | passa |
| Horário marcado: borda / superfície | `#876521` / `#FFFFFF` | 5.37:1 | 3:1 | passa |
| Ênfase de título grande / página | `#AC812A` / `#F5F2F0` | 3.18:1 | 3:1 | passa |
| Campo: texto / fundo | `#241B18` / `#FFFFFF` | 16.87:1 | 4.5:1 | passa |
| Campo: placeholder / fundo | `#6B5B4D` / `#FFFFFF` | 6.50:1 | 4.5:1 | passa |
| Campo: rótulo / página | `#3B322B` / `#F5F2F0` | 11.23:1 | 4.5:1 | passa |
| Campo: dica / página | `#6B5B4D` / `#F5F2F0` | 5.84:1 | 4.5:1 | passa |
| Campo: erro / página | `#8A1F18` / `#F5F2F0` | 8.23:1 | 4.5:1 | passa |
| Campo: borda / fundo do campo | `#857260` / `#FFFFFF` | 4.59:1 | 3:1 | passa |
| Campo: borda / página | `#857260` / `#F5F2F0` | 4.12:1 | 3:1 | passa |
| Campo: borda de foco / fundo | `#3B322B` / `#FFFFFF` | 12.52:1 | 3:1 | passa |
| Campo: borda de erro / fundo | `#B0281F` / `#FFFFFF` | 6.63:1 | 3:1 | passa |
| Link / página | `#6B501A` / `#F5F2F0` | 6.76:1 | 4.5:1 | passa |
| Link / superfície | `#6B501A` / `#FFFFFF` | 7.53:1 | 4.5:1 | passa |
| Link hover / página | `#4F3B13` / `#F5F2F0` | 9.58:1 | 4.5:1 | passa |
| Navegação: texto / fundo | `#3B322B` / `#F5F2F0` | 11.23:1 | 4.5:1 | passa |
| Navegação: ativo / fundo | `#241B18` / `#F5F2F0` | 15.13:1 | 4.5:1 | passa |
| Navegação: indicador / fundo | `#AC812A` / `#F5F2F0` | 3.18:1 | 3:1 | passa |
| Alerta sucesso: texto / fundo | `#235236` / `#EDF5EF` | 8.11:1 | 4.5:1 | passa |
| Alerta aviso: texto / fundo | `#6B4600` / `#FCF4E3` | 7.67:1 | 4.5:1 | passa |
| Alerta erro: texto / fundo | `#8A1F18` / `#FBECEB` | 7.99:1 | 4.5:1 | passa |
| Alerta info: texto / fundo | `#21466F` / `#ECF2F9` | 8.59:1 | 4.5:1 | passa |
| Alerta sucesso: borda / fundo | `#2E6A44` / `#EDF5EF` | 5.80:1 | 3:1 | passa |
| Alerta aviso: borda / fundo | `#8A5B00` / `#FCF4E3` | 5.36:1 | 3:1 | passa |
| Alerta erro: borda / fundo | `#B0281F` / `#FBECEB` | 5.77:1 | 3:1 | passa |
| Alerta info: borda / fundo | `#2B5A8E` / `#ECF2F9` | 6.30:1 | 3:1 | passa |
| Status cheio: texto / sucesso | `#FFFFFF` / `#2E6A44` | 6.44:1 | 4.5:1 | passa |
| Status cheio: texto / aviso | `#FFFFFF` / `#8A5B00` | 5.87:1 | 4.5:1 | passa |
| Status cheio: texto / erro | `#FFFFFF` / `#B0281F` | 6.63:1 | 4.5:1 | passa |
| Status cheio: texto / info | `#FFFFFF` / `#2B5A8E` | 7.10:1 | 4.5:1 | passa |
| Rótulo "exemplo": texto / fundo | `#6B4600` / `#FCF4E3` | 7.67:1 | 4.5:1 | passa |
| Foco / página | `#3B322B` / `#F5F2F0` | 11.23:1 | 3:1 | passa |
| Foco / superfície | `#3B322B` / `#FFFFFF` | 12.52:1 | 3:1 | passa |
| Foco / fundo da marca | `#3B322B` / `#E6E0DB` | 9.57:1 | 3:1 | passa |
<!-- CONTRASTE:FIM -->

Proibido: gold-300 ou gold-400 como cor de texto ou como único contorno de um controle (1,6 e 2,1:1 contra o fundo claro); texto branco sobre qualquer dourado (o dourado da logo com branco dá 1,7:1). Texto sobre foto sempre com véu `--color-overlay` ou sobre um cartão sólido.

### Tipografia

| Papel | Família | Por quê |
|---|---|---|
| Títulos e display (`--font-family-heading`) | **Cinzel** (peso único 500, sem itálico) | Maiúsculas romanas clássicas, as mesmas do nome na logo. O dono do projeto pediu uma fonte mais artística e escolheu esta numa prévia com quatro opções (15/12/2026), no lugar da Young Serif. O peso 500 segura o traço nos títulos de 18 a 25 px (a Bodoni Moda já tinha sido descartada por sumir nesses tamanhos). |
| Palavra de destaque de um título (`--font-family-accent`) | **Fraunces** itálica, instância fixa com `SOFT` 100, `WONK` 1, `opsz` 144, `wght` 400 | Itálico arredondado, com cara de pincel, que contrasta com as maiúsculas da Cinzel. Só para a palavra de destaque, nunca para texto corrido. Escolhida na mesma prévia. |
| Texto, interface, números (`--font-family-body`) | **Jost** (variável, `wght` 100–900, itálico) | Geométrica no espírito da Futura, comum em marcas de beleza, mas com aberturas largas o bastante para ler preço e horário no celular. |

As três têm licença SIL Open Font License 1.1 e acentuação completa do português.

**Fontes auto-hospedadas.** Arquivos `.woff2` em `frontend/public/fonts/` (Cinzel, Fraunces e Jost, 64 KB no total), com subconjunto latin, que já cobre toda a acentuação do português, `font-display: block`, servidos do mesmo domínio e com cache longo e imutável (`public/_headers`). Nenhuma requisição a Google Fonts ou a qualquer CDN em tempo de execução. Os três arquivos são pré-carregados. Era `swap` e a Fraunces ficava de fora do pré-carregamento: ao atualizar a página, o título da página inicial aparecia por um instante em Georgia e depois trocava (19/12/2026). Com `block` e o pré-carregamento, o texto espera a fonte certa em vez de mostrar a de reserva. A Fraunces é uma instância fixa gerada da variável oficial com `fontTools.varLib.instancer`, para não carregar os eixos inteiros (uns 140 KB). Fallbacks com métricas próximas (Georgia, Segoe UI e system-ui) para reduzir o salto de layout.

**Escala** (terça maior, razão 1,25, base 16 px):

| Token | Tamanho | Família | Peso | Entrelinha | Uso |
|---|---|---|---|---|---|
| `--text-display-1-*` | clamp 39–49 px | Cinzel | 500 | 1,15 | Título da página inicial |
| `--text-heading-1-*` | 31 px | Cinzel | 500 | 1,15 | Título de página |
| `--text-heading-2-*` | 25 px | Cinzel | 500 | 1,3 | Seção |
| `--text-heading-3-*` | 20 px | Cinzel | 500 | 1,3 | Subseção, nome do serviço |
| `--text-heading-4-*` | 18 px | Cinzel | 500 | 1,3 | Título de cartão |
| `--text-large-*` | 18 px | Jost | 400 | 1,55 | Texto de abertura |
| `--text-body-*` | 16 px | Jost | 400 | 1,55 | Texto corrido, campos |
| `--text-label-*` | 14 px | Jost | 500 | 1,3 | Rótulos, botões pequenos |
| `--text-supporting-*` | 14 px | Jost | 400 | 1,55 | Dicas, metadados |

Regras: o texto nunca fica abaixo de 14 px, e os campos sempre usam 16 px (o iOS não dá zoom). Preço, duração e horário usam algarismos tabulares (`font-variant-numeric: tabular-nums`). Linha de leitura com no máximo `--layout-reading-width` (40rem, uns 70 caracteres). A Cinzel só tem o arquivo de peso 500: nenhum título pede outro peso ou itálico, senão o navegador fabrica um estilo torto. A palavra de ênfase de um título usa `font-accent` (Fraunces itálica, peso 400) na cor `--color-text-display-accent`.

### Espaçamento

Base de 4 px: `--spacing-0` a `--spacing-12`, mais `0-5` e `1-5`. Layout:

| Token | Valor | Uso |
|---|---|---|
| `--layout-gutter` | 16 px | **Margem lateral no celular.** Obrigatória em toda página |
| `--layout-gutter-md` | 24 px | Margem lateral a partir de 768 px |
| `--layout-section` / `-lg` | 64 / 96 px | Espaço entre seções (celular / desktop) |
| `--layout-max-width` | 72rem | Largura máxima do conteúdo |

Ritmo: mais espaço acima de um título do que abaixo dele. No código, o espaçamento usa a escala padrão do Tailwind (`gap-4`, `px-4`), que tem o mesmo passo de 0,25rem; nada de valor arbitrário em px.

### Raios

`--radius-inner` 6 px (selos, chips) · `--radius-element` 12 px (campos) · `--radius-container` 20 px (cartões) · `--radius-page` 32 px (faixas e imagens grandes) · `--radius-full` (botões em pílula, avatares).

### Sombras

Tingidas com o taupe-800, nunca preto puro: `--shadow-low` (cartão em repouso), `--shadow-med` (cartão em hover, menu), `--shadow-high` (diálogo, folha inferior). Sombra serve para elevação, não para decorar.

### Movimento

| Token | Valor | Uso |
|---|---|---|
| `--duration-fast` | 150 ms | Hover, pressionar, troca de cor |
| `--duration-medium` | 250 ms | Abrir e fechar menu, folha, alerta |
| `--duration-slow` | 400 ms | Transição de etapa no agendamento |
| `--duration-reveal` | 900 ms | Troca de tema claro/escuro, que cobre a tela inteira |
| `--duration-elastic` | 800 ms | Mola do botão de tema, até assentar |
| `--duration-hold` | 1 s | Segurar para confirmar, até encher |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Entrada e movimento |
| `--ease-entrance` | `cubic-bezier(0.2, 0, 0, 1)` (a mesma de `--ease-standard`) | Entrada; é também a que as saídas usam |
| `--ease-move` | `cubic-bezier(0.77, 0, 0.175, 1)` | Algo que anda de um lugar a outro na tela (traço do menu, realce que desliza): começa e termina devagar |
| `--duration-stagger` | 60 ms | Primeiro intervalo da entrada em escada |
| `--duration-loop` | 1,6 s | Uma volta do brilho do esqueleto |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Saída (hoje sem uso, ver abaixo) |
| `--ease-elastic` | `linear(…)`, mola que passa 22% do ponto e assenta | Só o botão de tema, a pedido do dono |
| `--scale-press` | 0,97 | Botão e horário pressionados |
| `--scale-press-elastic` | 0,86 | Botão de tema pressionado |

Com `prefers-reduced-motion: reduce`, nada se desloca: só troca de opacidade, de até 150 ms, e o que está em loop para. Anima-se `transform` e `opacity`; cor, borda e anel de foco só nos controles, pelo utilitário `transicao-controle`. Animação em loop é permitida (hoje, o brilho do esqueleto de carregamento), desde que desligue com movimento reduzido. Sem parallax. No JavaScript, a duração se lê com `duracao()` (`utils/movimento.ts`): o CSS publicado sai minificado (`900ms` vira `.9s`) e ler só o número encurta a animação mil vezes. Animação nova pela skill `animate`, com estes tokens (sem curva nova), e revisão com `/review-animations`.

`--ease-exit` é uma curva `ease-in`, que começa devagar e atrasa justo o que a cliente está olhando. Por isso as saídas usam `--ease-entrance` (a mesma de `--ease-standard`). Se uma saída diferente for necessária, o valor se corrige no `tokens.json`.

### Onde o site se move

| O quê | Como | Tempo |
|---|---|---|
| Pressionar `Button` e `Toggle` (horário, serviço) | utilitário `toque`: `scale` 0,97 no `:active`; com movimento reduzido, não encolhe | 150 ms |
| Cor, borda e anel de botão, campo e barras do Stepper | utilitário `transicao-controle` (só `color`, `background-color`, `border-color`, `box-shadow`, `scale` e `translate`) | 150 ms |
| Nova etapa do agendamento, cartão Resumo (só quando aparece, no desktop), confirmação, aviso, erro de campo e datas da home depois do esqueleto | utilitário `entrada`: sobe 8 px e surge; com movimento reduzido, só surge, em 150 ms. Não toca ao abrir a página | 250 ms |
| Menu do celular (`Sheet`) | entra e sai com o `tw-animate-css`, com a curva do token | 250 ms |
| Esqueleto de carregamento | utilitário `carregando` (no `Skeleton`): uma faixa de brilho (`--skeleton-shine`) atravessa o bloco em loop, só por `transform`; com movimento reduzido, o bloco fica parado | `--duration-loop` (1,6 s) |
| Conteúdo que chega depois do esqueleto (dias da home e Meus agendamentos; no painel, os dias da agenda e dos horários e as listas de serviços, clientes, histórico, avaliações e fotos; a lista de serviços do agendamento fica de fora, porque já está lá ao abrir a página) | utilitário `entrada` em escada: cada item recebe `--ordem` no próprio `style`; os intervalos encolhem a cada item (60, 41, 36, 33 ms…, `pow(ordem, 0,75)`) e o atraso total para em `--duration-slow`. Navegador sem `pow()` cai na escada uniforme de 60 ms; com movimento reduzido, sem escada | 250 ms |
| Troca de tema claro/escuro | View Transitions: o tema novo se espalha como mancha de tinta a partir do botão tocado, com lóbulos que avançam cada um no seu ritmo e respingos que caem à frente (pedido do dono em 25/12/2026; antes era um círculo). O contorno é sorteado a cada troca em `utils/tinta.ts` e animado como `clip-path` por WAAPI (`useTema`). A mancha é desenhada ao encostar o dedo (`pointerdown`), para o clique não esperar. Durante a troca as outras transições ficam desligadas, num atributo posto no `<html>` junto com a classe `.dark`: assim o navegador recalcula o estilo da página uma vez só antes da tinta. A página continua recebendo toque. Pelo teclado, com movimento reduzido ou sem a API no navegador, a troca é seca | 900 ms |
| Botão de tema (`AlternarTema.vue`) | sol e lua empilhados: um gira e encolhe enquanto o outro gira e cresce, só com `transform` e `opacity` do `<svg>` inteiro (animar as partes de dentro do SVG custava um terço do tempo de cada quadro). O botão afunda no toque e volta como mola. Pelo teclado ou com movimento reduzido, troca seco | 800 ms, `--ease-elastic` |
| Segurar para confirmar (`SegurarParaConfirmar.vue`) | o fundo enche da esquerda para a direita (`scale`) enquanto se segura; completo, confirma. Soltar antes esvazia cinco vezes mais rápido, e segurar de novo retoma de onde está. Continua igual com movimento reduzido, porque o preenchimento é o andamento, não enfeite | 1 s, linear |
| Traço do menu do topo (desktop, site e painel) | utilitário `indicador-nav` (lógica em `composables/useMenuDoTopo.ts`): um traço dourado só, que desliza (`translateX` + `scaleX`) até o link da página atual, já no clique (antes de a página nova montar). Vindo de uma página sem link no menu, aparece no lugar, sem deslizar; com movimento reduzido, só troca de lugar | 250 ms |
| Escolha marcada em grupo: dia do calendário e horários do agendamento, serviço dos horários da home, abas de Entrar; no painel, Dia/Semana da agenda e dia e horário de Marcar | diretiva `v-deslizante` (em `plugins/movimento.ts`): um realce só, atrás dos itens, desliza até o item marcado (FLIP por WAAPI, só `transform`, retoma do ponto em que está). O item marcado larga o próprio fundo pela variante `in-data-[deslizante]` do cva dele. Fora do grupo, sem JavaScript ou antes de montar, cada item pinta o próprio fundo. Com movimento reduzido, o realce só troca de lugar | 250 ms, `--ease-move` |
| Troca de mês do calendário (agendamento da cliente e Marcar do painel; `ui/calendar/Calendar.vue`) | o mês novo entra deslizando 24 px (`translateX`) e surge, vindo do lado para onde a cliente foi (adiante, da direita; atrás, da esquerda); o antigo sai pelo lado oposto, mais rápido (`--duration-exit`), já sem leitura de tela, clique nem o papel `application`. Durante o deslize o realce do dia marcado espera (atributo `data-animando`) e surge no lugar quando termina. Com movimento reduzido, só opacidade | 250 ms entra, 150 ms sai, `--ease-entrance` e `--ease-exit` |
| Nota em estrelas da avaliação (`NotaEstrelas.vue`) | cada estrela enche como líquido: o líquido sobe do fundo (`translateY`) com uma onda correndo de lado no topo, e as estrelas enchem em sequência (`--duration-stagger`); baixando a nota, esvaziam da direita para a esquerda. Com movimento reduzido, o líquido só aparece | 400 ms |
| Botões de destaque do site (Agendar do topo, "Ver todos os horários" da home, "Ver horários livres" do contato, "Agendar horário" do portfólio e do Sobre) | diretiva `v-magnetico`: o botão é puxado na direção do cursor, 15% da distância ao centro, no máximo 6 px, e volta ao centro quando o mouse sai | 150 ms |
| Trabalho do portfólio (`TrabalhoPortfolio.vue`), um por linha | as fotos da mesma unha em leque, direto na página: a da frente nítida no meio, as outras dos dois lados girando em volta de um eixo abaixo delas, recuando em profundidade (`translateZ` e um giro de 12 graus no eixo vertical, virando a frente para o centro; perspectiva de 1200 px, num espaço `preserve-3d`: quando uma foto passa pela outra, o navegador corta as duas na linha do cruzamento, e a troca de quem fica na frente varre a foto em vez de saltar), desfocadas e apagadas na cor do fundo (cópia com `blur-md` e camada da cor do fundo, as duas só por opacidade). Troca pelas setas (botões e, com o leque em foco, teclado), tocando uma foto de trás ou arrastando para o lado. O movimento é uma mola com amortecimento crítico (rigidez 90), pedido do dono em 18/12/2026 porque a curva de 400 ms parecia brusca: uma posição contínua move lugar, giro, profundidade e desfoque juntos, retoma do ponto em que está se o alvo muda, e não passa do ponto. O arrasto segue o dedo, resiste depois das pontas (um terço) e, ao soltar, a mola parte com a velocidade do dedo; o destino considera um quinto de segundo de inércia. Não anima ao rolar. Geometria em `features/portfolio/lib/leque.ts`. Com movimento reduzido, nada se desloca: as fotos trocam de lugar e só a opacidade muda | mola (cerca de 0,6 s) |
| Fotos do portfólio (e as de exemplo) e cartões de depoimento | diretiva `v-inclinar` com o utilitário `inclinavel`: inclina até 4 graus na direção do cursor (perspectiva de 800 px) e a sombra sobe para `--shadow-med` | 250 ms |
| Abertura da página inicial | diretiva `v-holofote` (prop `holofote` da `Faixa`): brilho dourado de raio `--spotlight-size` (32rem) e cor `--spotlight-color` que segue o cursor numa camada vazia atrás do conteúdo; acende e apaga pela opacidade | 250 ms |
| Rolagem pela roda do mouse no site público | Lenis (`lenis`, no layout `default`): a rolagem desliza com inércia. Desligada no toque, com movimento reduzido e no painel; a folha do menu tem `data-lenis-prevent` | padrão da Lenis |
| Puxe para atualizar (só no toque, site e painel) | `PuxarParaAtualizar.vue`: no topo da página, arrastar para baixo traz um círculo com o ícone girando junto com o dedo (metade do arrasto, até 96 px); passando de 64 px, soltar recarrega a página. Não vale quando a recarga apagaria algo: cliente conectada, formulário na tela ou trecho com `data-sem-puxar` (agendamento, senha provisória, enquadramento de foto). O do navegador fica desligado (`overscroll-behavior-y: none` no toque) para não haver dois. Soltando antes, volta com `transicao-puxar`. Com movimento reduzido, não se desloca nem gira: só aparece | 250 ms |
| Topo fixo (site e painel) | quando a página sai do topo, o fundo fica translúcido (60% da cor `nav`) com desfoque atrás (`backdrop-blur-md`), para o menu continuar legível sobre o conteúdo. Com `prefers-reduced-transparency`, fica sólido e sem desfoque | 150 ms |

Não anima, de propósito: conteúdo surgindo ao rolar (testado na 1.1.1 e retirado: não fazia diferença), troca de página (a cliente navega o tempo todo, e a hidratação já ocupa a thread principal), hover dos controles (só troca de cor) e qualquer ação de teclado. O ímã e a inclinação só agem com mouse de verdade (`hover: hover` e `pointer: fine`) e sem movimento reduzido; não vão em controles do agendamento (horários, serviços, Continuar), que a cliente precisa acertar parados. O painel da Rachel tem o mesmo movimento do site desde 19/12/2026, a pedido do dono (antes não animava): troca de tema, topo translúcido com o traço que desliza, realce deslizante, esqueleto com brilho, entrada em escada e avisos com `entrada`. Ficam de fora o ímã, a inclinação, o holofote e a rolagem da Lenis, que são da vitrine e atrapalhariam uma ferramenta de trabalho cheia de campos e listas. As diretivas estão em `frontend/app/plugins/movimento.ts`. Os utilitários estão em `frontend/app/assets/css/main.css`. Os botões de Continuar e Voltar ficam fora da entrada da etapa, para o que a cliente acabou de tocar não piscar.

---

## 4. Componentes

Os componentes são do shadcn-vue (comportamento e acessibilidade vêm do Reka UI) e ficam copiados em `frontend/app/components/ui/`, adicionados pela CLI (`npx shadcn-vue@latest add <nome>`). Antes de usar um componente, leia a doc dele no shadcn-vue. A variação visual (cor, tamanho, estado) fica nas variantes `cva` do arquivo do componente, lendo os tokens, e não em classes espalhadas pelas páginas.

| Peça | Componente | Tokens |
|---|---|---|
| Botão | `Button` | `--button-*` |
| Campo | `Field` + `Input` + `Label`, `Checkbox` | `--input-*` |
| Escolha de serviço | `RadioGroup` | `--input-*` |
| Horário | `Toggle` solto, dentro de um grupo rotulado (`role="group"`, `aria-pressed`) | semânticos |
| Dia | `Calendar` (Reka UI, `@internationalized/date`, pt-BR) | semânticos |
| Link | `NuxtLink` com o utilitário `link` do `main.css` | `--link-*` |
| Cartão | `Card` | `--card-*` |
| Navegação | `nav` com `NuxtLink`; no celular, `Sheet` | `--nav-*` |
| Alerta | `Alert` | `--alert-*` |
| Selo "Exemplo" | `Badge`, variante `exemplo` | `--sample-label-*` |
| Etapas do agendamento | `Stepper`, desenhado em barras | semânticos |
| Carregando | `Skeleton` | semânticos |
| Hora (painel) | `Popover` com `Button`, em `HoraCampo.vue` | semânticos |
| Zoom do recorte da foto (painel) | `Slider` | semânticos |

Três decisões sobre os componentes. As duas primeiras foram escolhidas pelo dono, vendo as opções lado a lado; a terceira é técnica:

- **Stepper em barras.** O Stepper do shadcn-vue desenha círculos; o site usa barras.
- **Cabeçalho encostado nas bordas** da tela.
- **Horários e seletor de serviço da home com `Toggle` soltos**, e não `ToggleGroup`: o grupo de seleção única vira rádio e deixa a cliente desmarcar o horário escolhido, e o grupo horizontal quebrava palavras em 320 px.

O calendário é o do Reka: a tabela dele tem `role="application"` (não `grid`) e abre no mês do primeiro dia com vaga.

### Botão

| Propriedade | Repouso | Hover | Pressionado | Foco | Desativado | Carregando |
|---|---|---|---|---|---|---|
| Primário: fundo | gold-300 | gold-400 | gold-500 | gold-300 + anel | taupe-100 | gold-300 |
| Primário: texto / borda | taupe-900 / gold-500 | idem | idem | idem | taupe-600 / taupe-200 | taupe-900 + indicador |
| Secundário: fundo | white | taupe-50 | taupe-200 | white + anel | taupe-100 | white |
| Secundário: borda / texto | taupe-700 / taupe-700 | idem | idem | idem | taupe-200 / taupe-600 | idem |
| Horário ou dia marcado | gold-300 + borda de 2 px gold-600 + negrito | | | | | |

Altura de 48 px (mínimo de 44 px), pílula, peso 500, rótulo com verbo ("Agendar horário", "Confirmar"). Um único primário por tela. O que confirma algo (agendar, cancelar reserva, excluir conta ou foto, apagar dados, redefinir senha, mexer em horário com reserva) usa `SegurarParaConfirmar`, com o rótulo começando por "Segure para". Vale com dedo, mouse, Enter e espaço; leitor de tela e controle por voz, que acionam sem segurar, confirmam na hora. No celular, o primário do fluxo de agendamento ocupa a largura toda e fica fixo acima da área segura inferior. Desativado é raro: prefira manter o botão ativo e explicar o que falta. Carregando mantém o rótulo, ganha `aria-busy` e não muda de largura.

### Campo de formulário

- Rótulo visível sempre acima do campo (`--input-label`, 14 px, peso 500). Placeholder nunca substitui rótulo.
- Rádio e caixa marcados: fundo gold-300 e borda gold-600, como o horário marcado (o Reka só emite `data-state=checked`; `data-checked:` não casa).
- Altura de 48 px, raio de 12 px, borda taupe-600 (4,6:1), hover taupe-700, foco com borda taupe-800 + anel de foco.
- Dica abaixo do rótulo (`--input-hint`) e ligada por `aria-describedby`.
- Erro: borda red-600, mensagem red-700 abaixo do campo com ícone, `aria-invalid="true"` e foco no primeiro campo com erro ao enviar. A mensagem diz como corrigir.
- `autocomplete` correto (`name`, `email`, `tel`, `new-password`), `inputmode` para celular, nada de validação que bloqueie colar.
- Obrigatórios marcados com "(obrigatório)" por extenso; opcionais nunca vêm pré-marcados (consentimento de promoções: RF-10).

### Link

Gold-700, sempre sublinhado (1 px, deslocado 0,2em); hover gold-800 com sublinhado de 2 px. Link externo (WhatsApp, Instagram, mapa) diz para onde vai no texto e abre na mesma aba, salvo o WhatsApp no desktop. Nunca "clique aqui".

### Cartão

Fundo branco, borda taupe-200, raio de 20 px, padding de 24 px, `--shadow-low`. Cartão clicável: o cartão inteiro é o alvo, com um único link ou botão dentro, hover `--shadow-med` e foco com anel no cartão. Cartão de serviço: nome (heading-3), descrição em até duas linhas, e uma linha fixa com **duração · valor** em algarismos tabulares, sempre na mesma posição.

### Navegação

- Barra superior de 64 px (80 px no desktop), fundo gold-100 (creme, para se destacar do fundo da página; vale também para o painel), borda inferior taupe-200, monograma e nome em texto (Cinzel) à esquerda (só o monograma abaixo de 640 px), links com ícone e "Agendar" como botão primário à direita.
- Celular: menu com botão rotulado "Menu" (texto, não só ícone), `aria-expanded`, foco preso enquanto aberto e Esc para fechar.
- Item ativo: texto taupe-900 + traço de 2 px gold-500 + `aria-current="page"`.
- Link "Pular para o conteúdo" como primeiro foco da página.
- Rodapé (fundo taupe-800, logo dourada) com privacidade, termos e contato, acessíveis de qualquer tela (RF-04).

### Alerta

Fundo `*-50`, borda inteira de 1 px em `*-600` (nunca faixa num lado só), texto `*-700`, ícone do status à frente e título curto. `role="status"` para sucesso e informação; `role="alert"` só para erro que surge depois de uma ação. Erro diz o que aconteceu e o que fazer agora. Toast some em 5 s no mínimo, pausa no hover e no foco, e nunca leva a única cópia de uma informação.

### Foco visível

Um anel só para tudo: `outline: var(--focus-outline-width) var(--focus-outline-style) var(--focus-outline-color); outline-offset: var(--focus-outline-offset);`, com 2 px taupe-800 e afastamento de 3 px. Contraste de 9,6:1 a 12,5:1 nos fundos. Aparece só com `:focus-visible`, nunca é removido sem substituto, e nenhum elemento fixo (barra, botão flutuante, banner) pode cobri-lo (WCAG 2.4.11, com `scroll-padding` igual à altura da barra fixa).

### Rótulo de dado fictício

Todo dado mockado (horário de exemplo, serviço de exemplo, foto de exemplo, depoimento de exemplo) leva o selo **"Exemplo"** (`--sample-label-*`, âmbar, 7,7:1) visível junto ao dado, e o texto alternativo da imagem também começa com "Exemplo:".

---

## 5. Restrições

1. **Nunca emoji como ícone.** Ícones são SVG do conjunto **Lucide** (licença ISC), com traço de 1,75 px, e `aria-hidden="true"` quando acompanham texto. Ícone sozinho só em botão com rótulo acessível. Os ícones vêm de `@lucide/vue`; o do WhatsApp é um SVG próprio.
2. **Nunca dado fictício sem rótulo.** Ver o selo "Exemplo". Proibido inventar depoimento, nota, número de clientes, prêmio ou "mais de X atendimentos".
3. **Nenhuma fonte ou script de terceiros em tempo de execução sem necessidade.** Fontes auto-hospedadas; sem Google Fonts, sem CDN, sem embed de Instagram, sem iframe de mapa, sem pixel, sem analytics. Mapa e WhatsApp são links. Qualquer exceção futura entra neste arquivo com o motivo e só carrega depois do consentimento. Exceção com o backend: requisições ao projeto Supabase. O endereço entra no `connect-src` e no `img-src` do `_headers` na hora de gerar o site (`frontend/scripts/aplicar-csp.mjs`, a partir de `NUXT_PUBLIC_SUPABASE_URL`); o `img-src` precisa dele porque as fotos do portfólio vêm do Storage do Supabase. Os e2e falam só com o banco local (`127.0.0.1`), que o teste de terceiros aceita. Segunda exceção, por segurança (decisão do dono em 15/12/2026): o captcha Cloudflare Turnstile (`components/Captcha.vue`) nos formulários de entrar, criar conta e entrar no painel, contra robôs que testam senhas. Carrega `challenges.cloudflare.com` (no `script-src` e no `frame-src`) só nessas telas e só quando `NUXT_PUBLIC_TURNSTILE_SITE_KEY` existe; a base legal é o legítimo interesse em segurança (LGPD, art. 7º, IX, e art. 46), não o consentimento, e a política de privacidade cita. Sem a chave (local, e2e, previews) nada carrega. Nenhum outro terceiro.
4. Sem valores soltos (hex, px) quando existir token. `npm run check:tokens` (que chama o `validate-tokens.cjs` da skill design-system) roda no CI. Ele olha `pages`, `layouts`, `components` inteira (inclusive `components/ui`), `features`, `data`, `composables`, `app.vue` e `error.vue`.
5. Tailwind estiliza tudo, mas só com utilitários ligados a tokens, sem valor arbitrário (`[...]`) no código do site. O código gerado em `components/ui` é isento; o que mudarmos nele usa tokens (CLAUDE.md).
6. Sem outra biblioteca de componentes além do shadcn-vue.

---

## 6. Stack

Nuxt 4 + Vue 3 + shadcn-vue + Cloudflare Workers, porque o dono trabalha com Vue e consegue manter o site sozinho.

| Camada | Escolha | Justificativa |
|---|---|---|
| Framework e build | **Nuxt 4 + Vue 3 + TypeScript estrito**, com `nuxt generate` | Rotas por arquivo e HTML pronto em cada página (SEO e primeiro carregamento no celular). Vue puro com Vite entregaria página vazia. O cliente do Supabase só roda no navegador (`composables/useSupabase.ts`). |
| Componentes | **shadcn-vue** (Reka UI), via módulo `shadcn-nuxt` | Os componentes são copiados para `app/components/ui/`, então o código é do projeto. |
| Gerenciador de pacotes | **npm** | Já vem com o Node 22; nenhuma ferramenta a mais para manter. |
| Estilo | **Tailwind CSS v4** (`@tailwindcss/vite`) com `@theme` ligado ao `tokens.css` | A v4 lê variáveis CSS nativamente, então o Tailwind usa os tokens sem duplicar valor. |
| Fontes | **`@font-face` próprio** em `frontend/app/assets/css/main.css`, arquivos em `frontend/public/fonts/`, com `preload` dos dois principais (`nuxt.config.ts`) | Os nomes das famílias precisam bater com os do tokens.json (fonte única). |
| Ícones | **`@lucide/vue`** | É o que a CLI do shadcn-vue instala. |
| Testes unitários | **Vitest** | Testa a lógica pura (agenda, parâmetros, validação) e o servidor dos e2e. |
| Testes ponta a ponta | **Playwright** | Roda o fluxo de agendamento no celular (Pixel 7) e no desktop e verifica rolagem horizontal em 320 e 390 px. |
| Acessibilidade automatizada | **@axe-core/playwright** | Pega no CI as regressões de WCAG que o olho deixa passar; não substitui o teste com teclado e leitor de tela. |
| Lint e tipos | **ESLint** (`@nuxt/eslint`) e `nuxt typecheck` | Configuração oficial do Nuxt. |
| Formatação | **Prettier** | Acaba com discussão de estilo no PR. |
| CI | **GitHub Actions**, dentro de `frontend/` | Cada PR prova que não quebrou contraste, tokens nem o fluxo. Ver a seção 8. |

**Hospedagem: Cloudflare Workers com arquivos estáticos**, no ar desde 29/11/2026. É gratuita e permite uso comercial. O site usa o Workers só para servir arquivos, sem código de servidor. O build é estático (`npm run generate`, saída em `frontend/.output/public`). A configuração está em `frontend/wrangler.jsonc` (worker `rachelferreira-nails`). Os cabeçalhos de segurança estão em `frontend/public/_headers` e a página de erro em `404.html`. Endereço de produção: https://rachelferreira-nails.rachel-ferreira-nails.workers.dev.

**Backend: Supabase**, em `supabase/`. O banco está modelado em [docs/product/MODELAGEM-BANCO.md](docs/product/MODELAGEM-BANCO.md); as migrações ficam em `supabase/migrations` e os testes em `supabase/tests` (ver `frontend/tests/README.md`). O site fala com ele: lê serviços e horários, cadastra e autentica clientes, grava agendamentos, lista "Meus agendamentos", edita dados e exclui a conta (spec em [docs/superpowers/specs/2026-12-01-front-cliente-design.md](docs/superpowers/specs/2026-12-01-front-cliente-design.md)). O projeto Supabase real fica na região de São Paulo, com as 23 primeiras migrações aplicadas e as duas Edge Functions publicadas (informado pelo dono em 06/12/2026 e 07/12/2026; não conferi no painel do Supabase). O repositório tem 24 migrações. As migrações não sobem sozinhas com o deploy do site: cada uma precisa ser rodada no SQL Editor do projeto real. Em 19/12/2026 a `20261218000100_portfolio_trabalho` (coluna `trabalho`) faltava lá, e o portfólio do painel e do site quebrava com "Algo deu errado"; foi aplicada nesse dia. Se o site pedir uma coluna que o banco não tem, o painel avisa que falta aplicar uma migração (`traduzirErro`, códigos 42703 e PGRST204). O roteiro de criação e a lista de itens antes de abrir para clientes estão em [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md). WhatsApp como integração (login ou lembrete) foi cancelado por enquanto; os links `wa.me` de contato continuam, porque são só links. Decisões:

- Postgres com RLS, e RPCs para tudo que muda agenda, dados pessoais ou consentimento. Projeto na região de São Paulo.
- **Login da cliente por e-mail e senha, sem confirmação de e-mail e sem SMTP** (decisão de 01/12/2026), dentro da etapa "Seus dados" do agendamento, sem tela de cadastro separada. Login anônimo desligado. A Rachel entra com senha forte e TOTP. O e-mail da cliente não é verificado, e a recuperação de senha é feita pela Rachel (RF-11).
- **Sessão só na memória do navegador** (`persistSession: false` no supabase-js). Ao recarregar a página, a cliente informa e-mail e senha de novo.
- **Exceção: a sessão da Rachel no painel fica lembrada no aparelho dela** (02/12/2026, decisão do dono). Ela abre o painel várias vezes por dia, e pedir senha e código do celular a cada vez não era viável. Limites: só o painel (`/painel`) usa um cliente Supabase próprio com a sessão guardada no navegador, numa chave separada; o site da cliente continua só em memória; a sessão vale no máximo 7 dias, contados no aparelho, porque o plano gratuito do Supabase não tem limite de duração de sessão; "Sair" apaga na hora; nenhum dado de cliente é guardado, só o acesso. O risco aceito: quem pegar o aparelho dela desbloqueado vê o painel. Está dito na política de privacidade.
- **Leitura em tempo de execução, não na hora de gerar o site** (01/12/2026). Serviços e faixas de atendimento são lidos do banco no navegador, com esqueleto de carregamento; assim um preço alterado pela Rachel aparece sem publicar o site de novo (RF-01). O HTML gerado traz só o esqueleto, e o horário livre de hoje nunca fica congelado no dia do build.
- **Exclusão de conta só com `deleteUser`** (01/12/2026). A Edge Function `excluir-conta` confere o token e chama `auth.admin.deleteUser`. O gatilho `clientes_desvinculado` e a FK `ON DELETE SET NULL` anonimizam a ficha e cancelam os horários futuros na mesma transação, então a operação pode ser repetida se falhar.
- **As duas Edge Functions rodam com `verify_jwt: false` e CORS `*`** (declarado em `supabase/config.jsonc`). O gateway não pode exigir login antes, senão barraria o `OPTIONS` do navegador, que não leva `Authorization`. Cada função confere o token sozinha e só aceita `POST`: a `excluir-conta` exige o token da própria cliente, e a `redefinir-senha` exige o da administradora com `aal2`. O `*` basta porque a autenticação é um cabeçalho, não um cookie.
- **Custo do projeto: R$ 0** (decisão de 01/12/2026): só planos gratuitos. Backup do banco por workflow agendado no GitHub Actions, com dump criptografado e retenção de 30 dias; o mesmo workflow mantém o projeto Supabase Free ativo. Precisa estar funcionando antes de haver dado real de cliente.
- Dados de exemplo que continuam no site, sempre com o selo "Exemplo": o retrato da Rachel e o texto da página Sobre. As fotos do portfólio deixaram de ser exemplo: são fotos reais da Rachel, já importadas para o banco de produção em 19/12/2026 (com a autorização das clientes). A prévia em `frontend/public/portfolio-previa` só aparece se o banco ficar sem fotos. O e-mail da marca deixou de ser exemplo: vem da tabela `contato` e, vazio, some da página.

**Banco: núcleo, painel e conteúdo.** Doze tabelas em `public`: `configuracoes`, `categorias_servico`, `servicos`, `faixas_atendimento`, `bloqueios`, `clientes`, `consentimentos`, `agendamentos`, `historico_status`, `feedbacks`, `portfolio_itens` e `contato`, todas com RLS. As funções chamadas pelo site são `horarios_disponiveis` e `criar_agendamento` (agendar); `aceitar_termos_vigentes`, `definir_consentimento_promocoes`, `atualizar_meus_dados`, `exportar_meus_dados` e `enviar_feedback` (cliente); `feedbacks_publicados` (qualquer visitante); e, para a administradora, `admin_criar_agendamento`, `admin_alterar_status`, `admin_atualizar_cliente_manual`, `admin_vincular_cliente`, `admin_anonimizar_ficha_manual`, `admin_substituir_faixas` e `admin_moderar_feedback`. A lista completa, com regras e erros, está em [docs/product/MODELAGEM-BANCO.md](docs/product/MODELAGEM-BANCO.md). As Edge Functions são `excluir-conta` e `redefinir-senha` (`supabase/functions/`). O painel da Rachel está em `/painel` (seção 10). Fora das tabelas, o bucket público `portfolio` do Storage guarda as fotos (1 MB, só WebP ou JPEG, só a administradora escreve), e a extensão `pg_cron` roda de 10 em 10 minutos a função que marca como concluído o atendimento confirmado cujo fim já passou. **Ainda não existe:** cancelamento e reagendamento, imagens nas avaliações e dashboard.

Como rodar tudo no computador (dentro de `frontend/`; precisa do Docker Desktop ligado, e no Windows a pasta `bin` do Docker pode precisar estar no PATH). O site lê a URL e a chave pública do banco de `frontend/.env`, que o `db:env` grava:

```bash
npm run db:start   # sobe o Supabase local: Postgres, Auth, API e as duas funções
npm run db:reset   # recria o banco com os dados de exemplo
npm run db:env     # grava frontend/.env (fora do git) com a URL e a chave pública locais
npm run dev        # site em modo de desenvolvimento
npm run test:e2e   # gera o site e roda os testes no navegador
```

O banco local nasce sem administradora. Para abrir o `/painel` no computador é preciso criar uma conta, inseri-la em `private.admins` e ativar o TOTP; o passo a passo está no README, em "Entrar no /painel local". O `db:reset` apaga essa conta.

- `npm run db:start` já serve as funções `excluir-conta` e `redefinir-senha` pelo `edge-runtime` (a declaração, com `verify_jwt: false`, está em `supabase/config.jsonc`); não precisa de `supabase functions serve`. Para subir só o necessário, como o job `verificar` do CI faz: `npm run db:start -- -x imgproxy,mailpit,studio,postgres-meta,logflare,vector,supavisor`. O `storage-api` sobe junto (não está no `-x`) porque os e2e do portfólio enviam fotos ao Storage. O job `banco` também o liga: a migração do portfólio cria o bucket no schema `storage`.
- `npm run db:reset`: recria o banco com os dados de exemplo (`supabase/seed.sql`); `npm run db:reset:vazio`: recria sem eles.
- `npm run db:test`: recria o banco vazio e roda os testes pgTAP (13 arquivos, contagem em `frontend/tests/README.md`) em dois fusos.
- `npm run db:concorrencia`: corrida real entre duas sessões (exige banco vazio).
- `npm run db:cadastro`: prova, sem navegador, que o cadastro por senha funciona sem confirmar e-mail e que a conta agenda.
- `npm run db:restaurar-teste`: prova que o backup restaura (cria conta, faz o dump, recria o banco, restaura e confere). Apaga o banco local e termina com `npm run db:reset`.

`supabase/helpers-teste.sql` (schema `testes`) e `supabase/seed.sql` são só do ambiente local e nunca vão para uma migração. Cuidado: não gere migração com `supabase db diff` contra o banco local sem `--schema public`, porque o schema `testes` entraria junto.

Fora da stack, de propósito: commitlint e husky (a convenção de commit está escrita abaixo; ferramenta só se começar a escapar) e Storybook (a página `brand/demo.html` cobre a vitrine da marca).

---

## 7. Boas práticas

### Acessibilidade (WCAG 2.2 AA)

- HTML semântico (`header`, `nav`, `main`, `footer`, um `h1` por página, títulos em ordem) e `lang="pt-BR"`.
- Tudo operável por teclado, em ordem lógica; foco visível e nunca encoberto (2.4.11).
- Alvos de toque com pelo menos 24 × 24 px (2.5.8). Neste sistema, o mínimo prático é 44 px.
- Nenhuma ação depende de arrastar (2.5.7): calendário e horários funcionam com toque e teclado.
- Autenticação sem teste cognitivo (3.3.8): colar senha e gerenciador de senhas funcionam.
- Sem pedir de novo o que a cliente já informou no fluxo (3.3.7).
- Ajuda consistente (3.2.6): o link do WhatsApp da Rachel fica no mesmo lugar em todas as páginas.
- Texto alternativo descritivo nas fotos do portfólio; imagem decorativa com `alt=""`.
- Zoom até 200% e reflow em 320 px sem perda de conteúdo.

### Desempenho

Metas para as páginas públicas, num celular intermediário em 4G: LCP abaixo de 2,5 s, INP abaixo de 200 ms, CLS abaixo de 0,1; fontes abaixo de 150 KB no total (64 KB hoje). **JS inicial:** meta de 150 KB gzip; o total ainda não foi medido (a única medida é o acréscimo do cliente do Supabase, na seção 9). Imagens em AVIF ou WebP com `srcset`/`sizes`, dimensões declaradas, e `loading="lazy"` fora da primeira tela. Páginas públicas geradas como estáticas.

### SEO

`title` e `description` únicos por página; Open Graph (o link é compartilhado no WhatsApp, então a prévia importa); URL legível em português (`/servicos`, `/agendar`); `sitemap.xml` e `robots.txt`; dados estruturados `BeautySalon`/`LocalBusiness` com nome, serviços e área atendida. Nenhum dado de cliente em URL.

### Privacidade (LGPD, Lei 13.709/2018)

- Coleta mínima (art. 6º, III): só nome, e-mail e celular. Celular nunca em página pública, URL, log ou analytics (RNF-03).
- Nada pessoal em `localStorage`, `sessionStorage` ou IndexedDB (RNF-04). Com o Supabase, a sessão da cliente fica só na memória (`persistSession: false`), porque o token carrega o e-mail. O site é estático e não emite cookie próprio de sessão.
- Sem cookie de terceiros, logo sem banner de cookies. Se isso mudar, consentimento antes de carregar.
- Formulário do agendamento: os dados vão ao Supabase (cadastro e `criar_agendamento`) e a mais ninguém. Nada fica no navegador depois que a página fecha, e nada vai para a URL.
- Depoimento público mostra só o primeiro nome (RF-03).
- Endereço da Rachel: publicado completo, por decisão do dono. O dado é dela, não de uma cliente. A alternativa mais segura (só o bairro em público, endereço completo na confirmação) está em PRODUCT.md, "Em aberto".
- Cabeçalhos (em `frontend/public/_headers`): CSP restrita a `'self'` e, em `connect-src` e `img-src`, à origem do projeto Supabase (com `'unsafe-inline'` em script e estilo), `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security` e `Permissions-Policy` negando câmera, microfone, geolocalização e pagamento. Os testes e2e servem o site com esses mesmos cabeçalhos.

### Mobile primeiro

- Escrever o CSS para 360 px e subir com `min-width`. Breakpoints: 640, 768, 1024 e 1280 px.
- Margem lateral de **16 px** (`--layout-gutter`) em toda página no celular, 24 px a partir de 768 px.
- **Nenhuma rolagem horizontal**: nada com largura fixa maior que a tela, mídia com `max-width: 100%`, texto longo com `overflow-wrap: anywhere`, e tabela vira lista no celular. Teste automatizado no Playwright em 320, 360 e 390 px compara `scrollWidth` com `clientWidth`.
- Ação principal ao alcance do polegar; respeitar `env(safe-area-inset-*)`.

---

## 8. Fluxo de trabalho

- **`main` protegida** (ligada em 29/11/2026): a regra exige PR (0 aprovações) e os checks `verificar` e `banco` verdes com a branch atualizada. Vale também para administradores e bloqueia force-push e exclusão da `main`. Um push direto de teste foi recusado com "Changes must be made through a pull request".
- **CI** (`.github/workflows/ci.yml`, job `verificar`, roda dentro de `frontend/`): `npm ci`, `nuxt prepare`, auditoria de dependências (`npm audit`, falha em alta ou crítica), lint, tipos, testes unitários, contraste, tokens, e `npm run test:e2e`, que gera o site e roda os testes no navegador com axe. Os e2e precisam do Supabase local: o job o sobe (`db:start` com o `storage-api` ligado, `db:reset`, `db:env`, `db:cadastro`, mais uma chamada que aquece as funções `excluir-conta` e `redefinir-senha`) antes. O job `banco` (migrações, pgTAP em dois fusos e a corrida entre sessões) roda à parte e também é exigido pela proteção da `main`.
- **Backup** (`.github/workflows/backup.yml`): todo dia, dump criptografado do banco com `age`, guardado por 30 dias num release em rascunho (o repositório é público, e artefato do Actions qualquer conta baixa; nunca publicar o rascunho), e atividade na API e no banco para o plano gratuito não pausar o projeto. Fica pulado até existir a variável `SUPABASE_URL`. Como restaurar: [docs/ops/backup.md](docs/ops/backup.md).
- **CD** (job `deploy` do `ci.yml`): só roda depois que `verificar` passa, e PR vindo de fork não publica (não recebe os segredos). Gera o site (`npm run generate`) e publica no Cloudflare Workers com o Wrangler fixo na versão 4.169.0.
  - **Push na `main`**: `wrangler deploy` publica em produção.
  - **PR**: `wrangler versions upload --preview-alias <branch>` sobe uma versão de preview sem mexer na produção. O endereço é `https://<branch>-rachelferreira-nails.rachel-ferreira-nails.workers.dev`. O nome da branch entra no comando por variável de ambiente, nunca colado no texto do comando.
  - **Segredos do GitHub**: `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN`. O token é do modelo "Edit Cloudflare Workers", sem permissão de rotas de zona, e vale 1 ano (criado em 29/11/2026, expira em 29/11/2027). Para renovar, crie outro token e grave com `gh secret set CLOUDFLARE_API_TOKEN`.
  - **Variáveis do Supabase**: o job `deploy` recebe `NUXT_PUBLIC_SUPABASE_URL` e `NUXT_PUBLIC_SUPABASE_ANON_KEY` das variáveis do repositório `SUPABASE_URL` e `SUPABASE_ANON_KEY`, só em push na `main`, para as prévias de PR não gravarem no banco real. Passo a passo em [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md).
- **Uma branch por tarefa**: `feat/agendamento-horarios`, `fix/contraste-link`, `docs/design-system`.
- **Conventional Commits em português, no imperativo**, com o ID do requisito quando houver:
  - `feat(agendar): mostra só horários em que o serviço cabe (RF-12)`
  - `fix(nav): mantém o foco visível sob a barra fixa`
  - `docs: adiciona design system e tokens`
  - `chore(ci): roda verificação de contraste no PR`
  - Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `perf`, `chore`, `ci`.
- **PR** com quatro seções:

```markdown
## Resumo
Uma ou duas frases: o quê e por quê. Requisitos: RF-xx.

## O que mudou
- …

## Como testar
1. …
(incluir: teclado, celular 360 px, leitor de tela quando mexer em interação)

## Capturas de tela
Celular (390 px) e desktop (1280 px), antes e depois quando for mudança visual.
```

- Antes de fechar uma feature: skills `frontend-security` e `review-security` no diff, e `lgpd` quando tocar em dado pessoal (CLAUDE.md).

---

## 9. Pendências desta versão

- Logo em alta resolução (a atual é a oficial, vetorizada da imagem do Instagram; trocar só se chegar um SVG ou PDF melhor).
- Retrato da Rachel e texto do Sobre: continuam de exemplo. As fotos reais do portfólio já estão no banco de produção (19/12/2026); os títulos e descrições dos trabalhos são provisórios, escritos só pelo que se vê na foto, e a Rachel os ajusta em `/painel/site`.
- E-mail real: o banco o recebe vazio (valor inicial da migração `20261207000100_`) e a página de contato esconde a linha; a Rachel o preenche em `/painel/site`. Endereço, telefone e Instagram já são os reais.
- Versão 1.1 no projeto real: migrações aplicadas e site publicado em 07/12/2026; a 24ª migração (`trabalho`, do portfólio em leque) foi aplicada em 19/12/2026. Falta o teste à mão do envio de foto em `/painel/site` (passo 15 de [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md)).
- As fotos do portfólio ficam no Storage e não entram no backup do banco ([docs/ops/backup.md](docs/ops/backup.md)). As originais devem ficar com a Rachel.
- Sem notificações: o site não envia e-mail nem mensagem (confirmação, lembrete ou aviso à Rachel), por decisão do dono. A tela de confirmação diz para a cliente guardar o horário.
- Política de privacidade e termos: rascunhos, precisam de revisão profissional antes de dados reais. A versão registrada no banco ainda é `rascunho-2026-11-28` (`versao_termos` e `versao_privacidade` em `configuracoes`). A revisão também precisa tratar a transferência internacional de dados (LGPD, art. 33): Supabase (mesmo com o projeto em São Paulo), GitHub (cópias criptografadas) e Cloudflare (registros de acesso) são empresas do exterior.
- Retenção de 24 meses: não há rotina. A política diz que está em preparação. Antes de dado real, o dono decide: implementar (SQL à mão, ou `pg_cron`, que a versão 1.1 já usa para concluir atendimentos; no projeto hospedado, a confirmar) ou mudar o texto.
- Antes de dado real, decisões do dono listadas no passo 15 de [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md): acordo com quem cuida do sistema (LGPD, art. 39), registro das operações (art. 37), prazo dos registros de acesso do Auth (`auth.audit_log_entries`) e declaração de maioridade no cadastro. Incidentes: [docs/ops/incidente.md](docs/ops/incidente.md).
- Nunca enviar promoções para um e-mail não verificado. Quando houver SMTP, usar confirmação em duas etapas (double opt-in) antes do primeiro envio.
- Registros de acesso do Auth: excluir a conta não apaga as linhas de `auth.audit_log_entries`, que guardam o e-mail (observado no banco local; IP vazio lá, no hospedado a confirmar). Falta definir o prazo de limpeza; o SQL está no passo 15 do roteiro.
- Sessões: o "Sair" apaga a sessão da memória mesmo sem rede (`signOut` com escopo `local`). Se o pedido ao servidor falhar, o refresh token (que renova a sessão) fica sem revogação no servidor, e a tela não avisa.
- Limite de 10 s nas chamadas do cliente do Supabase (`composables/useSupabase.ts`): vale também para gravações, então um agendamento pode ser salvo no banco embora a tela diga que não há conexão.
- A chamada que exclui a conta (`features/conta/ExcluirConta.vue`) usa `fetch` direto e não tem limite de tempo.
- Renovar o token do Cloudflare até 29/11/2027 (seção 8).
- JS inicial: com o cliente do Supabase cresceu 253 KB sem compressão (na home, 63 KB a mais com gzip, +39%), medido na revisão de fechamento. Avaliar carregá-lo só nas páginas que precisam.
- Endurecimento deixado para depois (LATER), apontado nas revisões de fechamento:
  - CSP com hashes no lugar de `'unsafe-inline'` em script (hoje necessário pelo script inline de hidratação do Nuxt);
  - pedir a senha atual para trocar a senha ou excluir a conta;
  - `for share` em `criar_agendamento` contra a corrida com a exclusão de conta (migração);
  - renomear ou tirar `email_confirmado_em` da exportação: é preenchido no cadastro, mas o e-mail não é verificado (migração);
  - desligar o `pg_graphql` no projeto hospedado, se não for usado;
  - papel de banco só de leitura para o dump do backup;
  - captcha Cloudflare Turnstile no Auth do Supabase contra reservas falsas (a CSP precisaria liberar `challenges.cloudflare.com`).
- Interface deixada para depois (LATER):
  - esqueletos com a altura do conteúdo (CLS, o salto de layout, medido entre 0,13 e 0,25 em rede lenta);
  - alvos de toque maiores nas barras do passo a passo (12 px) e nos links do rodapé (25 px);
  - região viva permanente (a área que o leitor de tela anuncia) para mensagens de sucesso;
  - variante destrutiva do botão;
  - uma linha de texto avisando que a cliente entra de novo a cada visita (a sessão fica só na memória).
- Testes só rodam em Chromium, e o público usa principalmente iPhone (Safari): planejar uma rodada em WebKit.
- Próximas fatias do banco: cancelamento e reagendamento, imagens nas avaliações (o Storage já existe), dashboard.
- Painel: o visual foi redesenhado na versão 1.1 (abas com ícone, agenda em cartões, seletor de hora). O dono ainda pode pedir versões para comparar com `/prototype`.
- Painel: bloqueios pontuais (RF-21) sem tela. Para fechar um período, a Rachel tira ou encurta a faixa.
- Painel: regras gerais (`configuracoes`: intervalo, passo, antecedência, dias abertos, limite de reservas) só pelo SQL.
- Painel: não há tela para juntar uma ficha manual a uma conta (`admin_vincular_cliente` existe só no banco).
- Redefinição de senha: não há registro de auditoria completo (quem e quando). A função só escreve uma linha de log com o id da ficha. Avaliar (LGPD, arts. 37 e 46).
- Redefinição de senha: a cliente tem onde trocar a provisória ("Meus dados"), mas o site não a obriga.
- Motivo de cancelamento: o texto livre vai para o histórico (`historico_status`) e pode conter nome ou celular. Ele é apagado quando a ficha é anonimizada (migração `20261205000200_`), e a migração `20261206000100_` descarta o motivo digitado depois, ao mudar a situação de uma reserva antiga de ficha já anonimizada.
- Painel: a CSP permite `'unsafe-inline'` em script e a sessão da Rachel fica no `localStorage`. Um script injetado leria o token. Ver o item de CSP com hashes acima.
- No projeto hospedado, a conferir (passos 5 e 12 de [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md)): o limite de tentativas do código TOTP e o fim das sessões da cliente quando a Rachel redefine a senha. O `noindex` do site continua no `layouts/default.vue` até o último item do passo 15.
- Troca de e-mail da cliente (RF-16): não entregue. Sem confirmação por e-mail, deixar a cliente mudá-lo piora o risco de e-mail não verificado.
- Cancelar e reagendar pelo site (RF-14, RF-25): não existe. Três telas ainda dizem "Cancelamento até 48 h antes" (`pages/index.vue`, `pages/servicos.vue` e o assistente em `features/agendamento/Agendamento.vue`), enquanto os termos dizem para falar direto com a Rachel. Alinhar os textos quando a fatia de cancelamento existir.
- Exclusão de conta, três pontos em aberto: (1) corrida estreita: um `criar_agendamento` em andamento no instante do `deleteUser` pode gravar uma reserva confirmada para a ficha já anonimizada; considerar recusar reservas de ficha com `anonimizado_em`. (2) Quando existirem imagens de feedback no Storage, a função tem de apagar os arquivos **antes** do `deleteUser`. (3) A função não tem limite de chamadas (`verify_jwt: false` e CORS `*`); cada chamada com um token inválido ainda gera uma consulta ao Auth.
- `anonimizar_conta` fica no banco para uso administrativo; ela bane com `banned_until` finito (agora + 100 anos) porque o GoTrue quebra com `infinity` (erro 500 ao carregar e ao apagar o usuário).
- Restauração do backup dentro do projeto hospedado: não provada (o `postgres` hospedado não é superusuário). O caminho provado é um Supabase local novo ([docs/ops/backup.md](docs/ops/backup.md)). Se o `backup.yml` já rodou no GitHub: a confirmar.
- Reagendamento: `anonimizar_conta` e o gatilho de desvínculo cancelam pedidos `reagendamento_pendente`; quando o reagendamento existir, avaliar se o estado certo é `recusado`.
- O job `banco` do CI roda em todo PR e é verificação obrigatória da `main`, junto com o `verificar` (seção 8).
- Depoimentos (RF-03): a seção "O que dizem as clientes" só aparece se houver avaliação aprovada com comentário, e mostra até 6. Avaliação só com nota fica no painel e não vai ao site.

---

## 10. Decisões do site

### Tema e tokens no código

- `frontend/app/assets/css/main.css` importa `design-system/tokens.css` e declara as variáveis que o shadcn-vue espera (`--primary`, `--border`, `--ring`…), cada uma apontando para um token semântico (`--primary: var(--button-primary-bg)`). O bloco `@theme inline` expõe cores, fontes, tamanhos de texto, raios e sombras dos tokens ao Tailwind, por cima dos temas `--color-*`, `--font-*`, `--text-*`, `--radius-*` e `--shadow-*` dele. Sem hex no `main.css`.
- Os ajustes de tema ficam nas variantes `cva` dos componentes em `app/components/ui/`: botão em pílula, botão principal dourado com borda, botão secundário branco com borda taupe, horário e dia marcados em dourado com borda escura de 2 px e negrito, e o selo "Exemplo" (variante `exemplo` do `Badge`) em âmbar claro. Variantes que o site não usa (`destructive`, `outline`, `link`, `xs`, `sm`…) foram apagadas e voltam com um novo `add` se precisarem.
- O foco visível vem de uma regra global `:focus-visible` no `main.css`, lida dos tokens `--focus-outline-*`, e não dos anéis que cada componente do shadcn traz.
- Dois valores moram no `main.css` fora do `tokens.json`: o breakpoint `--breakpoint-xs` (24rem, literal porque media query não aceita `var()`, usado nas 2 colunas de fotos em 390 px) e a conta do `--calendar-cell`. O utilitário `link` do `main.css` dá o sublinhado dos links.
- `tokens.css` também alimenta o `design-system/brand/demo.html`.
- Modo escuro: a classe `.dark` no `<html>` troca as cores pelo bloco `dark` do `tokens.json` (fundos taupe 850 a 950, texto taupe 50 e 300, dourado 300 e 400 nos acentos, topo em gold 900). Sem escolha guardada, segue o sistema; o botão de sol e lua (no topo a partir de 1024 px, no menu abaixo disso) grava `tema` = `claro` ou `escuro` no `localStorage`, só essa preferência. Um script no `<head>` aplica a classe antes da primeira pintura. No escuro, as logos trocam pelas versões `-ouro`. As classes `dark:bg-input/*` que o shadcn traz nos campos saíram: o fundo do campo vem do token. O painel segue a mesma escolha e tem o mesmo botão no topo, ao lado de "Sair".
- Textos escondidos dos componentes importados vão em pt-BR (por exemplo, o Stepper anuncia "Etapa 1 de 4"). O botão de cada etapa tem número e nome ("1 Serviço"); no celular o nome fica só para leitor de tela, para o nome acessível conter o texto visível.
- Depois de todo `npx shadcn-vue@latest add`, confira se a CLI não recolocou o `@import` do Google Fonts no `main.css`.

### Páginas

| Página | Estrutura | Decisão |
|---|---|---|
| Início | Título à esquerda, bloco "Horários livres" à direita (no celular, um abaixo do outro) | A primeira tela já é a agenda: tocar num horário abre o agendamento com serviço, dia e hora preenchidos. Estrutura sorteada na rodada da impeccable (contrato em `.impeccable/surfaces/`). Mostra só os próximos 4 dias com vaga. Mais abaixo, "O que dizem as clientes" aparece só quando há avaliação aprovada. |
| Serviços | Lista por categoria (Alongamento, Esmaltação, Cuidados) | Valor e duração sempre à direita, na mesma posição; "Ver horários" em cada serviço. |
| Portfólio | Grade 4:5 com as fotos ativas de `portfolio_itens`, na ordem do painel, um trabalho por linha (fotos com o mesmo `trabalho`), em leque, com título (o trecho entre asteriscos sai em Fraunces itálica, `TituloTrabalho.vue`) e descrição. Sem nenhuma, a prévia com as fotos reais de `public/portfolio-previa`, sem aviso (decisão do dono em 19/12/2026) | Falha na leitura mostra "Tentar de novo". Sem filtros. O início mostra a capa dos 3 primeiros trabalhos. |
| Agendar | Assistente em 4 etapas (Serviço, Dia e horário, Seus dados, Revisão), com resumo lateral no desktop | Detalhado abaixo. |
| Meus agendamentos | Sem sessão: e-mail e senha. Com sessão: "Como foi seu atendimento?" (avaliação do atendimento concluído nos últimos 30 dias, quando há), "Próximos", "Cancelados" (só horários futuros desmarcados; o que já passou some da lista), "Meus dados" (nome, celular, promoções, senha) e "Excluir minha conta" | Fora dos buscadores (`noindex` próprio, que continua depois do go-live). Detalhes em [docs/superpowers/specs/2026-12-01-front-cliente-design.md](docs/superpowers/specs/2026-12-01-front-cliente-design.md). |
| Sobre | Apresentação e perguntas frequentes | Todo o texto é exemplo e está rotulado; nenhuma afirmação de experiência ou curso. |
| Contato | Endereço completo, canais e convite para ver os horários | Sem cartão de horários fixos: o link leva a `/agendar`. WhatsApp, Instagram, e-mail e endereço vêm da tabela `contato` (editável em `/painel/site`); enquanto a leitura não chega, valem os dados de `CONTATO_PADRAO` em `features/contato/lib/contato.ts`. As linhas ficam alinhadas, o Instagram tem ícone e o número leva ao WhatsApp (`wa.me`). E-mail vazio some da página. |
| Privacidade e Termos | Texto em largura de leitura, aviso "Rascunho" | Elementos do art. 9º da LGPD. |

### Painel da Rachel

| Página | O que faz |
|---|---|
| `/painel` | Agenda por dia e semana, em cartões com a situação em selo; muda a situação da reserva |
| `/painel/marcar` | Reserva feita pela Rachel, para cliente nova ou existente, com seletor de hora e preço editável |
| `/painel/servicos` | Cria, edita e desativa serviços; liga ou desliga "mostrar duração" |
| `/painel/horarios` | Faixas por data, cópia da semana anterior, aviso de reservas |
| `/painel/clientes` | Busca, histórico, edição e anonimização de ficha manual, redefinição de senha |
| `/painel/avaliacoes` | Lista as avaliações das clientes; "Publicar no site" e "Tirar do site". Só dá para publicar o que a cliente autorizou |
| `/painel/site` | Fotos do portfólio (adicionar, editar título, descrição, trabalho e visibilidade, subir e descer, excluir) e formulário de contato. O campo Trabalho junta a foto a outro trabalho (a foto nova herda título e descrição dele); no título, o trecho entre asteriscos vira destaque, com prévia no próprio campo |

Decisões (spec em [docs/superpowers/specs/2026-12-02-painel-rachel-design.md](docs/superpowers/specs/2026-12-02-painel-rachel-design.md)):

- Fica no mesmo site, para reaproveitar componentes, CSP, deploy e testes.
- Entrada com e-mail, senha e TOTP. O banco só aceita a administradora com `aal2` (segundo fator) e código digitado nos últimos 7 dias.
- Horários são faixas com data, semana a semana. Não há horário fixo.
- Redefinir senha: a senha provisória aparece uma vez; a função recusa conta de administradora.
- Navegação (`layouts/painel.vue`): o mesmo topo do site (pedido do dono em 19/12/2026), com o monograma e "Painel" à esquerda (o nome "Rachel Ferreira / Nail Designer" só a partir de 1536 px, por falta de espaço), as sete abas com ícone e o traço dourado a partir de 1024 px, o botão de tema e "Sair". Abaixo de 1024 px as abas e o tema vão para o menu lateral (`Sheet`), como no site; "Sair" fica sempre à vista. Substituiu a barra fixa embaixo no celular.
- Hora (`HoraCampo.vue`, em Marcar e em Horários): um popover com as 24 horas e, depois de escolhida a hora, os minutos de 5 em 5.
- Preço (`lib/reais.ts`, em Marcar e em Serviços): o campo aceita só números e monta o valor, então "18050" vira "R$ 180,50".
- Conclusão automática: a migração `20261206000200_` agenda no `pg_cron`, a cada 10 minutos, `private.concluir_atendimentos_passados()`. Ela troca `confirmado` por `concluido` quando o fim já passou, com `alterado_por` nulo e o motivo "atendimento concluído automaticamente". A Rachel ainda troca para "faltou". Em projeto hospedado, a extensão precisa estar habilitada.
- Avaliações: a cliente envia nota de 1 a 5, comentário de até 500 caracteres e a autorização de publicar (`enviar_feedback`, uma por atendimento concluído). Só vai ao site com autorização e aprovação da Rachel, e só com o primeiro nome. Ao anonimizar a conta, o comentário e o nome são limpos e a avaliação fica oculta.
- Portfólio: o recorte é feito no navegador, em 4:5, arrastando a foto e com zoom de 1 a 4. Sai em 960 × 1200 px, em WebP, ou em JPEG onde o navegador não gera WebP. A foto original não sobe. O bucket recusa o que passa de 1 MB ou não é WebP nem JPEG. Excluir uma foto apaga o arquivo antes da linha do banco, para ela não continuar acessível por endereço direto.

### Agendamento

- Só aparecem horários em que o serviço cabe inteiro na janela, com 15 min de intervalo entre atendimentos e 2 h de antecedência (RF-12; `frontend/app/features/agendamento/lib/agenda.ts`, com testes).
- Parâmetros da URL (`servico`, `data`, `hora`) só valem se baterem com o que a própria agenda gera (`frontend/app/features/agendamento/lib/parametros.ts`, com testes). Dados pessoais nunca vão para a URL nem para o armazenamento do navegador (testado no e2e).
- Base legal do agendamento: execução de contrato (LGPD, art. 7º, V). Por isso a caixa obrigatória diz "Li e aceito os termos de uso e estou ciente da política de privacidade", e não "aceito a política". Promoções: consentimento separado, opcional e desmarcado.
- "Continuar" nunca fica desativado: sem escolha, aparece uma mensagem dizendo o que falta. Ao trocar de etapa, o foco vai para o título da etapa.
- Calendário sem dias de outros meses: eles pareciam indisponíveis (ficam invisíveis). Ele abre no mês do primeiro dia com vaga: no fim do mês, abrir no mês atual deixava a cliente sem dia clicável.
- Horários do dia e o seletor de serviço da página inicial são `Toggle` soltos dentro de um grupo rotulado, e não um grupo de rádio horizontal: o grupo de rádio não quebra de linha e espremia os horários ("09:0 / 0"), e o `ToggleGroup` de seleção única deixa desmarcar o horário. Pílula com borda taupe; o marcado fica dourado com borda de 2 px (dentro da caixa, com `ring-inset`, para o botão não mudar de largura) e negrito.
- O calendário precisa de 7 × 44 px (308 px), e em 320 px só há 256 px dentro do cartão. A variável `--calendar-cell` do `main.css` encolhe o dia só quando falta espaço (`min(44px, (100vw − 68px) / 7)`); acima de uns 375 px ele continua com 44 px. O cartão do assistente usa padding de 16 px no celular e 24 px a partir de 768 px.
- Os dados da cliente ficam só na memória da página. O Vue Router grava a posição de rolagem de cada caminho no `sessionStorage`; isso não é dado pessoal, e o e2e confere que nome, e-mail e celular não vão ao armazenamento nem à URL.
- Páginas públicas são geradas estáticas. Os horários livres da home e do agendamento só são calculados no navegador, com o relógio de quem visita: o HTML gerado no build ficaria congelado no dia do build. O e2e "sem JavaScript" garante isso.
- O `body` tem `overflow-x: clip`, que **esconde** o excesso em vez de mostrá-lo. Por isso o teste de rolagem horizontal sozinho não basta: o e2e também mede a borda direita de cada elemento da página (320 e 390 px) e há testes só do passo de horários e do seletor de serviço da página inicial em 320 px.

### Verificação

Dentro de `frontend/`:

- `npm test`: testes de unidade (agenda, tradução de erros, horários, validação, parâmetros, lista de agendamentos, CSP, função `excluir-conta`, `cn`, servidor dos e2e, regras de movimento e de classes do Tailwind coladas). A contagem por arquivo está em [frontend/tests/README.md](frontend/tests/README.md).
- `npm run test:e2e`: precisa do Supabase local (ver "Como rodar tudo no computador"). Gera o site e roda os testes no celular e no desktop. As 9 páginas passam pelo axe (WCAG 2.0, 2.1 e 2.2 A/AA) sem violações, sem rolagem horizontal em 320 e 390 px, sem requisição a terceiros e sem erro no console (pega hidratação quebrada e bloqueio da CSP). Os outros testes cobrem o 404, o fluxo completo de agendamento contra o banco, cadastro e login, "Meus agendamentos", "Meus dados", a exclusão de conta pela função real, as falhas de rede, a URL inválida e a home sem JavaScript.
- `npm run check:contrast`: 56 pares em cada modo (claro e escuro), 112 no total, todos AA.

Os números de testes não estão mais aqui: mudam a cada fatia, e o `frontend/tests/README.md` os conta por arquivo. O `check:contrast` foi conferido rodando o comando em 29/11/2026.

