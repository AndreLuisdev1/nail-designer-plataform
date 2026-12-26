# Guia dos testes

Este arquivo diz o que cada teste automatizado faz e por que ele existe. Foi escrito para quem quer saber o que o projeto verifica sozinho, sem ler código.

As contagens foram refeitas em 19/12/2026 lendo o código, sem rodar o `vitest` nem o `playwright test --list`. Nos testes de unidade e do navegador, cada `it(` e `test(` vale um, cada item de `it.each` vale um e os laços que criam testes (9 páginas e 2 rodapés em `site.spec.ts`) valem uma vez por volta. Os do banco vêm da linha `plan(N)` de cada arquivo (o pgTAP falha se o número de verificações não bater com o plano). Os tempos do CI vêm da execução do PR `feat/front-cliente` (06/12/2026). Se algum número destoar do que você vir na tela, vale a tela.

## Visão geral

| Camada | O que prova | Como rodar (dentro de `frontend/`) | No CI | Tempo |
|---|---|---|---|---|
| Unidade (vitest) | Regras e formatações do site, a lógica das duas funções de servidor (excluir conta e redefinir senha) e algumas regras de código (sem `transition: all`, sem classe colada, CSP). Sem navegador e sem banco. | `npm test` | Sim, job `verificar` | 2 s no CI; cerca de 30 s no Windows, contando a partida do vitest |
| Verificações de contraste e tokens | As 56 combinações de cor passam no contraste AA; não há cor (hex) nem px solto no código do site. | `npm run check:contrast` e `npm run check:tokens` | Sim, job `verificar` | 1 a 2 s cada |
| Navegador (Playwright) | O site gerado funcionando de verdade, em celular (Pixel 7) e desktop, contra o Supabase local: fluxos, acessibilidade (axe), rolagem em 320 px, movimento, falhas de rede, painel, avaliações, portfólio e contato. | `npm run test:e2e` | Sim, job `verificar` | Cerca de 6 min 20 s no CI (inclui gerar o site), mais 70 s para subir o banco |
| Cadastro e login (`db:cadastro`) | Cadastro com e-mail e senha devolve sessão sem confirmar e-mail, a conta consegue agendar e os erros do Auth (e-mail repetido, senha curta, senha errada) saem como esperado. | `npm run db:cadastro` | Sim, job `verificar` | Poucos segundos |
| Banco (pgTAP) | Regras do banco: agenda sem sobreposição, horários livres, `criar_agendamento`, LGPD, permissões (RLS), funções da administradora, conclusão automática, avaliações, portfólio e contato. Cada arquivo roda duas vezes, com o fuso do banco em UTC e em `Pacific/Kiritimati`. | `npm run db:test` | Sim, job `banco`, exigido para mesclar na `main` | 12 s, mais 50 s para subir o banco |
| Concorrência | Duas sessões reais disputando o mesmo horário: só uma confirma. | `npm run db:concorrencia` | Sim, job `banco` | 11 s |
| Backup e restauração | Um dump do banco restaura de volta com os mesmos dados e o mesmo login. | `npm run db:restaurar-teste` | Não, só local | Não medi |

As quatro últimas linhas e o Playwright precisam do Docker ligado e do Supabase local no ar (API em `127.0.0.1:54321`, banco em `127.0.0.1:54322`).

O que o CI roda e quando (`.github/workflows/ci.yml`): em todo pull request e em todo push na `main`. O job `verificar` faz `npm audit`, lint, typecheck, `npm test`, contraste, tokens, sobe o banco (com o Storage), roda `db:cadastro` e os testes do navegador, e leva 8 min 30 s no total. O job `banco` leva 1 min 30 s. A proteção da `main` exige `verificar` e `banco`. O job `deploy` publica o site depois que o `verificar` passa e não é teste.

O `backup.yml` não é teste: faz o backup diário do banco de produção (e mantém o projeto ativo). Ele só roda se a variável `SUPABASE_URL` do repositório existir.

### Preparar o banco local

```
npm run db:start -- -x imgproxy,mailpit,studio,postgres-meta,logflare,vector,supavisor
npm run db:reset
npm run db:env
```

- `db:reset` recria o banco com os dados de exemplo de `supabase/seed.sql` (serviços, categorias, faixas de horário). `db:reset:vazio` recria sem o seed.
- `db:env` grava `frontend/.env` (fora do git) com a URL e a chave pública do banco local. Sem ele, as telas de serviço mostram "Tentar de novo" e os testes do navegador falham.
- `db:test` e `db:concorrencia` exigem o banco **sem** o seed: cada arquivo cria o próprio catálogo e as próprias faixas, e o seed colidiria. Rode `db:reset:vazio` antes de `db:concorrencia`; o `db:test` já recria o banco sozinho. Depois de qualquer um dos dois, volte ao banco de desenvolvimento com `npm run db:reset`.
- O schema `testes` (`supabase/helpers-teste.sql`) é aplicado depois de cada reset e só existe no banco local; nunca vai para uma migração.
- Os testes do navegador rodam um de cada vez (`workers: 1`), porque agendamentos reais ocupam horários do mesmo banco. Cada rodada cria dezenas de contas de teste e reserva horários; se a agenda de exemplo acabar, `npm run db:reset` devolve tudo ao início. O limite local do Auth é de 200 cadastros e logins a cada 5 minutos por IP.
- O `storage-api` também fica ligado (não está no `-x`): `conteudo.spec.ts` envia, lê e apaga fotos do bucket `portfolio`. O job `banco` do CI também o liga, porque a migração do portfólio cria o bucket no schema `storage`.
- O `edge-runtime` fica ligado de propósito: serve as Edge Functions `excluir-conta` e `redefinir-senha` (`supabase/functions/`) em `<URL>/functions/v1/<nome>`, e os testes do navegador as chamam de verdade. No CI, antes dos testes, as duas funções recebem uma chamada de aquecimento para a primeira não estourar o tempo.

