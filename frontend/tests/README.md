# Guia dos testes

Registro do que cada teste garante. Os testes de unidade (testam uma função isolada, sem navegador e sem banco) rodam com `npm test`; os testes no navegador (Playwright) e os do banco (pgTAP) têm seções próprias mais abaixo.

As contagens deste arquivo foram feitas lendo os arquivos de teste em 05/12/2026 (cada `it`, mais uma linha por item de `it.each`; cada `test`, mais um por item dos laços que geram testes). Não são a saída de uma execução. Se um número destoar do que o `npm test` mostra, vale o `npm test`.

## Como rodar

Dentro de `frontend/`:

```
npm test
```

São 249 testes de unidade em 23 arquivos, todos em `vitest`:

| Arquivo | Testes |
|---|---|
| `app/features/agendamento/lib/agenda.test.ts` | 3 |
| `app/features/agendamento/lib/erros.test.ts` | 59 |
| `app/features/agendamento/lib/horarios.test.ts` | 3 |
| `app/features/agendamento/lib/parametros.test.ts` | 6 |
| `app/features/agendamento/lib/servicos.test.ts` | 5 |
| `app/features/agendamento/lib/validacao.test.ts` | 23 |
| `app/features/conta/lib/agendamentos.test.ts` | 19 |
| `app/features/painel/lib/agenda.test.ts` | 3 |
| `app/features/painel/lib/faixas.test.ts` | 9 |
| `app/features/painel/lib/marcar.test.ts` | 15 |
| `app/features/painel/lib/reais.test.ts` | 21 |
| `app/features/painel/lib/semana.test.ts` | 12 |
| `app/features/painel/lib/servicos.test.ts` | 5 |
| `app/features/painel/lib/sessao.test.ts` | 6 |
| `app/lib/utils.test.ts` | 2 |
| `tests/classes.test.ts` | 3 |
| `tests/csp.test.ts` | 6 |
| `tests/e2e/servidor.test.ts` | 5 |
| `tests/e2e/totp.test.ts` | 4 |
| `tests/excluir-conta.test.ts` | 12 |
| `tests/movimento.test.ts` | 4 |
| `tests/redefinir-senha.test.ts` | 21 |
| `tests/sessao-painel.test.ts` | 3 |

## Painel e funções novas

- `painel/lib`: agrupar a agenda pelo dia de São Paulo e marcar o que é novo; copiar faixas entre semanas, semanas vazias, horizonte e reservas fora de faixa; busca de cliente (nome, celular e número colado com 55) e hora válida; reais para centavos; semana de domingo a sábado; endereço curto do serviço; validade de 7 dias da sessão.
- `totp.test.ts`: o gerador de código dos e2e bate com os vetores da RFC 6238.
- `redefinir-senha.test.ts`: o handler da função com dependências falsas.
- `sessao-painel.test.ts`: o que vai para o aparelho ao concluir a entrada no painel e o que é apagado antes de uma entrada nova.

## agenda.test.ts (3 testes)

Formatação

- Preço: mostra "R$ 180" sem centavos, "R$ 162,50" com centavos e "R$ 1.234,56" com milhar.
- Duração: 150 minutos vira "2 h 30", 60 vira "1 h", 45 vira "45 min".
- Data curta: "2026-12-01" vira "ter, 01/12".

## parametros.test.ts (6 testes)

`resolverInicial` decide onde o assistente de agendamento abre, a partir do endereço da página (`?servico=...&data=...&hora=...`). Qualquer pessoa pode digitar outra coisa ali, então só vale o que os serviços e horários lidos do banco confirmam.

- Ignora serviço que não existe e volta ao primeiro passo.
- Com só o serviço, vai para a escolha de horário.
- Ignora data sem horário livre.
- Quando serviço, dia e hora estão livres, pula direto para o passo dos dados da cliente.
- Ignora hora que não está livre, mas guarda o dia.
- Ignora lixo em qualquer parâmetro (`<script>`, `__proto__`, texto de 5.000 caracteres).

## validacao.test.ts (23 testes)

- `validarDados`: aceita dados completos; para cada campo errado devolve uma mensagem que diz como corrigir (nome, e-mail com exemplo, celular com DDD, aceite da política de privacidade); aceita celular com +55 e telefone fixo com DDD.
- `validarNomeCelular`: aceita nome e celular com DDD; recusa nome de 1 letra e celular sem DDD.
- `validarSenha`: exige de 8 a 72 caracteres.
- `normalizarEmail`: tira espaços e põe em minúsculas.
- `validarEntrada`: aceita e-mail válido com senha preenchida; recusa e-mail inválido e senha vazia.
- `primeiroNome`: pega a primeira palavra do nome; pula emoji e símbolos no começo; devolve vazio quando não há letra; limita nomes muito longos a 20 caracteres, com reticências.

## erros.test.ts (59 testes)

`traduzirErro` transforma o erro que chega do Supabase (Auth, banco ou rede) em um código e uma mensagem em português.

- 22 casos de tabela: credenciais erradas, e-mail já cadastrado, senha fraca, limite de tentativas (com o código e só com o status 429), senha igual à atual, sessão expirada (`session_not_found`, `bad_jwt`, `Auth session missing!`, `NAO_AUTENTICADA`, `PGRST301`, `PGRST303`), os erros do banco (`DADOS_INCOMPLETOS`, `ACEITE_PENDENTE`, `SERVICO_INDISPONIVEL`, `LIMITE_AGENDAMENTOS`, `HORARIO_INDISPONIVEL`, `NOME_INVALIDO`, `CELULAR_INVALIDO`), `EXCLUSAO_FALHOU` e falta de conexão (`TypeError` e a mesma mensagem como texto).
- O erro de cadastro sem sessão lançado por `useSessao` mantém o código `CADASTRO_INDISPONIVEL`.
- Erro desconhecido usa o `details` do banco quando há e, sem ele, a mensagem genérica.
- Também: falhas de rede de vários navegadores, `details` nunca exibido fora do `P0001`, violações de serviço e de faixa, código do segundo fator e erros das ações da administradora.

## horarios.test.ts (3 testes)

`agruparPorDia` organiza a lista de horários que o banco devolve.

- Agrupa por dia e ordena dias e horas.
- Lista vazia devolve mapa vazio.
- Mantém a data como veio, sem deslocamento de fuso.