## Testes de unidade (313 testes em 30 arquivos)

Cada arquivo testa uma função isolada, com dados escritos no próprio teste.

### Agendar (assistente de agendamento)

| Arquivo | Testes | O que garante |
|---|---|---|
| `app/features/agendamento/lib/validacao.test.ts` | 23 | Os campos do formulário: nome (mínimo de 2 letras; um emoji sozinho não conta), e-mail, celular com DDD (aceita `+55` e telefone fixo), senha de 8 a 72 caracteres e o aceite da política de privacidade. Cada erro traz uma mensagem que diz como corrigir. O celular segue a mesma regra do banco (DDD sem zero na frente; o `55` só é cortado quando o número tem 12 ou 13 dígitos), para o site não aceitar o que o banco vai recusar. Também o primeiro nome usado no cumprimento "Pronto, Ana.": pula emoji e símbolos e corta nomes longos em 20 caracteres. |
| `app/features/agendamento/lib/erros.test.ts` | 64 | A tradução dos erros que chegam do Auth, do banco e da rede para mensagens em português: senha errada, e-mail já cadastrado, senha fraca, limite de tentativas, sessão expirada, horário ocupado, limite de agendamentos, falta de conexão e as falhas das ações da administradora. Um erro desconhecido cai numa mensagem genérica, e o texto técnico do banco só aparece quando o banco o marcou como feito para a cliente (`P0001`). Importa porque a cliente nunca deve ver mensagem de programador. |
| `app/features/agendamento/lib/agenda.test.ts` | 3 | Como preço, duração e data aparecem: "R$ 180", "R$ 162,50", "R$ 1.234,56"; 150 minutos vira "2 h 30"; "2026-12-01" vira "ter, 01/12". |
| `app/features/agendamento/lib/horarios.test.ts` | 3 | A lista de horários livres que vem do banco é agrupada por dia, com dias e horas em ordem. A data não anda um dia por causa de fuso. |
| `app/features/agendamento/lib/parametros.test.ts` | 6 | Onde o assistente abre a partir do endereço (`?servico=...&data=...&hora=...`). Só vale o que os serviços e horários lidos do banco confirmam: serviço, dia ou hora inventados são ignorados, e texto estranho (`<script>`, `__proto__`, 5.000 caracteres) não quebra nada. Com serviço, dia e hora livres, o assistente pula direto para os dados. |
| `app/features/agendamento/lib/servicos.test.ts` | 5 | A linha da tabela `servicos` vira o que o site usa (nome curto, duração, preço em centavos, categoria, `mostrar_duracao`), e a busca do serviço pelo endereço curto (por exemplo `gel`) devolve nada quando ele não existe. |

### Conta da cliente

| Arquivo | Testes | O que garante |
|---|---|---|
| `app/features/conta/lib/agendamentos.test.ts` | 23 | A lista de "Meus agendamentos": o início aparece em horário de São Paulo; os próximos ficam do mais perto ao mais longe; o que já passou some, qualquer que seja o status; um horário futuro cancelado, recusado ou reagendado vai para "Cancelados". Só o concluído sem avaliação e dos últimos 30 dias entra na lista de avaliar, do mais recente ao mais antigo. Os 7 status têm nome legível. |
| `tests/excluir-conta.test.ts` | 12 | A função que apaga a conta (`supabase/functions/excluir-conta/handler.ts`), com dependências falsas. Sem token ou com token inválido responde 401 e não apaga nada; com token válido apaga só a conta do próprio token (um id no corpo ou na URL é ignorado); se apagar falha, responde 500 sem vazar detalhe e a exclusão pode ser repetida. Importa porque é o caminho do direito de exclusão da LGPD. |

### Painel da Rachel

| Arquivo | Testes | O que garante |
|---|---|---|
| `app/features/painel/lib/agenda.test.ts` | 3 | As reservas são agrupadas pelo dia de São Paulo, em ordem de horário. O selo "Nova" aparece só para reserva criada depois da última visita, e na primeira visita nada é novo. |
| `app/features/painel/lib/faixas.test.ts` | 9 | Copiar as faixas de uma semana para outra mantém as horas e o dia da semana (inclusive na virada do ano) e descarta dias já passados. Acha as próximas semanas sem nenhuma faixa. Sabe o que está fora do horizonte de agendamento e se uma reserva cabe inteira dentro de uma faixa (encostar na borda não conta como cruzar). |
| `app/features/painel/lib/marcar.test.ts` | 15 | Marcar horário para uma cliente: a busca acha por nome sem acento ou caixa e por celular, com ou sem máscara e com ou sem o 55 na frente; busca vazia não lista ninguém; a hora digitada só vale no formato `HH:MM`. |
| `app/features/painel/lib/recorte.test.ts` | 6 | O retângulo de recorte da foto do portfólio (proporção 4:5): com zoom 1 usa a altura toda (foto deitada) ou a largura toda (foto em pé) e fica no centro; zoom 2 divide o retângulo ao meio; o retângulo nunca sai da imagem, qualquer que seja o centro pedido; zoom fora de 1 a 4 é limitado. Arrastar para a direita move o centro para a esquerda, na escala da imagem. |
| `app/features/painel/lib/reais.test.ts` | 32 | O preço digitado em reais ("R$ 1.234,56", "180,5") vira centavos; lixo, valores negativos e acima de R$ 100.000 são recusados. A máscara do campo monta o valor só com os dígitos ("18050" vira "R$ 180,50", letras somem, "0" vira vazio) e o resultado volta ao mesmo valor em centavos. A conversão de volta usa vírgula e duas casas. |
| `app/features/painel/lib/semana.test.ts` | 12 | "Hoje" é o dia de São Paulo, não o do relógio UTC; a semana vai de domingo a sábado; somar dias atravessa mês e ano; datas impossíveis (30 de fevereiro) não valem. |
| `app/features/painel/lib/servicos.test.ts` | 5 | O endereço curto de um serviço nasce do nome ("Alongamento em Gel!" vira `alongamento-em-gel`), sem acento nem símbolo e com no máximo 40 caracteres. |
| `app/features/painel/lib/sessao.test.ts` | 6 | A entrada no painel vale 7 dias: exatamente 7 dias ainda vale, 7 dias e 1 ms não; registro ausente, ilegível ou no futuro conta como vencida. |
| `tests/sessao-painel.test.ts` | 3 | O que fica no aparelho: a sessão do painel só vai para o armazenamento do aparelho depois de concluída a entrada (senha e código); uma sobra da memória não passa por cima da sessão válida; "esquecer" apaga a sessão e o início dos 7 dias. Importa pela LGPD: dado de sessão só fica no navegador enquanto precisa. |
| `tests/redefinir-senha.test.ts` | 21 | A função que redefine a senha de uma cliente (`supabase/functions/redefinir-senha/handler.ts`), com dependências falsas. Só administradora com o segundo fator vale; as outras recebem 401 e nada é chamado; corpo inválido dá 400; ficha sem conta dá 404; no sucesso devolve a senha provisória sem cache e registra só o id da ficha; falha dá 500 sem vazar senha nem erro. A senha gerada tem 16 letras e números, sem repetir, e o sorteio descarta os bytes que o enviesariam. |
| `tests/e2e/totp.test.ts` | 4 | O gerador de código do segundo fator usado pelos testes do navegador bate com os exemplos oficiais da RFC 6238 e aceita o segredo em minúsculas e com espaços. |