## agendamentos.test.ts (19 testes)

Em `app/features/conta/lib/`, para a página `/meus-agendamentos`.

- `formatarInicio` mostra dia da semana, data e hora em São Paulo, inclusive quando o dia vira no fuso de São Paulo (2 testes).
- `separar` põe os futuros do mais próximo ao mais distante e os passados do mais recente ao mais antigo; o instante exato do início conta como futuro; futuro `cancelado`, `recusado` ou `reagendado` vai para o histórico; futuro `confirmado` ou `reagendamento_pendente` fica em próximos; lista vazia (1 + 1 + 3 + 2 + 1 = 8 testes).
- `rotuloStatus` traduz os 7 status e devolve o texto de um status desconhecido como veio (8 testes).
- `mapearAgendamento` converte os nomes do banco (1 teste).

## csp.test.ts (6 testes)

`aplicarCsp` (`frontend/scripts/aplicar-csp.mjs`) coloca a origem do Supabase no `connect-src` do `_headers`.

- Troca o marcador pela origem; com a URL vazia, o `connect-src` fica só `'self'`.
- Aceita o ambiente local (`http://127.0.0.1`).
- Recusa `http` fora do local e esquemas perigosos.
- Recusa host com caractere que injeta diretiva, coringa ou substituição (`;`, `$&`, `*`, `,`).
- Só a origem entra (o caminho da URL não).

## servicos.test.ts (5 testes)

`mapearServico` e `buscarPorSlug` traduzem a linha da tabela `servicos` para o que o site usa.

- Converte `nome_curto`, `duracao_min`, `preco_centavos` e `categorias_servico.nome` para `nomeCurto`, `duracaoMin`, `preco` (centavos) e `categoria`.
- Categoria ausente vira texto vazio.
- `buscarPorSlug` acha `gel` e devolve `undefined` para slug inexistente, `null` e `undefined`.

## utils.test.ts (2 testes)

`cn` junta classes e, quando duas do Tailwind brigam, fica com a última.

- Mantém os tamanhos de texto dos tokens (`text-label`, `text-supporting`) junto de uma cor de texto, sem confundir os dois.
- Entre dois tamanhos de texto, vence o último, como nos tamanhos do próprio Tailwind.

## movimento.test.ts (4 testes)

Lê o código-fonte de `frontend/app/` e barra o que as skills de animação tratam como erro.

- O verificador reconhece cada violação (`transition: all`, `ease-in`, `scale(0)` e animação em loop sem `motion-reduce:animate-none`) e aceita `ease-in-out`, `scale-97` e o loop com `motion-reduce`.
- Nenhum arquivo de `app/` (páginas, componentes, `components/ui`, CSS) tem essas violações.
- O `main.css` trata `prefers-reduced-motion`.

## classes.test.ts (3 testes)

Duas classes do Tailwind coladas (`min-w-0has-[>svg]`) viram uma classe que não existe, e o estilo some sem erro nenhum. Foi o que aconteceu no `Alert`.

- O verificador reconhece classes coladas (variante logo depois de dígito ou `]`).
- Aceita variantes bem separadas, inclusive `group-has-[...]` e `data-[...]`.
- Nenhum arquivo de `app/` tem classe colada.

## Outras checagens

Não são testes de código, mas também falham quando algo está errado. Rode dentro de `frontend/`:

- `npm run check:contrast`: confere 56 pares de cor no contraste AA.
- `npm run check:tokens`: procura cor (hex) ou px soltos em `app/pages`, `layouts`, `components` inteira (inclusive `components/ui`, o código do shadcn-vue), `features`, `data`, `composables`, `app.vue` e `error.vue` (`scripts/check-tokens.mjs`). Os dois arquivos soltos vão por uma pasta temporária, porque o validador só aceita pasta.

## Testes no navegador (Playwright)

Abrem o site de verdade em um navegador. Rode dentro de `frontend/`:

```
npm run test:e2e
```

O comando gera o site (`npm run generate`) e o serve em `http://127.0.0.1:3100` com os cabeçalhos de `public/_headers`. Localmente usa o Edge instalado; no CI usa o Chromium (`npx playwright install chromium`). Cada teste roda em dois aparelhos: celular (Pixel 7) e desktop.

Os serviços vêm do banco no navegador, então os e2e precisam do Supabase local no ar, com os dados de exemplo. Antes do primeiro `npm run test:e2e` (Docker ligado), dentro de `frontend/`:

```
npm run db:start -- -x storage-api,imgproxy,mailpit,studio,postgres-meta,logflare,vector,supavisor
npm run db:reset
npm run db:env
npm run test:e2e
```

`db:env` grava `frontend/.env` (fora do git) com a URL e a chave pública do banco local; o Playwright o lê e passa ao `generate`. Sem o banco, as telas de serviço mostram o erro "Tentar de novo" e os testes falham. Os testes rodam um de cada vez (`workers: 1`) porque agendamentos reais ocupam horários do mesmo banco. Se um teste criar agendamentos, `npm run db:reset` devolve o banco ao estado inicial.

O `edge-runtime` fica ligado de propósito: ele serve as Edge Functions `excluir-conta` e `redefinir-senha` (`supabase/functions/`) em `<URL>/functions/v1/<nome>`, e os e2e as chamam de verdade. O `supabase start` já a serve sozinho (não precisa de `supabase functions serve`); a declaração está em `supabase/config.jsonc` (`verify_jwt: false`, porque a função confere o token por conta própria e o preflight do navegador não leva `Authorization`). Mudou o código da função com o banco no ar: o runtime recarrega no próximo pedido.

No CI, o job `verificar` (`.github/workflows/ci.yml`) sobe o mesmo banco com `db:start`, `db:reset` e `db:env`, roda `npm run db:cadastro` e chama as duas funções uma vez com `curl` para aquecê-las (a primeira chamada baixa o `supabase-js` e atrasaria o primeiro e2e de exclusão), e só então roda `npm run test:e2e`.

Os 6 arquivos `*.spec.ts` somam 115 testes, que o Playwright roda em celular e desktop: 230 execuções, 2 delas puladas (o menu só existe no celular, e o resumo lateral só no desktop). Os testes de `agendar.spec.ts` criam agendamentos de verdade e ocupam horários: o primeiro horário livre é lido na hora, e a suíte inteira roda duas vezes seguidas (cada rodada ocupa umas 30 h da agenda de exemplo). Se os horários acabarem, rode `npm run db:reset` antes dos e2e. Cada rodada também cria dezenas de contas; o limite local de cadastros é de 200 a cada 5 minutos por IP.