### Contato e portfólio

| Arquivo | Testes | O que garante |
|---|---|---|
| `app/features/contato/lib/contato.test.ts` | 15 | O WhatsApp aparece como "(12) 99657-9458" e os links saem certos (`wa.me` com 55, Instagram com o usuário). A validação recusa WhatsApp sem DDD, Instagram com espaço ou vazio, e-mail sem `@` e endereço vazio ou longo demais, e aceita `@` no Instagram, `+55` no WhatsApp e e-mail vazio. Ao gravar, só dígitos sem 55, Instagram sem `@` e campos vazios viram nulos. Os valores padrão (`CONTATO_PADRAO`) passam na validação e fazem a ida e volta sem mudar. |
| `app/features/portfolio/lib/portfolio.test.ts` | 2 | O endereço público da foto no bucket `portfolio`, com ou sem barra no fim da URL do Supabase, e a posição da foto nova (vai para o fim da fila). |
| `app/features/portfolio/lib/leque.test.ts` | 11 | Fotos juntas por trabalho na ordem da primeira de cada um; geometria do leque (a da frente no centro, vizinhas simétricas, some depois do alcance, contínua no meio do arrasto, desfoque das de trás); título com destaque entre asteriscos; a mola chega sem passar do ponto, começa devagar e não pula com quadro atrasado; o destino do arrasto com inércia e a resistência depois das pontas. |

### Código do site e publicação

| Arquivo | Testes | O que garante |
|---|---|---|
| `app/lib/utils.test.ts` | 2 | A função `cn`, que junta classes do Tailwind, mantém os tamanhos de texto dos tokens ao lado de uma cor e deixa vencer o último entre dois tamanhos. |
| `tests/classes.test.ts` | 3 | Duas classes do Tailwind coladas (`min-w-0has-[>svg]`) viram uma classe que não existe e o estilo some sem erro. O teste confere que o verificador reconhece isso e que nenhum arquivo de `app/` tem classe colada. |
| `tests/movimento.test.ts` | 4 | Lê o código de `app/` e barra o que as regras de animação proíbem: `transition: all`, `ease-in`, `scale(0)` e animação em loop sem `motion-reduce:animate-none`. Também confere que o `main.css` trata `prefers-reduced-motion`. |
| `tests/tinta.test.ts` | 5 | A mancha de tinta da troca de tema termina cobrindo a tela inteira (computador, celular e tela larga, 50 sorteios cada) e todos os quadros têm os mesmos comandos, para o navegador interpolar. Também a leitura da duração dos tokens, que sai `.9s` no CSS publicado. |
| `tests/puxar.test.ts` | 3 | O gesto "puxe para atualizar" (`app/utils/puxar.ts`): o indicador anda metade do que o dedo anda, fica em 0 se o deslocamento é negativo e para no máximo (`MAXIMO_PX`, 96 px). O gesto começa no topo de uma página só de leitura e não começa quando a recarga apagaria o que está sendo preenchido. |
| `tests/csp.test.ts` | 6 | O `aplicarCsp` (`scripts/aplicar-csp.mjs`) troca o marcador do `_headers` pela origem do Supabase, e só por ela. O arquivo usa o marcador no `connect-src` e no `img-src` (as fotos do portfólio); o teste confere o `connect-src`. Recusa `http` fora do ambiente local, esquemas perigosos e host com caractere que injetaria diretiva (`;`, `$&`, `*`, `,`). Importa porque a CSP é uma das defesas contra script injetado. |
| `tests/e2e/servidor.test.ts` | 5 | O servidor estático dos testes do navegador (`tests/e2e/servidor.mjs`) serve o site com os mesmos cabeçalhos do `_headers`, resolve `/sobre`, responde 404 com o `404.html`, não entrega arquivo fora da pasta (`/../`, `%2e%2e`, `..%5c`) e lê os cabeçalhos do bloco `/*` do `_headers`. |

### Verificações que não são testes de código