| Arquivo | Testes |
|---|---|
| `site.spec.ts` | 28 |
| `agendar.spec.ts` | 6 |
| `conta.spec.ts` | 11 |
| `area.spec.ts` | 24 |
| `leitura.spec.ts` | 10 |
| `painel.spec.ts` | 36 |

## painel.spec.ts (36 testes)

Contra o banco e as funções locais. A conta de administradora é criada pelo próprio teste, e o código TOTP é calculado em `tests/e2e/totp.ts`.

- Entrada (6): ativação do TOTP, código errado, sessão de 8 dias, cliente comum barrada, nada guardado antes do código, "Sair".
- Agenda (7) e marcar horário (6): situação e falha ao mudá-la, motivo do cancelamento, selo "Nova" (inclusive depois de recarregar), troca de semana, cliente nova ou existente, preço, horário ocupado, falta só do dia e releitura dos serviços.
- Serviços (5) e horários (3): efeito no site, validação, faixa sobreposta, semana passada, cópia e aviso de reserva.
- Clientes (9): busca, edição, anonimização, redefinição de senha (inclusive recusa para administradora) e limite de 1000 linhas.

### Outros comandos de apoio

- `npm run db:cadastro` (`supabase/tests/auth/cadastro-senha.mjs`): 5 casos contra a API do Supabase local, sem navegador: o cadastro por e-mail e senha devolve sessão e e-mail já confirmado, e a conta consegue agendar sem confirmar e-mail (casos 1 e 2); e-mail repetido dá 422 `user_already_exists` (caso 3), senha de 7 caracteres dá 422 `weak_password` (caso 4) e senha errada no login dá 400 `invalid_credentials` (caso 5). Apaga no fim o que criou. Precisa do banco no ar e com o seed. Só roda contra o Supabase local.
- `npm run db:restaurar-teste`: prova que o backup restaura (ver "Restauração do backup", abaixo). Apaga o banco local e termina com `npm run db:reset`.

## site.spec.ts (28 testes)

Para cada um dos 9 caminhos (`/`, `/servicos`, `/portfolio`, `/agendar`, `/sobre`, `/contato`, `/meus-agendamentos`, `/privacidade`, `/termos`), um teste confere:

- Há um único `h1`.
- O axe não acha violação das regras WCAG 2.2 AA.
- Não há rolagem horizontal em 320 e 390 px.
- Nenhum elemento de `main` passa da borda da tela em 320 e 390 px.
- Nenhuma requisição vai a um endereço de terceiros.
- Nenhum erro no console nem erro de página (pega hidratação quebrada e bloqueio da CSP).

Os outros 9 testes:

- Rota inexistente responde 404 com a página de erro e o layout.
- Agendamento a partir de um horário da página inicial: o fluxo inteiro até a tela "Pronto, Ana." (agora com o agendamento criado no banco e sem selo de demonstração), com erros de campo e resumo com o preço. Confere que nenhum dado digitado vai para `localStorage`, `sessionStorage` nem para a URL. O armazenamento não precisa estar vazio: o Vue Router grava posições de rolagem no `sessionStorage` (só caminhos de página).
- Trocar de serviço desmarca o horário e dia sem vaga não pode ser escolhido: escolhe dia e horário; procura um dia desativado de hoje em diante no mês atual e, se não houver, no seguinte (falha se não achar nenhum); confere que ele tem `aria-disabled="true"` e que clicar nele não o marca nem desfaz o horário escolhido. Depois volta, troca o serviço, confere que nenhum horário continua marcado e que "Continuar" mostra o alerta "Escolha o dia e o horário para continuar.", ou seja, o horário saiu do estado e não só da tela.
- Parâmetros de URL inválidos são ignorados: serviço, data e hora estranhos voltam ao primeiro passo, e continuar sem serviço mostra o alerta.
- Passo de horários em 320 px: o calendário cabe na tela, cada horário ocupa uma linha só (48 px de altura) e o horário escolhido fica marcado.
- Seletor de serviço da página inicial em 320 px: os botões não quebram palavras, trocar o serviço atualiza o resumo e tocar no marcado não o desmarca.
- Sem JavaScript, a página inicial não traz horários do dia em que o site foi gerado: o título "Horários livres" aparece, mas nenhum link "Agendar ... em ...". Garante que os horários só são calculados no navegador, com o relógio de quem visita.
- Sem JavaScript, a página 404 chega com o conteúdo no HTML: status 404, o título "Página não encontrada" e o link "Ir para o início" dentro de `main`.
- Confirmação com zoom de 200% e nome começando com emoji: em 320 px, com a letra em 200%, o fluxo chega a "Pronto, Ana." (o emoji do nome não entra no cumprimento) e não há rolagem horizontal.

Movimento (6 testes, ver DESIGN.md › Movimento). O teste registra o `animationstart` de cada entrada, com a duração e as propriedades animadas:

- Trocar de etapa anima só `opacity` e `transform`, em 250 ms, e nada anima ao abrir a página nem ao escolher dia e horário.
- O botão tem transição sem `all` (inclui `scale`) e, pressionado, encolhe para 0,97. O mouse do Playwright não rola a página, então o teste traz o botão para a tela antes de pressioná-lo.
- Com movimento reduzido, a entrada vira `entrada-suave`: só `opacity`, em 150 ms.
- Com movimento reduzido, pressionar o botão não o encolhe (`scale: 1`).
- Menu do celular: a folha anima em 250 ms e desliza; com movimento reduzido, só faz fade. Este teste só roda no projeto `celular`, porque o botão "Menu" não existe no desktop.
- O cartão Resumo entra com a mesma animação da etapa, uma vez, quando aparece (da etapa 1 para a 2 ele não anima de novo). Só roda no projeto `desktop`, a partir de 1024 px.

Marcação (1 teste):

- Rádio e caixa marcados mudam de cor. O Reka só emite `data-state=checked`; classes `data-checked:` nunca casavam e o controle marcado ficava branco.

Textos (3 testes):

- Em `/` e em `/agendar` (2 testes), o rodapé não diz que o site é uma demonstração nem que "nada do que você preenche é enviado".
- `/privacidade` informa a retenção (24 meses e 30 dias de cópias de segurança), e `/termos` não fala de cupom, nem de "aguardando a aprovação", nem de "pelo site".

## agendar.spec.ts (6 testes)

Confirmação de verdade, contra o banco local. Os dados são conferidos pela API (`meus_agendamentos`) com o token da própria conta.

- Fluxo completo (serviço, horário, cadastro, revisão, confirmar): mostra "Pronto, Ana.", o serviço, o horário, o endereço, "Guarde este horário: não enviamos e-mail de confirmação." e os links "Ver meus agendamentos" e "Voltar ao início"; o banco tem uma linha com o serviço e o horário escolhidos. O link "Ver meus agendamentos" aponta para `/meus-agendamentos`.
- Disputa: outra conta (criada pela API) reserva o mesmo horário antes da confirmação; aparece "Esse horário acabou de ser ocupado. Escolha outro.", a tela volta aos horários, esse horário some da lista e escolher outro e confirmar funciona.
- Duplo clique em "Confirmar" (com a resposta atrasada): `aria-busy` fica ligado, só uma requisição sai e o banco tem um agendamento.
- Quarta reserva: com 3 horários já marcados pela API, entrar pela aba "Já tenho conta" e confirmar mostra a mensagem do limite, mantém a revisão e o botão volta a ficar disponível.
- Sem conexão (`**/rpc/criar_agendamento` abortada): mostra "Sem conexão com o servidor…"; ao liberar a rota, o mesmo botão confirma e a tela diz só "Pronto." (quem entra pela conta não informa o nome).
- Sessão expirada (`NAO_AUTENTICADA` simulada): volta para "Seus dados" com "Sua sessão expirou. Entre de novo.", o formulário pede a entrada e não há "Confirmar" nem "Continuar".

## conta.spec.ts (11 testes)

A etapa "Seus dados" do assistente, contra o Supabase local (cadastro e login por e-mail e senha).

- Cadastro novo avança para a revisão.
- Nome e celular não vão para os metadados da conta, só para a ficha; se a ficha não grava, não fica sessão e a tela diz o que fazer.
- E-mail já cadastrado avisa, e a aba "Já tenho conta" entra com a senha certa.
- Senha errada mostra a mensagem única de login.
- E-mail com espaços e maiúsculas entra igual ao e-mail normal.
- Recarregar volta ao passo 1 e pede e-mail e senha; nada fica no navegador.
- Com sessão aberta, a etapa mostra o e-mail, e "Sair" limpa os dados e mantém serviço e horário.
- Campos inválidos mostram o erro e levam o foco ao primeiro.
- Sem conexão com o Auth, mostra a mensagem de falta de conexão.
- A etapa é acessível (axe) nas duas abas, com erros à mostra.

## area.spec.ts: "Meus agendamentos" (11 testes)

A página `/meus-agendamentos` (lista), contra o banco local.

- Sem sessão pede e-mail e senha; entrar mostra o agendamento em "Próximos".
- Horário futuro cancelado vai para o histórico, com o status legível, e "Próximos" fica vazio.
- Conta sem agendamento vê o texto de lista vazia, com link para agendar.
- Uma conta não vê o agendamento de outra, nem no mesmo computador depois de "Sair".
- Indo de `/agendar` pelo menu, sem recarregar, a sessão continua; recarregar pede a senha.
- "Sair" não depende da rede, e uma resposta atrasada de quem saiu não desloga a conta seguinte.
- Sessão expirada ao carregar a lista volta ao formulário com a mensagem.
- Falha ao carregar a lista mostra o erro, e "Tentar de novo" recarrega.
- A página é acessível (axe) sem sessão e com a lista.
- Na navegação larga, o link novo cabe numa linha, marca a página atual e não gera rolagem.

## area.spec.ts: "Meus dados" (9 testes)

- Editar nome e celular persiste ao recarregar e entrar de novo.
- Nome inválido mostra a mensagem no campo, foca nele e não envia.
- Desligar e ligar as promoções diz o estado em texto e grava duas linhas novas.
- Ligar, desligar e ligar de novo: ao entrar em outra página, o estado carregado é o da última linha.
- Alterar a senha: a nova entra e a antiga falha.
- "Baixar meus dados" entrega um `.json` com a conta e sem agendamentos de outra.
- Sessão que expira ao salvar volta ao formulário com a mensagem.
- Resposta atrasada de uma conta não desloga nem preenche a conta seguinte.
- A página com "Meus dados" é acessível (axe).

## excluir-conta.test.ts (12 testes)

Testam `supabase/functions/excluir-conta/handler.ts` com dependências falsas (o handler só usa APIs web padrão, por isso roda no vitest).

- `OPTIONS` responde 204 com os cabeçalhos de CORS e não chama nada; `GET`, `PUT` e `DELETE` respondem 405.
- Sem cabeçalho `Authorization`, sem `Bearer` ou com `Bearer` vazio: 401 e nenhuma dependência é chamada; token inválido: 401, só a autenticação roda; autenticação que falha: 401, nada é apagado.
- Sucesso: 200 `{ok: true}` e `apagarUsuario` com o id do token (um id no corpo ou na URL é ignorado); não há `anonimizar`: o gatilho do banco anonimiza a ficha ao apagar o usuário.
- Falha em `apagarUsuario`: 500 com o marcador fixo no log, sem texto do erro nem id na resposta; uma segunda chamada com o mesmo token chega de novo a `apagarUsuario` (a exclusão pode ser repetida).

## area.spec.ts: "Excluir conta" (4 testes)

Contra a função real (ver o `edge-runtime` acima).

- Excluir pela tela: o aviso (dados apagados, horários futuros cancelados, sem desfazer) recebe o foco e passa no axe; ao confirmar aparece "Conta excluída." na tela de entrada; no banco o usuário sumiu, o agendamento futuro está `cancelado` e a ficha ficou sem nome, e-mail, celular e `user_id`; entrar com a mesma senha dá "E-mail ou senha incorretos." (tela e API: `invalid_credentials`); outra conta, com agendamento, segue intacta.
- "Cancelar" fecha o aviso, devolve o foco ao botão, não chama a função e a conta continua igual.
- Token falso, ausente ou a chave anon (que não é de uma pessoa): a função responde 401 `{ok: false}`; `GET` dá 405, `OPTIONS` dá 204; nada muda no banco.
- Erro 500 e falha de rede: mensagem na tela, sessão mantida, botão volta a funcionar; clique duplo manda um pedido só.