- `npm run check:contrast` (`design-system/scripts/check-contrast.mjs`): lê `design-system/tokens.json` e confere o contraste WCAG AA de 56 pares de cor, no modo claro e no escuro (112 no total) (texto, botões, indicadores marcados, foco, status). Falha se um par ficar abaixo do mínimo (4,5 para texto, 3 para componentes).
- `npm run check:tokens` (`scripts/check-tokens.mjs`): procura cor em hex ou `px` solto em `app/pages`, `layouts`, `components` (inclusive `components/ui`), `features`, `data`, `composables`, `app.vue` e `error.vue`. Os dois arquivos soltos vão por uma pasta temporária, porque o validador só aceita pasta.

## Testes no navegador (Playwright): 130 testes, 260 execuções

Abrem o site gerado (`npm run generate`) em `http://127.0.0.1:3100`, servido com os cabeçalhos de produção, e falam com o Supabase local. Cada teste roda em dois aparelhos, `celular` (Pixel 7) e `desktop`: 260 execuções. Seis ficam puladas de propósito (o botão "Menu" só existe no celular, o resumo lateral só no desktop e os quatro testes de "puxe para atualizar" só no celular), e o teste do calendário também se pula no último dia do mês. Localmente usa o Edge instalado; no CI, o Chromium. Não há teste em Safari nem em Firefox.

Os números deste título (130 testes, 260 execuções) e da tabela abaixo somam os 9 arquivos da tabela. Para conferir pelo Playwright, rode `npx playwright test --list`.

| Arquivo | Testes |
|---|---|
| `site.spec.ts` | 29 |
| `agendar.spec.ts` | 9 |
| `conta.spec.ts` | 12 |
| `leitura.spec.ts` | 10 |
| `area.spec.ts` | 23 |
| `painel.spec.ts` | 37 |
| `feedback.spec.ts` | 2 |
| `conteudo.spec.ts` | 4 |
| `puxar.spec.ts` | 4 |

Ajudantes (não são testes): `ajudantes.ts` (montar cenário pela API e pelo banco, entrar no painel), `totp.ts` (gera o código do segundo fator) e `servidor.mjs` (o servidor estático).

### site.spec.ts (29): páginas, acessibilidade, movimento e textos

Para cada uma das 9 páginas (`/`, `/servicos`, `/portfolio`, `/agendar`, `/sobre`, `/contato`, `/meus-agendamentos`, `/privacidade`, `/termos`) um teste confere: um único `h1`; nenhuma violação do axe nas regras WCAG 2.2 AA; sem rolagem horizontal e sem elemento além da borda em 320 e 390 px; nenhuma requisição para endereço de terceiros; nenhum erro no console (pega tela quebrada e bloqueio da CSP).

Outros 20 testes:

- Rota inexistente responde 404 com a página de erro. Sem JavaScript, a página 404 chega com o conteúdo no HTML.
- Sem JavaScript, a página inicial não traz horários do dia em que o site foi gerado. Os horários só podem ser calculados no navegador, com o relógio de quem visita.
- O fluxo de agendar a partir da página inicial, até "Pronto, Ana.", com erros de campo e resumo com o preço. Confere que nada digitado vai para `localStorage`, `sessionStorage` nem para a URL (o Vue Router guarda só posições de rolagem, e isso é aceito).
- Trocar de serviço desmarca o horário; um dia sem vaga não pode ser escolhido.
- Parâmetros inválidos na URL são ignorados e voltam ao primeiro passo.
- Em 320 px, o calendário cabe e cada horário ocupa uma linha; o seletor de serviço da página inicial não quebra palavras.
- Com zoom de 200% e nome começando com emoji, o fluxo chega ao fim sem rolagem horizontal.
- Movimento (6): trocar de etapa anima só `opacity` e `transform`, em 250 ms, e nada anima ao abrir a página; o botão encolhe ao ser pressionado, sem `transition: all`; com movimento reduzido, a entrada vira só um fade de 150 ms e o botão não encolhe; a folha do menu do celular anima e, com movimento reduzido, só faz fade; o cartão de resumo (desktop) entra uma vez só.
- Rádio e caixa marcados mudam de cor (já houve um caso em que o marcado ficava branco).
- Modo escuro: com o sistema escuro, a página inicial abre com `.dark`, passa no axe (contraste incluído) e o botão volta para o claro e lembra a escolha depois de recarregar. A mancha de tinta termina sem deixar rastro na página.
- Textos: o rodapé não chama o site de demonstração; `/privacidade` informa a retenção (24 meses, e 30 dias de cópias de segurança) e `/termos` não promete o que o site não faz (aprovação de pedidos, ações pelo site).

### agendar.spec.ts (9): a reserva de verdade

Cria agendamentos reais no banco local e confere o resultado pela API, com o token da própria conta.

- Fluxo completo: aparece "Pronto, Ana.", o serviço, o horário, o endereço e o aviso de que não há e-mail de confirmação; o banco tem uma linha com o serviço e o horário escolhidos.
- Outra cliente reserva o mesmo horário antes da confirmação: aparece o aviso, os horários são recarregados e escolher outro funciona.
- Segurar "Segure para confirmar" duas vezes cria um só agendamento. Toque curto, ou soltar antes de encher, não envia nada; segurar Enter envia.
- Quarta reserva da mesma conta mostra o limite, e o botão continua disponível.
- Sem conexão, mostra o erro; ao voltar, o mesmo botão confirma. Quem entra por uma conta que já existe vê "Pronto." sem nome.
- A reserva é gravada, mas a resposta se perde: aparece "Pronto" e o banco tem uma linha só. Se a cliente troca a escolha antes de tentar de novo, o site mostra a reserva que já existe em vez de criar a segunda.
- O preço muda com a página aberta: nada é gravado, o novo valor aparece e a segunda confirmação grava.
- Sessão que expirou na hora de confirmar volta para "Seus dados".

### conta.spec.ts (12): a etapa "Seus dados"