## leitura.spec.ts (10 testes)

Há um teste de leitura pendurada (o esqueleto vira "Tentar de novo") e um das cores do dia de hoje desativado no calendário. Além deles e dos quatro casos abaixo, quatro testes cobrem os horários: falha de rede na etapa de horários mostra "Tentar de novo" e, ao tentar, o calendário; link com horário e falha de rede mostra o erro (não esqueleto) e, ao tentar, abre nos dados; link com serviço, dia e horário reais abre direto nos dados; sem nenhum horário livre, aparece o aviso com o link do WhatsApp.

- Serviços com a rede falhando: com a rota `**/rest/v1/servicos*` abortada, `/servicos` mostra "Tentar de novo" (sem esqueleto eterno); depois de liberar a rota e clicar, aparecem as categorias e os serviços. O `supabase-js` repete a leitura que falha na rede, então o erro leva alguns segundos para aparecer.
- Serviços vazios (`[]` em `**/rest/v1/servicos*`): início, `/servicos` e `/agendar` mostram "Nenhum serviço disponível no momento." com o link do WhatsApp e nenhum esqueleto.
- Contato: sem cartão de horários fixos, com o link "Ver horários livres" para `/agendar`.
- Duração escondida (`mostrar_duracao = false`): `/servicos`, início, resumo e "Pronto" não mostram a duração do serviço; outro serviço continua mostrando.

## servidor.test.ts (5 testes)

Testam o servidor dos e2e (`tests/e2e/servidor.mjs`).

- Serve a página inicial com os cabeçalhos do `_headers`.
- Resolve `/sobre` para `sobre/index.html`.
- Responde 404 com o `404.html` (e os cabeçalhos) para rota inexistente.
- Não entrega arquivo fora da pasta (`/../`, `%2e%2e` e `..%5c`).
- Lê só o bloco `/*` do `_headers` e traz os 5 cabeçalhos esperados.

## Restauração do backup (`npm run db:restaurar-teste`)

Script `supabase/backup/restaurar-teste.mjs`, dentro de `frontend/`, com o Supabase local no ar e o banco com os dados de exemplo (ele procura o serviço `gel`). Não é um teste do `vitest` nem do Playwright: é um script que termina com erro se algo falhar. Roda só contra o banco local (confere que a URL é `127.0.0.1`) e apaga esse banco no meio do caminho. Termina com `npm run db:reset`.

1. Cria uma conta com promoções aceitas e um agendamento, pela API.
2. Gera o dump com o mesmo `supabase/backup/dump.sh` do workflow de backup, dentro do container do banco (que traz o cliente do Postgres 17).
3. Recria o banco só com as migrações (`db reset --no-seed`) e confere que a ficha sumiu.
4. Restaura com o `supabase/backup/restaurar.sh`, como `supabase_admin`.
5. Confere que ficha, agendamento e consentimentos voltaram iguais e sem duplicar, e que o login com a mesma senha funciona (mesmo `user_id`).

Como restaurar uma cópia de verdade: [docs/ops/backup.md](../../docs/ops/backup.md).

## Banco (pgTAP)

Testes do banco Supabase local: 10 arquivos pgTAP em `supabase/tests/` (628 testes) e um script de concorrência. Precisam do Docker Desktop e do banco no ar (`npm run db:start`). Rode dentro de `frontend/`:

- `npm run db:test`: recria o banco, aplica as migrações e roda os 10 arquivos duas vezes, com o fuso do banco em UTC e em `Pacific/Kiritimati`. Para rodar só um arquivo: `npm run db:test -- ../supabase/tests/<arquivo>.sql`.
- `npm run db:concorrencia`: a corrida entre sessões (seção no fim).
- `npm run db:reset`: recria o banco com os dados de exemplo de `supabase/seed.sql` (6 serviços, 3 categorias, faixas para os próximos 35 dias), para desenvolver o site. `npm run db:reset:vazio`: recria sem o seed.

O `db:test` sempre recria o banco **sem** o seed: cada arquivo cria o próprio catálogo e faixas, e o seed colidiria com eles (por exemplo, faixas que se sobrepõem). Por isso o `db:concorrencia` também exige a tabela de faixas sem as do seed: rode `npm run db:reset:vazio` ou `npm run db:test` antes. O schema `testes` (`supabase/helpers-teste.sql`) é reaplicado depois de cada reset e só existe no banco local.

No CI, o job `banco` (`.github/workflows/ci.yml`) sobe só o Postgres e o Auth e roda os dois comandos; não é verificação obrigatória da `main`.

### 000_ambiente.sql (2 testes)

- O pgTAP roda no Supabase local e o schema dos helpers (`testes`) existe.

### 010_estrutura.sql (9 testes)

- O schema `private` existe e `anon` não tem `CREATE` nele (o `USAGE` vem na migração de horários, para `anon` e `authenticated`, e na do cliente, para `service_role`).
- A extensão `btree_gist` está instalada.
- Existem os tipos `status_agendamento` (com os 7 status, na ordem do ciclo), `origem_agendamento`, `origem_cliente` e `tipo_consentimento`.
- `private.hoje()` devolve a data de São Paulo, qualquer que seja o fuso da sessão.

### 020_cadastro_e_agenda.sql (50 testes)

- As 9 tabelas do núcleo têm as colunas do dicionário de dados (sem as de cupom), RLS ligada e nenhuma política valendo para `PUBLIC`; `anon` não lê nem insere em `agendamentos`, `authenticated` não insere nem altera, e `service_role` lê.
- `configuracoes` tem a linha única, com moderação prévia de feedback ligada e versão `rascunho-2026-11-28`, e não aceita `id = false`.
- Agenda: `grupo_id`, `fim` e `fim_com_intervalo` saem do trigger; dois confirmados sobrepostos (grupos diferentes) dão `23P01`; encostar na folga de 15 min é permitido; o reagendamento pendente do mesmo grupo pode sobrepor o original; dois confirmados no mesmo grupo dão `23505`; pendente sem original e desconto maior que o preço são barrados.
- Faixas: sobrepostas no mesmo dia dão `23P01`; pausa de almoço (duas faixas) passa. `mostrar_duracao` nasce `true`.
- Celular com 9 dígitos ou com `+55` é barrado na tabela.
- Cadastro (`ao_criar_usuario`): cria a ficha com origem `cadastro`; normaliza nome e celular; `aceite_termos` grava termos e privacidade com a versão vigente e `aceite_promocoes` grava só as promoções; metadados hostis (`admin`, `role`, nome curto, celular inválido) não derrubam o cadastro nem criam admin; login anônimo não gera ficha.
- `ao_atualizar_email` copia o e-mail só depois de confirmado; apagar a conta no Auth anonimiza a ficha e cancela os agendamentos futuros dela com o motivo "conta excluída" no histórico, sem tocar nos passados (`clientes_desvinculado`).
- `historico_status` registra a criação e cada mudança de status, com o motivo de `app.motivo_status`; `atualizado_em` é carimbado a cada update (o teste parte de um valor antigo e confere `= now()`).

### 030_horarios.sql (40 testes)

Os horários vêm de `faixas_atendimento`; onde abaixo se lê "janela" ou "expediente", é a faixa da data.

Cobre `public.horarios_disponiveis`, com a data de cada caso calculada a partir de hoje (nada de data fixa). Portado de `horariosLivres` e `proximosDias` do `agenda.test.ts`, com duas diferenças de propósito: a antecedência mínima é um instante (agora + antecedência), valendo também de um dia para o outro, e o horizonte é de dias corridos contando hoje.

- Só oferece horário em que o serviço cabe inteiro na janela; respeita reservas e o intervalo de 15 min dos dois lados; ignora reservas de outros dias; dia sem expediente fica vazio.
- Antecedência: corte no mesmo dia e corte que passa para o dia seguinte (o dia anterior fica sem horário).
- Lista os próximos dias com horário a partir de uma data (terça, quarta, sábado).
- Bloqueio tira só a faixa tocada; bloqueio de dia inteiro esvazia o dia; bloqueio já terminado ou que começa depois do horizonte não muda nada; bloqueio que atravessa a meia-noite do último dia ainda tira os horários desse dia.
- Cancelado, faltou, recusado e reagendado não ocupam a agenda; concluído e reagendamento pendente ocupam.
- Serviço inativo ou inexistente devolve 0 linhas.
- Horizonte: `ultimo_dia_aberto` conta dias corridos com hoje; `p_ate` além dele e `p_de` no passado são cortados; intervalo invertido ou todo fora do horizonte devolve 0 linhas.
- A hora vem como `HH:MM` e `inicio` é o instante da hora local de São Paulo; a lista é idêntica com a sessão em UTC e em Pacific/Kiritimati.
- Privilégios: `anon` e `authenticated` executam só o envelope público (que é `SECURITY INVOKER`); `slots_livres` e `ultimo_dia_aberto` não são executáveis por eles e ninguém tem `CREATE` em `private`; como `anon` e como `authenticated` a lista sai, mas a função interna dá "permissão negada", `anon` não lê `agendamentos` e `authenticated` sem ficha lê 0 linhas; o retorno é só `data`, `hora` e `inicio`.

### 040_agendar.sql (36 testes)

Cobre `public.criar_agendamento(servico, data, hora)`, sempre com datas calculadas a partir de hoje. Cada erro é `P0001`, com o código na `message` e a frase para a cliente no `detail`, e os dois são conferidos por inteiro.

- Os passos valem na ordem: `NAO_AUTENTICADA` (JWT sem `sub`, sessão anônima e conta banida no Auth com ficha e aceite completos: nenhum agendamento nasce), `DADOS_INCOMPLETOS` (sem celular e sem ficha), `EMAIL_NAO_CONFIRMADO`, `ACEITE_PENDENTE` (nunca aceitou, termos antigos, privacidade antiga), `SERVICO_INDISPONIVEL` (inativo e inexistente), `LIMITE_AGENDAMENTOS` (o `N` do detalhe vem de `max_agendamentos_futuros`; o limite vem antes do horário) e `HORARIO_INDISPONIVEL`.
- `HORARIO_INDISPONIVEL` também cobre hora com segundos, fora da grade de 30 min, fora do expediente, data no passado e data além do horizonte; uma segunda pessoa não leva o horário já reservado nem um que o sobreponha; cancelar o agendamento libera o horário.
- Sucesso: nasce `confirmado`, origem `site`, com preço, duração, intervalo e prazo de 48 h copiados; o instante é a hora local de São Paulo e `criado_por` é quem chamou. Mudar o preço do serviço depois não muda o agendamento feito.
- `grupo_id` não muda em `UPDATE` (migração `0650`).
- Privilégios: só `authenticated` executa `criar_agendamento` (envelope `SECURITY INVOKER` e função em `private`) e `meu_cliente_id`; `anon` recebe `42501`. `meu_cliente_id` devolve a ficha de quem chama.
- Os helpers `testes.*` são executáveis por `anon` e `authenticated`, então `testes.voltar()` funciona com o papel trocado.

### 050_cliente_lgpd.sql (90 testes)

Cobre `aceitar_termos_vigentes`, `definir_consentimento_promocoes`, `atualizar_meus_dados`, `exportar_meus_dados` e `anonimizar_conta`. Erros de negócio são `P0001`, com `message` e `detail` conferidos por inteiro.