- Cadastro novo avança para a revisão; nome e celular vão só para a ficha, nunca para os metadados da conta. Se a ficha não grava, não fica sessão e a tela diz o que fazer.
- E-mail já cadastrado avisa; a aba "Já tenho conta" entra com a senha certa; senha errada mostra uma mensagem única; e-mail com espaços e maiúsculas entra igual.
- Recarregar volta ao passo 1 e nada fica no navegador; com sessão aberta, "Sair" limpa os dados e mantém serviço e horário.
- O botão "Criar conta e continuar" fica desligado até o aceite dos termos; "termos de uso" e "política de privacidade" abrem o texto num dialog, sem sair da página e sem marcar o aceite.
- Campos inválidos mostram o erro e levam o foco ao primeiro; sem conexão com o Auth, a mensagem de falta de conexão aparece; a etapa passa no axe nas duas abas.

### leitura.spec.ts (10): quando a leitura do banco falha ou vem vazia

- Serviços: com a rede falhando aparece "Tentar de novo" (nunca um esqueleto eterno) e, ao tentar, os serviços carregam; uma leitura que nunca responde também vira "Tentar de novo" em poucos segundos; lista vazia mostra o aviso com o link do WhatsApp em início, `/servicos` e `/agendar`.
- Horários: falha de rede na etapa de horários mostra "Tentar de novo"; link com horário e falha de rede mostra o erro e, ao tentar, abre nos dados; link com serviço, dia e hora reais abre direto nos dados; sem nenhum horário livre aparece o aviso com o WhatsApp.
- `/contato` não mostra horários fixos e leva para os horários livres.
- Com `mostrar_duracao = false`, a duração some em `/servicos`, no assistente, no resumo e na tela "Pronto", e o outro serviço continua mostrando a dele.
- O dia de hoje, quando está desativado no calendário, tem as mesmas cores dos outros dias desativados.

### area.spec.ts (23): a área da cliente

"Meus agendamentos" (11):

- Sem sessão pede e-mail e senha; ao entrar, mostra o agendamento em "Próximos".
- Um futuro cancelado vai para "Cancelados", com o status legível; conta sem agendamento vê o aviso de lista vazia.
- Uma conta não vê o agendamento de outra, nem no mesmo computador depois de "Sair".
- Indo de `/agendar` pelo menu, a sessão continua; recarregar pede a senha de novo.
- "Sair" não depende da rede; uma resposta atrasada de quem já saiu não desloga a conta seguinte.
- Sessão expirada ao carregar a lista volta ao formulário com a mensagem; falha ao carregar mostra o erro e "Tentar de novo" recarrega.
- Passa no axe, e o link novo da navegação larga cabe numa linha, marca a página atual e não gera rolagem.

"Meus dados" (8):

- Editar nome e celular grava e permanece depois de recarregar e entrar de novo; nome inválido mostra a mensagem no campo e não envia.
- Desligar e ligar as promoções diz o estado em texto e grava uma linha nova a cada mudança (o histórico de consentimento fica); a página mostra o estado da última linha.
- Alterar a senha: a nova entra e a antiga falha.
- Sessão que expira ao salvar volta ao formulário; resposta atrasada de uma conta não desloga nem preenche a seguinte; a página passa no axe.

"Excluir conta" (4), contra a função real do `edge-runtime`:

- Excluir pela tela: o aviso recebe o foco e passa no axe; no fim aparece "Conta excluída."; no banco o usuário sumiu, o agendamento futuro ficou `cancelado` e a ficha ficou sem nome, e-mail, celular e `user_id`; entrar de novo com a mesma senha falha; a conta de outra cliente continua intacta.
- "Cancelar" fecha o aviso, devolve o foco ao botão, não chama a função e nada muda.
- Token falso, ausente ou a chave pública (que não é de uma pessoa): a função responde 401 e nada muda no banco.
- Erro 500 ou falha de rede: mensagem na tela, sessão mantida, botão volta a funcionar; clique duplo manda um só pedido.

### painel.spec.ts (37): o painel da administradora

Roda contra o banco e as funções locais. A conta de administradora é criada pelo próprio teste, e o código do segundo fator (TOTP) é calculado por `totp.ts`.

- Entrada (6): uma administradora sem fator ativa o código na tela e entra; código errado deixa tentar de novo; sessão com 8 dias no aparelho pede a senha e apaga o que guardou; cliente comum vê o aviso já na senha e nunca é levada a ativar código; senha sem o código não deixa nada guardado no aparelho; "Sair" limpa o armazenamento.
- Agenda (8): quando a leitura falha, não diz "Sem reservas" e oferece "Tentar de novo"; mostra a reserva feita pelo site no dia certo, com nome e celular; marcar "concluído" muda a situação no banco; cancelar pede confirmação e grava o motivo no histórico; a reserva nova ganha o selo "Nova" e o perde depois de sair da agenda e voltar; trocar de semana mostra o esqueleto e não mistura reservas; falha ao mudar a situação mostra o aviso com foco; "concluído" e "faltou" não aparecem para reserva que ainda não começou.
- Marcar horário (6): cliente nova cria a ficha manual e a reserva; cliente existente é achada pela busca (sem acento e pelo celular); o preço digitado em reais é o que fica gravado e um preço inválido mostra erro; sem o dia, o foco vai ao dia; os serviços são relidos ao abrir e, se falhar, avisa; horário ocupado mostra o aviso.
- Serviços (5): serviço novo com categoria nova aparece no site com o endereço nascido do nome; editar o preço muda o site e não muda uma reserva já feita; desmarcar "mostrar duração" esconde a duração e desativar tira o serviço do site; campo inválido mostra erro e foca nele; ao corrigir um nome repetido, salva sem criar a categoria de novo.
- Horários (3): uma faixa nova vira horário no site, sobreposição é recusada e semana passada é só leitura; copiar a semana anterior cria as faixas e avisa do que o site ainda não mostra; mexer em faixa com reserva pede confirmação citando a cliente e não mexe na reserva.
- Clientes (9): a busca acha por nome sem acento e por celular com máscara; editar uma ficha manual grava; apagar a ficha manual confirma antes, cancela a reserva e some da lista; redefinir a senha confirma antes, mostra a senha provisória uma vez só, não a guarda no navegador, derruba a senha e a sessão antigas e é recusada para quem não é administradora com segundo fator; falha ao redefinir mostra o aviso e nenhuma senha; a senha de administradora não se redefine, nem a própria nem a de outra; ficha com conta é só leitura; ficha que já não existe volta para a lista com aviso; a lista avisa quando bate no limite de 1000 linhas.