- Sem sessão (JWT sem `sub` ou login anônimo), as quatro funções da cliente dão `NAO_AUTENTICADA`.
- Promoções: `(true)` e depois `(false)` deixam 2 linhas, a mais recente vale e `versao_documento` fica nulo; `UPDATE`, `DELETE` e `INSERT` diretos em `consentimentos` por `authenticated` dão `42501`.
- `atualizar_meus_dados`: apara o nome, tira máscara e `+55` do celular, aceita fixo e nome de 80 letras, não mexe no e-mail e não altera a ficha de outra cliente; `NOME_INVALIDO` (1 letra, vazio, nulo, 81 letras) e `CELULAR_INVALIDO` (curto, sem DDD, DDD com 0, nulo) deixam a ficha como estava. Conta sem ficha ganha a ficha (origem `cadastro`, e-mail só se confirmado) sem duplicar; `+55` só é cortado com 12 ou 13 dígitos (DDD 55 com 11 dígitos fica como está).
- `aceitar_termos_vigentes`: idempotente, grava só o documento cuja versão vigente ainda não foi aceita (versão nova dos termos gera um aceite novo, a política não se repete); só `atualizar_meus_dados` cria a ficha que falta: `aceitar_termos_vigentes`, `definir_consentimento_promocoes` e `exportar_meus_dados` respondem `DADOS_INCOMPLETOS` e não criam nada.
- `exportar_meus_dados`: as 4 chaves, as chaves de cada bloco, agendamentos em ordem de início com serviço e valores, consentimentos em ordem; nada de outra cliente aparece.
- `anonimizar_conta`: só `service_role` (via envelope, com `USAGE` em `private`); `authenticated` e `anon` recebem `42501` nas duas funções. Zera nome, e-mail, celular e `user_id`, cancela os futuros `confirmado` e `reagendamento_pendente` com o motivo "conta excluída" no histórico, mantém os passados e os consentimentos, não toca em outra cliente, e o `meu_cliente_id()` de um JWT ainda válido passa a devolver `NULL`. Bane a conta no Auth (`banned_until` daqui a 100 anos: finito, porque o GoTrue falha com `infinity`): com o JWT antigo, as quatro funções da cliente dão `NAO_AUTENTICADA`, `criar_agendamento` também dá `NAO_AUTENTICADA` e nenhuma ficha nova nasce com o `user_id`. Chamar de novo ou com uma conta sem ficha não dá erro; apagar depois a conta no Auth não dá erro nem cancela nada duas vezes (uma linha de cancelamento por agendamento futuro).
- Privilégios: matriz anon/authenticated/service_role das 11 funções; envelopes `SECURITY INVOKER`; funções de `private` `SECURITY DEFINER` com `search_path` vazio.

### 060_rls.sql (194 testes)

`faixas_atendimento` ocupa o lugar de `expediente` na matriz (a administradora só escreve de hoje em diante). Cobre também `sou_admin`, `e_admin_cadastrada` e o prazo de 7 dias do código TOTP.

Cobre a seção 7 do spec: grants, políticas, `private.admins`, `private.eh_admin()` e as views. Cada célula da matriz (papel × tabela × operação) é um teste: o comando roda como o papel e é desfeito em seguida, e o teste confere `ok <linhas>` ou o erro exato (`42501` "permission denied" onde não há grant, `42501` "new row violates row-level security policy" onde a política barra a linha nova).

- `anon`: só `SELECT` em `configuracoes`, `categorias_servico`, `servicos` (só os ativos) e `expediente`; qualquer outra operação, as outras 5 tabelas e as 3 views dão `42501`.
- Cliente: lê as 4 tabelas públicas, vê os serviços ativos e os inativos do próprio histórico (não os inativos alheios), lê só a própria ficha, os próprios consentimentos e agendamentos; `bloqueios` e `historico_status` dão 0 linhas; escrever em `categorias_servico`, `servicos`, `expediente` e `bloqueios` afeta 0 linhas ou é barrado pela política; `INSERT`, `UPDATE` e `DELETE` em `clientes`, `consentimentos`, `agendamentos` e `historico_status` dão `42501`; `update configuracoes` não muda nada.
- Duas clientes com um agendamento cada: cada uma vê 1 linha em `agendamentos`, `meus_agendamentos`, `agenda_admin`, `clientes`, `consentimentos` e `resumo_clientes`, sempre a dela. `meus_agendamentos` traz o nome do serviço mesmo inativo e `prazo_limite = início - prazo de cancelamento`.
- Admin (`aal2` + linha em `private.admins`): CRUD em categorias, serviços, expediente e bloqueios; `UPDATE` em `configuracoes` só nas colunas de regra (`id` e `atualizado_em` dão `42501`); lê todas as fichas, consentimentos, agendamentos e o histórico; escrita direta em `clientes`, `consentimentos`, `agendamentos` e `historico_status` dá `42501`. `agenda_admin` entrega nome, celular e e-mail; `resumo_clientes` inclui a ficha manual.
- Admin com `aal1`, admin removida de `private.admins` (o mesmo JWT `aal2` perde o acesso na hora) e JWT com `admin: true` e `role: service_role` em `user_metadata`/`app_metadata` veem exatamente o que uma cliente vê.
- Grants lidos do catálogo: o conjunto exato de pares (relação, privilégio) de `anon` e de `authenticated` em todas as tabelas, views e sequências de `public` e `private` é o da matriz, então uma relação nova, um privilégio novo ou uma sequência aberta derruba o teste; `UPDATE` por coluna em `configuracoes`; em `private`, `anon` executa só `horarios_disponiveis_impl` e `authenticated` só as 12 funções que o site, a admin e as políticas usam; `criar_agendamento` e `eh_admin` só para `authenticated` (`service_role` não executa o envelope); em `public`, o conjunto exato de funções executáveis por `anon` (`horarios_disponiveis` e os construtores `faixa_horario*`) e por `authenticated` (mais os 5 envelopes da cliente e os 4 da admin; `anonimizar_conta` fica de fora). Os construtores têm dono `supabase_admin` e saem abertos a `PUBLIC`: o `postgres` não consegue revogá-los, por isso entram nos conjuntos.
- Estrutura: `eh_admin` é `SECURITY DEFINER`, `STABLE`, com `search_path` vazio; `private.admins` tem RLS sem política; a lista de políticas é exatamente a da seção 7, cada uma com papel explícito e funções embrulhadas em `(select ...)`; as 3 views são `security_invoker` e têm as colunas combinadas.
- Ordem dos aceites: um aceite de termos mais novo com versão antiga passa a valer e `criar_agendamento` responde `ACEITE_PENDENTE`.

### 070_admin.sql (192 testes)

Cobre `admin_criar_agendamento`, `admin_alterar_status`, `admin_atualizar_cliente_manual`, `admin_vincular_cliente`, `admin_anonimizar_ficha_manual` e `admin_substituir_faixas`. Erros de negócio são `P0001`, com `message` e `detail` conferidos por inteiro; datas sempre calculadas a partir de hoje, com o mesmo resultado em UTC e em Pacific/Kiritimati.