### feedback.spec.ts (2): avaliação do atendimento

Cria o atendimento já concluído direto no banco, sem esperar a rotina automática.

- A cliente vê "Como foi seu atendimento?", a seção passa no axe, e enviar sem nota mostra "Escolha uma nota de 1 a 5.". Com nota 5, comentário e a caixa de autorização marcada, aparece "Obrigada pela avaliação!" e a seção some. No banco fica uma linha `pendente`, com o primeiro nome. Depois de entrar de novo, a seção não volta.
- Uma avaliação pendente não aparece no início do site. A Rachel a vê em "Avaliações" como "Aguardando revisão", com o aviso de que a cliente autorizou, e clica em "Publicar no site": a seção "O que dizem as clientes" mostra o texto, o primeiro nome e "Nota 4 de 5". "Tirar do site" tira o depoimento da página.

### conteudo.spec.ts (4): contato, portfólio e regras de acesso

Roda contra o Supabase local com o `storage-api` ligado.

- Contato: a Rachel abre "Site", vê o WhatsApp atual, digita um número curto e o formulário recusa com o foco no campo. Com valores válidos, "Contato salvo." aparece e `/contato` mostra o WhatsApp com o link `wa.me`, o Instagram, o e-mail e o endereço novos. O teste devolve os valores originais no fim, direto no banco.
- Portfólio: a Rachel envia uma imagem, arrasta e dá zoom no recorte (a tela passa no axe), usa o recorte e salva sem título (o foco vai ao campo), depois com título. O arquivo existe no armazenamento público, e `/portfolio` mostra a foto com 960 px de largura, com a descrição e sem as fotos da prévia. Ocultar a foto a tira do site e mostra "Oculta" no painel. Excluir apaga o item do banco e o arquivo deixa de responder 200.
- Leque: três fotos com o mesmo `trabalho` ficam numa linha só, com o título como cabeçalho; o leque troca pela seta do teclado (com ele em foco) e pelo botão, desativa a seta da ponta e passa o foco para a outra, e passa no axe.
- Acesso: sem ser administradora, enviar um arquivo ao bucket `portfolio` e criar um item pela API recusam com erro (400 ou mais).

### puxar.spec.ts (4): puxe para atualizar

Só no celular, com toques de verdade no navegador. Numa página só de leitura, puxar recarrega. No agendamento, não apaga o que a cliente preencheu. Com a cliente conectada, não derruba a sessão em nenhuma página. No painel, atualiza a agenda e não apaga o que a Rachel digita em "Marcar".

## Cadastro e login: `npm run db:cadastro`

`supabase/tests/auth/cadastro-senha.mjs`: 5 casos contra a API do Supabase local, sem navegador. (1) O cadastro devolve sessão com o e-mail já confirmado e guarda nome e celular só na ficha, com os dois aceites. (2) Essa conta consegue criar um agendamento. (3) E-mail repetido dá 422 `user_already_exists`. (4) Senha de 7 caracteres dá 422 `weak_password`. (5) Senha errada no login dá 400 `invalid_credentials`. Apaga no fim o que criou. Só roda contra o Supabase local (recusa qualquer outra URL).

## Banco (pgTAP): 687 verificações em 13 arquivos

Ficam em `supabase/tests/` e rodam com `npm run db:test`, que recria o banco sem o seed, aplica as migrações e roda todos os arquivos duas vezes: com o fuso do banco em UTC e em `Pacific/Kiritimati` (o mais distante). Isso pega erros de data que só aparecem em certo fuso. Nenhuma data é fixa: tudo parte de "hoje" em São Paulo. Para um arquivo só: `npm run db:test -- ../supabase/tests/<arquivo>.sql`.