- Acesso: cliente (mesmo com `aal2`), admin com `aal1` e admin cuja linha saiu de `private.admins` (o mesmo JWT `aal2` perde o acesso na hora) recebem `42501 ACESSO_NEGADO` de cada uma das 4 funções; `anon` e `service_role` recebem `42501` (sem `EXECUTE`) em cada envelope.
- Criar: ficha nova (nome e e-mail aparados, celular só em dígitos, `+55` cortado, em branco vira `NULL`, origem `manual`, sem conta) ou cliente existente (sem ficha nova); agendamento `confirmado`, origem `manual`, com duração, intervalo e prazo copiados e `criado_por` da admin; preço combinado (inclusive zero) sem mexer no preço do serviço. Aceita horário no passado, fora da grade, fora do expediente e dentro de um bloqueio; nunca sobreposição (mesmo horário, meio do atendimento e folga dão `HORARIO_INDISPONIVEL`; encostar na folga passa) e a ficha nova não fica órfã. Recusa serviço inativo ou inexistente, hora com segundos, data nula, preço fora de 0 a R$ 100.000, cliente junto com nome, celular ou e-mail, cliente inexistente ou anonimizada, nome, celular e e-mail inválidos.
- Status: `confirmado` para `cancelado`, `concluido` ou `faltou`; `concluido` e `faltou` entre si e de volta a `confirmado`; `cancelado` de volta a `confirmado`. `concluido` e `faltou` antes do início, o mesmo status duas vezes, qualquer outro par e qualquer origem ou destino em `reagendamento_pendente`, `reagendado` ou `recusado` dão `TRANSICAO_INVALIDA`. Voltar a `confirmado` com o horário tomado nesse meio tempo dá `HORARIO_INDISPONIVEL` (cancelado e faltou), e com o horário livre funciona. Cada mudança deixa uma linha em `historico_status` com o motivo (cortado em 500) e `alterado_por` da admin; a recusa não deixa linha; o motivo não vaza para a mudança seguinte.
- Ficha anonimizada (conta excluída): `anonimizar_conta` cancela o futuro com o motivo "conta excluída" e a admin não o reativa (`cancelado` para `confirmado` e `concluido` para `confirmado` dão `TRANSICAO_INVALIDA`, sem linha nova no histórico); o passado dessa ficha ainda vira `faltou`, `concluido` ou `cancelado`.
- Fichas: `admin_atualizar_cliente_manual` limpa campos com `NULL`, recusa ficha com conta (`FICHA_COM_CONTA`), inexistente ou anonimizada e dados inválidos sem mexer na ficha. `admin_vincular_cliente` move os 2 agendamentos para a conta e a ficha manual some, sem tocar no histórico nem em outra ficha; manual com manual, conta com conta, ordem trocada, a mesma ficha e destino anonimizado dão `FICHA_INVALIDA`, id inexistente ou nulo dá `CLIENTE_NAO_ENCONTRADO`, e nada é movido nas recusas.
- Privilégios: as 4 funções de `private` e os 4 envelopes só para `authenticated`; o validador interno `validar_ficha_manual` não é executável por ninguém; funções de `private` `SECURITY DEFINER` e envelopes `SECURITY INVOKER`, todos com `search_path` vazio.

Somando: 2 + 9 + 50 + 40 + 36 + 90 + 194 + 192 + 8 + 7 = 628 testes em 10 arquivos (`000` a `090`), todos nos dois fusos.

### Concorrência (`supabase/tests/concorrencia/concorrencia.mjs`)

O pgTAP roda numa sessão só, então a corrida entre duas sessões de verdade fica neste script Node: `npm run db:concorrencia`, dentro de `frontend/`. Precisa do banco local no ar (`npm run db:start`), sem seed e sem faixas de outra origem (aborta com a mensagem "rode `npm run db:reset:vazio`" se houver), e recusa qualquer outro destino (o host e a porta, `127.0.0.1:54322`, são fixos no código). Cria a própria massa (categoria, serviço de 60 min, faixas, contas de teste), apaga tudo no fim, mesmo quando um caso falha, e limpa sobras de uma execução que caiu. Sai com código 1 se algum caso falhar.

Cada caso abre uma conexão por cliente. A sessão A chama `criar_agendamento` e segura a transação por 2 s; a B dispara 300 ms depois e tem de ficar bloqueada (o script confere que esperou pelo menos 1,2 s) até o commit de A. Cada caso usa um dia próprio, a duas semanas de hoje, e termina contando os `confirmado`.

1. Mesmo horário, duas clientes: 1 confirmado; a segunda recebe `HORARIO_INDISPONIVEL` depois de esperar.
2. Horários sobrepostos (10:00 e 10:30, serviço de 60 min): 1 confirmado e `HORARIO_INDISPONIVEL` para a segunda.
3. Intervalo de 15 min depois do atendimento: 11:00 é recusado e 11:30 é aceito; a regra é conferida contra o que `horarios_disponiveis` lista, não suposta.
4. `INSERT` direto, sem a RPC e sem o advisory lock: a segunda sessão espera a primeira e leva `23P01` da `EXCLUDE`; 1 confirmado. Prova que as duas barreiras (lock e constraint) valem cada uma sozinha.
5. Mesma cliente pede dois horários livres diferentes em paralelo, com `max_agendamentos_futuros - 1` já marcados: um passa e o outro recebe `LIMITE_AGENDAMENTOS`; a cliente fecha com exatamente o limite.

Para ver o teste falhar: apague a constraint (`alter table public.agendamentos drop constraint agendamentos_sem_sobreposicao`) no banco local e rode de novo; o caso 4 passa a dar 2 confirmados e os casos 1, 2, 3 e 5 seguem passando graças ao advisory lock. Depois `npm run db:reset:vazio`.

### 080_redefinir_senha.sql (8 testes)

`conta_da_ficha_para_redefinir`: só o service_role executa; devolve a conta de uma cliente e nada para administradora, ficha sem conta, inexistente ou anonimizada.

### 090_historico_sem_motivo.sql (7 testes)

Anonimizada a ficha (por `anonimizar_conta`, pela conta apagada no Auth ou pela ficha manual apagada a pedido), os motivos escritos à mão somem do histórico e os fixos do sistema ficam; as linhas continuam, outras fichas não são tocadas e a função do gatilho não é chamável.