| Arquivo | Verificações | O que garante |
|---|---|---|
| `000_ambiente.sql` | 2 | O pgTAP roda no Supabase local e o schema dos helpers existe. |
| `010_estrutura.sql` | 9 | O schema `private` existe e `anon` não pode criar nada nele; a extensão `btree_gist` está instalada; os tipos (os 7 status de agendamento, origens, tipo de consentimento) existem; `private.hoje()` devolve a data de São Paulo em qualquer fuso. |
| `020_cadastro_e_agenda.sql` | 50 | As tabelas do núcleo têm as colunas previstas, as 12 tabelas de `public` têm RLS ligada e nenhuma política vale para todos. Dois agendamentos confirmados não podem se sobrepor, mas encostar na folga de 15 minutos é permitido; faixas de atendimento também não se sobrepõem (a pausa de almoço, com duas faixas, passa). Celular fora do padrão é barrado. O cadastro cria a ficha, normaliza nome e celular, registra os aceites e ignora metadados hostis (`admin`, `role`) sem nunca criar administradora. Apagar a conta anonimiza a ficha e cancela os futuros, sem tocar nos passados. O histórico registra cada mudança de status. |
| `030_horarios.sql` | 40 | `horarios_disponiveis` oferece só horário em que o serviço cabe inteiro numa faixa; respeita reservas e o intervalo de 15 minutos; aplica a antecedência mínima (também de um dia para o outro) e o horizonte de dias; bloqueios tiram só o que tocam; cancelado, faltou, recusado e reagendado não ocupam a agenda; serviço inativo não devolve nada; a lista é idêntica nos dois fusos; `anon` e `authenticated` enxergam só o resultado e não as tabelas por trás. |
| `040_agendar.sql` | 39 | `criar_agendamento` valida na ordem certa e devolve o erro certo: sem sessão (inclusive conta banida), ficha incompleta, e-mail não confirmado, aceite pendente ou de versão antiga, serviço indisponível, preço diferente do que a cliente viu, limite de agendamentos futuros e horário indisponível (fora da grade, do expediente, no passado, além do horizonte, já reservado ou sobreposto). No sucesso nasce `confirmado` com preço, duração e prazo copiados do serviço; mudar o preço depois não altera o agendamento feito. Só `authenticated` pode chamá-la. |
| `050_cliente_lgpd.sql` | 90 | Os direitos da cliente: aceitar os termos vigentes (idempotente, grava só o que ainda não foi aceito), ligar e desligar promoções com histórico, corrigir nome e celular, exportar todos os dados (só os dela) e anonimizar a conta (só o servidor pode; zera nome, e-mail, celular e `user_id`, cancela os futuros, mantém passados e consentimentos e bane a conta no Auth, de modo que um login ainda válido não agenda mais). Todas exigem sessão. Confere também as permissões de cada função por papel. |
| `060_rls.sql` | 194 | A matriz de permissões da seção 7 do spec: para cada papel (visitante, cliente, administradora) e cada tabela e operação, o que pode e o que dá `42501`. Uma cliente só vê as próprias fichas, consentimentos e agendamentos; só a administradora com segundo fator (`aal2`) e linha em `private.admins` enxerga tudo; administradora com `aal1`, removida da lista ou com `admin: true` nos metadados vale como cliente comum; o código do segundo fator vale por 7 dias. Os privilégios são lidos do catálogo e comparados com o conjunto exato esperado, então uma tabela, função ou permissão nova que ninguém revisou derruba o teste. |
| `070_admin.sql` | 192 | As funções da administradora: criar agendamento (ficha nova ou existente, preço combinado, passa por cima de faixa e bloqueio, mas nunca sobrepõe), alterar status (só as transições válidas; voltar a `confirmado` só se o horário continua livre; cada mudança deixa linha no histórico), editar, vincular e apagar ficha manual, substituir faixas (tudo ou nada). Quem não é administradora com `aal2`, ou foi removida, recebe `ACESSO_NEGADO`. Uma ficha anonimizada nunca é reativada. |
| `080_redefinir_senha.sql` | 8 | `conta_da_ficha_para_redefinir`: só o servidor executa; devolve a conta de uma cliente e nada para administradora, ficha sem conta, inexistente ou anonimizada. |
| `090_historico_sem_motivo.sql` | 8 | Ao anonimizar uma ficha (pela função, por conta apagada ou por ficha manual apagada a pedido), os motivos escritos à mão, que podem citar nome ou celular, somem do histórico e só ficam os motivos fixos do sistema. As linhas do histórico continuam, outras fichas não são tocadas e um motivo digitado depois, numa reserva antiga de ficha já anonimizada, não é guardado. |
| `100_concluir_sozinho.sql` | 11 | A rotina que conclui atendimentos sozinha: com seis reservas de teste, conclui só os dois confirmados que já terminaram (o em andamento, o futuro, o cancelado e o que faltou ficam como estão), e rodar de novo não muda nada. O histórico registra `confirmado` para `concluido`, sem autor e com o motivo "atendimento concluído automaticamente". A administradora ainda troca `concluido` por `faltou`. Nenhum papel da API executa a função, e o `pg_cron` tem a rotina agendada a cada 10 minutos, chamando-a. |
| `110_feedbacks.sql` | 23 | Avaliações: `enviar_feedback` apara o comentário, grava só o primeiro nome com autorização e começa `pendente`; recusa o segundo envio, atendimento não concluído ou de outra cliente, nota fora de 1 a 5 e comentário acima de 500 caracteres; sem autorização não guarda nome. `meus_agendamentos` diz o que já foi avaliado. A cliente vê só as próprias avaliações e `anon` não lê a tabela nem envia. Só a administradora modera, não aprova sem autorização, e só o aprovado aparece em `feedbacks_publicados()`. Ao excluir a conta, comentário e nome somem, a avaliação fica oculta e a nota continua. |
| `120_portfolio_contato.sql` | 21 | Contato: a migração cria a linha única, o `id` só pode ser `true`, `anon` lê e não altera, cliente comum não altera, a administradora altera, e WhatsApp, Instagram e e-mail inválidos são recusados pelas constraints. Ninguém apaga a linha. Portfólio: caminho de imagem fora do padrão `<uuid>.webp` ou `.jpg` e imagem repetida são recusados; a administradora vê ativos e ocultos, cada foto nasce no próprio trabalho, `anon` só os ativos, e `anon` e cliente comum não criam nem apagam item. Storage: o bucket `portfolio` é público, tem 1 MB e só aceita WebP e JPEG; cliente comum não envia arquivo, a administradora envia. |

Somando: 2 + 9 + 50 + 40 + 39 + 90 + 194 + 192 + 8 + 8 + 11 + 23 + 21 = 687.

### Concorrência: `npm run db:concorrencia`

`supabase/tests/concorrencia/concorrencia.mjs`. O pgTAP roda numa sessão só, então a corrida entre duas sessões de verdade fica neste script. Precisa do banco local sem seed (se houver faixas de outra origem, aborta pedindo `npm run db:reset:vazio`). Só se conecta a `127.0.0.1:54322`: host e porta estão fixos no código, porque o script apaga linhas. Cria a própria massa, apaga tudo no fim (mesmo se um caso falhar) e sai com código 1 se algum caso falhar.

Em cada caso, a sessão A chama `criar_agendamento` e segura a transação por 2 s; a B dispara 300 ms depois e precisa ficar bloqueada até o fim da A (o script confere que ela esperou pelo menos 1,2 s).

1. Mesmo horário, duas clientes: 1 confirma, a outra recebe `HORARIO_INDISPONIVEL`.
2. Horários sobrepostos (10:00 e 10:30, serviço de 60 minutos): 1 confirma.
3. Intervalo de 15 minutos depois do atendimento: 11:00 é recusado e 11:30 aceito, conferido contra o que `horarios_disponiveis` lista.
4. `INSERT` direto, sem a função e sem o travamento: a restrição `EXCLUDE` do banco barra com `23P01`. Prova que as duas barreiras valem cada uma sozinha.
5. A mesma cliente pede dois horários livres em paralelo, a um do limite: só um passa e o outro recebe `LIMITE_AGENDAMENTOS`.

## Backup e restauração: `npm run db:restaurar-teste`

`supabase/backup/restaurar-teste.mjs`. Não é teste de vitest nem de Playwright: é um script que termina com erro se algo falhar. Só roda contra o banco local (confere que a URL é `127.0.0.1`), apaga esse banco no meio do caminho e termina com `npm run db:reset`. Precisa do banco com os dados de exemplo (procura o serviço `gel`) e do Docker, porque o dump e a restauração rodam dentro do container do banco.

1. Cria uma conta com promoções aceitas e um agendamento, pela API.
2. Gera o dump com o mesmo `supabase/backup/dump.sh` do workflow de backup e confere que ele traz as contas, mas não traz sessões, tokens de uso único nem o log de auditoria (que tem IP e e-mail).
3. Confere que `restaurar.sh` recusa um banco hospedado, antes de tocar em qualquer coisa.
4. Recria o banco só com as migrações e confere que a ficha sumiu.
5. Restaura com o `restaurar.sh`, como `supabase_admin`.
6. Confere que ficha, agendamento e consentimentos voltaram iguais e sem duplicar, e que o login com a mesma senha funciona, com o mesmo `user_id`.

Como restaurar uma cópia de verdade: [docs/ops/backup.md](../../docs/ops/backup.md).

## Onde a LGPD está testada

| Direito ou cuidado | Onde |
|---|---|
| Aceite dos termos e da privacidade, com a versão aceita | `020`, `040` e `050` (pgTAP) |
| Promoções só com consentimento, com histórico de cada mudança | `050`; "Meus dados" em `area.spec.ts` |
| Acesso aos dados (função `exportar_meus_dados`, só os da própria cliente; o site não tem mais o botão, a cópia sai por pedido à Rachel) | `050`, `060` |
| Correção dos dados | `050`; `area.spec.ts` |
| Exclusão da conta e anonimização da ficha | `020`, `050`, `090`; `excluir-conta.test.ts`; "Excluir conta" em `area.spec.ts`; apagar ficha manual em `painel.spec.ts` |
| Motivos escritos à mão não sobrevivem à anonimização | `090` |
| Avaliação só com autorização, só com o primeiro nome, e sem comentário nem nome depois da exclusão da conta | `110`; `feedback.spec.ts` |
| Uma cliente nunca vê dados de outra | `060`; `area.spec.ts` |
| Nada de dado pessoal no navegador | `site.spec.ts`, `conta.spec.ts`, `painel.spec.ts` (o que fica no aparelho depois de entrar, sair ou expirar) |
| Retenção informada na política | `site.spec.ts` (24 meses e 30 dias de cópias de segurança) |
| Backup sem sessões nem log de acesso | `restaurar-teste.mjs` |

## Lacunas conhecidas

Só o que confirmei lendo a configuração e os testes:

- Celular físico: os testes de celular rodam em um Pixel 7 emulado, em Chromium (Edge no computador do dono). Não há Safari (WebKit) nem Firefox na configuração do Playwright, então nada prova o comportamento no iPhone ou em outro navegador.
- Produção: nenhum teste roda contra o Supabase de produção. O `deploy` publica e não confere o site publicado. A CSP de produção, com o endereço real do Supabase, só tem o teste unitário do `aplicarCsp`; os testes do navegador usam a origem local.
- Restauração: a restauração só foi provada no banco local. O `restaurar.sh` recusa banco hospedado de propósito. O backup real de produção (workflow `backup.yml`, com criptografia por `age` e rascunho de release) não tem teste automático de ponta a ponta (`tests/backup.test.ts`, no `npm test`, só confere no texto do workflow que a cópia vai para um rascunho e que há limpeza aos 30 dias), e a leitura do arquivo `.age` também não é exercitada pelo `restaurar-teste.mjs`. Além disso, o script escolhe o primeiro container chamado `supabase_db_*`; se houver outro projeto Supabase ligado ao mesmo tempo, ele pode pegar o container errado.
- Limite de tentativas do Auth: só a tradução da mensagem (429) tem teste. Nenhum teste dispara o limite de verdade.
- Desempenho e carga: não há teste de velocidade nem de volume. A concorrência é provada só com duas sessões e o limite de 1000 linhas da lista de clientes só com resposta simulada.
- Os testes do navegador não têm trava própria contra uma URL que não seja local: eles usam a que estiver em `frontend/.env`. O acesso direto ao banco (`consultar`) tem o endereço local fixo no código, o que faria um `.env` apontando para outro lugar falhar, mas só depois de já ter chamado a API.
- Conclusão automática: o `100` prova a função e que a rotina está agendada no `pg_cron`, mas nenhum teste espera o `pg_cron` disparar sozinho. O Storage e o `pg_cron` do projeto hospedado também não têm teste.
- Janela de agenda: os testes do navegador gastam os horários de exemplo. Quando acabam, é preciso rodar `npm run db:reset` à mão.
