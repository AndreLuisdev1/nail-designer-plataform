# Agenda da Rachel

Site de agendamento online de uma nail designer. A cliente escolhe um serviço, vê os horários livres e marca sem trocar mensagens. A dona do estúdio, a Rachel, cuida da agenda, dos serviços, dos horários e das clientes num painel protegido por senha e código TOTP (o código de 6 dígitos de um aplicativo autenticador).

Hoje a Rachel marca tudo por WhatsApp e anota em papel. O projeto troca isso por um sistema em que o horário livre é calculado pelo banco e ninguém reserva o mesmo horário duas vezes. O produto está descrito em [PRODUCT.md](PRODUCT.md).

Um desenvolvedor júnior, que trabalha com Vue, construiu e mantém o projeto para essa cliente real. O site público está em https://rachelferreira-nails.rachel-ferreira-nails.workers.dev. Ele ainda não foi divulgado e está marcado como `noindex` (fora dos buscadores) até os itens da seção "Status" fecharem.

## Capturas de tela

As capturas vêm do site rodando contra o banco local, com os serviços de exemplo do `seed.sql` e clientes inventadas (Ana Souza, Bia Costa, Carla Mendes). Nenhum dado real aparece.

![Página inicial no desktop, com título, serviços e horários livres dos próximos dias](docs/capturas/inicio-desktop.webp)

![Passo "Dia e horário" do agendamento no desktop, com calendário e resumo lateral](docs/capturas/agendar-desktop.webp)

| Início no celular | Escolha de horário no celular |
|---|---|
| ![Página inicial no celular](docs/capturas/inicio-celular.webp) | ![Passo de horários no celular, com calendário e botões Voltar e Continuar](docs/capturas/agendar-celular.webp) |

Painel da Rachel (acesso por senha e código TOTP). As capturas do painel são de 15/12/2026, antes do topo novo: hoje o celular não tem mais a barra de abas embaixo, e as abas ficam no menu lateral (ver "O que já funciona"). Elas serão refeitas com o banco local.

![Agenda da semana no painel, no desktop](docs/capturas/painel-agenda-desktop.webp)

| Agenda no celular | Clientes | Serviços |
|---|---|---|
| ![Agenda do painel no celular](docs/capturas/painel-agenda-celular.webp) | ![Lista de clientes do painel no celular](docs/capturas/painel-clientes-celular.webp) | ![Cadastro de serviços do painel no celular](docs/capturas/painel-servicos-celular.webp) |

## O que já funciona

Site público:

- Início, serviços, portfólio, sobre, contato, privacidade e termos, em tema claro ou escuro (segue o sistema, e o botão do topo troca). Serviços, preços, horários, fotos do portfólio, dados de contato e depoimentos vêm do banco.
- Portfólio com um trabalho por linha: as fotos da mesma unha abrem em leque na própria página, com troca por seta, toque ou arrasto, movido por mola.
- Agendamento em 4 passos (serviço, dia e horário, dados, revisão). Só aparecem horários em que o serviço cabe inteiro, com 15 minutos de folga entre atendimentos e 2 horas de antecedência.
- Cadastro e login por e-mail e senha, dentro do próprio agendamento.
- "Meus agendamentos": próximos e cancelados (o atendimento que já passou some da lista), avaliação do atendimento concluído nos últimos 30 dias, edição de nome e celular, promoções ligadas ou desligadas, troca de senha e exclusão da conta (direitos da LGPD). Cópia dos dados: a cliente pede à Rachel.

Painel da Rachel (`/painel`):

- Sete abas com ícone, num topo igual ao do site, com um traço dourado que desliza até a aba atual. Abaixo de 1024 px as abas e o botão de tema vão para o menu lateral, e "Sair" fica sempre à vista. O painel tem o mesmo movimento do site (tema suave, realce deslizante, entrada em escada), menos o que é de vitrine.
- Agenda por dia e por semana, em cartões com a situação em selo. A reserva confirmada vira "concluído" sozinha, de 10 em 10 minutos, depois do horário de fim; a Rachel ainda troca para "faltou" ou "cancelado".
- Marcar horário para uma cliente nova ou já cadastrada, com seletor de hora (minutos de 5 em 5) e preço editável: digita-se só números, e "18050" vira "R$ 180,50".
- Serviços: criar, editar, desativar e escolher se a duração aparece.
- Horários em faixas por data, com cópia da semana anterior e aviso quando há reserva dentro da faixa.
- Clientes: busca, edição e anonimização de ficha manual, e redefinição de senha com senha provisória.
- Avaliações: a Rachel publica no site ou esconde o que a cliente escreveu.
- Site: fotos do portfólio (adicionar com recorte, editar título e descrição, juntar a foto a outro trabalho pelo campo "Trabalho", ocultar, mudar a ordem, excluir) e dados de contato (WhatsApp, Instagram, e-mail, endereço).

Ainda não existe: cancelar e reagendar pelo site, fotos nas avaliações e dashboard. O site não envia e-mail (nem confirmação, nem lembrete), e isso não está nos planos. A lista completa de pendências está na seção 9 do [DESIGN.md](DESIGN.md).

## Stack

| Camada | Escolha |
|---|---|
| Site | Nuxt 4, Vue 3 e TypeScript, gerado como site estático (`nuxt generate`) |
| Componentes | shadcn-vue (Reka UI), copiados para `frontend/app/components/ui/` |
| Estilo | Tailwind CSS v4 ligado aos tokens de design |
| Banco e login | Supabase: Postgres com RLS (regras de acesso por linha), Auth, Storage (fotos do portfólio), `pg_cron` (rotina que conclui atendimentos) e Edge Functions, em São Paulo |
| Hospedagem | Cloudflare Workers, só com arquivos estáticos |
| Automação | GitHub Actions: verificação, deploy e backup diário |
| Testes | Vitest, Playwright com axe, pgTAP e scripts de Node contra o banco |

O DESIGN.md, seção 6, explica o porquê de cada escolha.

## Decisões de engenharia

**Segurança no banco.** As 12 tabelas têm RLS ligada. Quem escreve na agenda é sempre uma função do banco, nunca o site direto. O painel só aceita quem está em `private.admins`, entrou com o segundo fator (`aal2`) e digitou o código TOTP nos últimos 7 dias. O teste `supabase/tests/060_rls.sql` compara os privilégios de cada papel com o conjunto exato esperado: uma tabela ou permissão nova que ninguém revisou derruba o teste.

**LGPD.** O site coleta só nome, e-mail e celular, e o celular nunca aparece em público. A sessão da cliente fica só na memória do navegador, e os testes conferem que nome, e-mail e celular não vão para o armazenamento nem para a URL. A sessão da Rachel no painel é a exceção, por decisão do dono: fica lembrada no aparelho dela por até 7 dias e some no "Sair". A exclusão de conta roda numa Edge Function que confere o token e apaga só a conta dele: a ficha é anonimizada e os horários futuros são cancelados. Os motivos de cancelamento escritos à mão somem do histórico na anonimização, e o comentário e o nome de uma avaliação também. Uma avaliação só vai ao site com a autorização da cliente e a aprovação da Rachel, e só com o primeiro nome. O site não carrega fonte de terceiros (as fontes são auto-hospedadas) e só tem duas exceções de terceiros: o próprio projeto Supabase e o captcha Cloudflare Turnstile, que aparece só nas telas de entrar (a do painel inclusive) e de criar conta, e só onde a chave está configurada.

**Fuso de São Paulo.** Datas e horários seguem `America/Sao_Paulo`. Os testes do banco rodam duas vezes, com o fuso do servidor em UTC e em `Pacific/Kiritimati` (o mais distante), para pegar erros de data que só aparecem em certo fuso.

**Sem reserva dupla.** Duas barreiras no banco: as funções de agenda se enfileiram com um lock (`pg_advisory_xact_lock`), e uma restrição `EXCLUDE` barra qualquer escrita que sobreponha outra, inclusive a folga de 15 minutos. `npm run db:concorrencia` abre duas sessões reais disputando o mesmo horário e prova cada barreira sozinha.

**Backup criptografado.** Todo dia o GitHub Actions gera um dump do banco, criptografa com `age` e guarda o arquivo por 30 dias num release em rascunho, que só quem tem permissão de escrita no repositório vê. O dump não leva sessões, tokens nem o log de acesso do Auth, e também não leva as fotos do portfólio, que ficam no Storage (as originais devem ficar com a Rachel, porque o painel só envia a foto já recortada). A restauração está provada num Supabase local (`npm run db:restaurar-teste`), e o roteiro está em [docs/ops/backup.md](docs/ops/backup.md).

**Migrações à mão em produção.** O deploy publica só o site; as migrações do `supabase/migrations/` não sobem sozinhas no projeto real e cada uma é rodada no SQL Editor do Supabase. Se o site pedir uma coluna ou função que o banco não tem, o painel avisa que falta aplicar uma migração, em vez de mostrar "Algo deu errado".

**Custo de R$ 0.** Só planos gratuitos: Cloudflare Workers, Supabase Free e GitHub Actions. O mesmo workflow do backup mantém o projeto Supabase ativo, porque o plano gratuito pausa projetos parados.

**Tokens de design como fonte única.** Cores, fontes, espaços, raios e sombras ficam em `design-system/tokens.json`. O comando `npm run tokens` gera o `tokens.css`, que o Tailwind e o shadcn-vue leem. `npm run check:tokens` falha se houver cor em hex ou `px` solto no código, e `npm run check:contrast` confere o contraste WCAG AA de 56 pares de cor.

**Testes em camadas.** Cada camada prova uma coisa diferente:

| Camada | Tamanho |
|---|---|
| Unidade (Vitest) | 308 testes em 29 arquivos |
| Navegador (Playwright, celular e desktop, com axe) | 130 testes, 260 execuções |
| Banco (pgTAP, nos dois fusos) | 687 verificações em 13 arquivos |
| Concorrência entre sessões reais | 5 casos |
| Cadastro e login sem navegador | 5 casos |
| Backup e restauração (só local) | 1 script |

As contagens foram conferidas em 19/12/2026: a de unidade rodando o Vitest, a de navegador listando os testes do Playwright (`playwright test --list`, sem rodá-los) e a de banco somando o `plan()` de cada arquivo pgTAP, sem executá-los. O que cada teste garante está em [frontend/tests/README.md](frontend/tests/README.md). Tudo isso, menos o teste de restauração, roda no CI (`.github/workflows/ci.yml`) em todo pull request. A `main` só recebe mudança por pull request com os checks `verificar` e `banco` verdes.

## Como o projeto foi feito com o Claude Code

O código foi escrito com o Claude Code, com o desenvolvedor decidindo e revisando. O que mantém o trabalho sob controle está no repositório:

- **`CLAUDE.md`:** as regras do projeto, lidas em toda sessão. Só shadcn-vue para componentes, Tailwind só com tokens, nada de valor solto, revisão de segurança e de LGPD antes de fechar uma feature.
- **Plugins:**
  - `superpowers` conduz o fluxo: brainstorm, spec, plano, TDD, execução por tarefas com subagentes e revisão a cada tarefa.
  - `ponytail` mantém o código mínimo e exige justificar o que se adiciona.
- **Skills em `.claude/skills/`** (as do Emil Kowalski têm licença MIT, no `LICENSE` de cada pasta):
  - Interface e movimento, do Emil Kowalski: `emil-design-eng`, `apple-design`, `animate`, `animation-performance`, `break-ui`, `mobile-native`, `review-animations`, `prototype`, `learn-taste`, `ask-emil`.
  - Revisão: `impeccable`, `frontend-security`, `review-security`.
  - Domínio: `design-system`, `lgpd`, `ui-styling` (só como referência de Tailwind).
- **Agente `documentador`:** escreve e revisa a documentação em português, sem os cacoetes de texto gerado por IA.
- **Revisão por camadas:** cada tarefa do painel passou por revisão de especificação e de código, e as tarefas sensíveis também por `frontend-security`, `review-security` e `lgpd`. Várias correções vieram daí, por exemplo: a administradora não pode ter a senha redefinida pelo painel, e o motivo de cancelamento escrito à mão some quando a ficha é anonimizada.

## Como rodar no computador

Precisa de Node 22 (a versão do CI), npm e Docker ligado. No Windows, a pasta `bin` do Docker pode precisar estar no PATH. Todos os comandos rodam dentro de `frontend/`:

```bash
cd frontend
npm install
npm run db:start    # sobe o Supabase local (Postgres, Auth, API e as Edge Functions)
npm run db:reset    # recria o banco com os dados de exemplo
npm run db:env      # grava frontend/.env (fora do git) com a URL e a chave públicas do banco local
npm run dev         # http://localhost:3000
```

Sem o `db:env`, as telas de serviço mostram "Tentar de novo". O `db:start` sobe todos os serviços do Supabase; o CI sobe só os necessários, e o comando está em [frontend/tests/README.md](frontend/tests/README.md).

### Entrar no /painel local

O banco local nasce sem administradora: o `seed.sql` só traz serviços, faixas de horário e dados de exemplo. Para abrir o painel, crie uma conta, torne-a administradora e ative o código TOTP. Com o banco no ar (`db:start`, `db:reset`, `db:env`) e o `npm run dev` rodando:

1. **Crie a conta.** No Supabase local não há confirmação de e-mail, então o cadastro vale na hora. Pelo terminal (bash), dentro de `frontend/`:

   ```bash
   . ./.env
   curl -s -X POST "$NUXT_PUBLIC_SUPABASE_URL/auth/v1/signup" \
     -H "apikey: $NUXT_PUBLIC_SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
     -d '{"email":"rachel@local.test","password":"senha-local-123","data":{"aceite_termos":true}}'
   ```

   Se preferir, crie o usuário no Studio (http://127.0.0.1:54323, "Authentication") ou pelo cadastro do próprio site, na etapa "Seus dados" do agendamento.
2. **Torne a conta administradora.** No SQL Editor do Studio, ou no `psql` (`psql postgresql://postgres:postgres@127.0.0.1:54322/postgres`), rode:

   ```sql
   insert into private.admins (user_id) select id from auth.users where email = 'rachel@local.test';
   ```
3. **Entre.** Abra http://localhost:3000/painel e entre com o e-mail e a senha. Na primeira vez aparece "Ativar o código", com um QR code e uma chave escrita. Leia o QR code num aplicativo autenticador (no computador, qualquer um que aceite a chave serve), digite o código de 6 dígitos e clique em "Ativar e entrar". A agenda abre.
4. **Nas próximas vezes**, o painel pede a senha e o código. A sessão fica lembrada no navegador por até 7 dias, e "Sair" apaga na hora.

O `npm run db:reset` recria o banco e apaga a conta, o fator TOTP e a linha de administradora: depois dele, repita os passos 1 a 3. O captcha do Turnstile não aparece no local (a chave fica vazia no `.env`). Os testes do navegador criam a própria administradora e calculam o código sozinhos, sem passar por aqui. O roteiro do projeto real, que cria a conta pelo painel do Supabase e nunca pelo site, está no passo 12 de [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md).

### Comandos

| Comando | O que faz |
|---|---|
| `npm test` | Testes de unidade |
| `npm run test:e2e` | Gera o site e roda os testes no navegador. Precisa do banco local no ar |
| `npm run db:test` | Recria o banco sem dados de exemplo e roda o pgTAP nos dois fusos. Depois, rode `npm run db:reset` |
| `npm run db:concorrencia` | Corrida entre duas sessões. Exige o banco sem dados de exemplo (`npm run db:reset:vazio`) |
| `npm run db:cadastro` | Cadastro e login por senha, sem navegador |
| `npm run db:restaurar-teste` | Backup e restauração no banco local. Apaga o banco local e termina com `db:reset` |
| `npm run lint` e `npm run typecheck` | Qualidade do código |
| `npm run check:contrast` e `npm run check:tokens` | Contraste e tokens |
| `npm run generate` | Gera o site estático em `frontend/.output/public` |

## Pastas e documentos

```
frontend/          o site (Nuxt 4), com package.json próprio
  app/pages/       uma página por endereço, inclusive /painel
  app/features/    agendamento, conta da cliente, painel, avaliações, contato e portfólio
  app/components/  layout e ui (shadcn-vue)
  app/composables/ estado compartilhado (painel, tema, topo, Supabase)
  tests/e2e/       testes no navegador
design-system/     tokens.json (fonte única), tokens.css (gerado), logos e guia visual
supabase/          migrações, testes pgTAP, Edge Functions e scripts de backup
docs/              produto, operação, capturas e specs
.github/workflows/ ci.yml (verificação e deploy) e backup.yml
```

| Documento | Conteúdo |
|---|---|
| [PRODUCT.md](PRODUCT.md) | Quem usa, para quê, o que a marca promete |
| [DESIGN.md](DESIGN.md) | Visual, tom de voz, componentes, stack, fluxo de trabalho e pendências |
| [docs/product/REQUIREMENTS.md](docs/product/REQUIREMENTS.md) | Requisitos funcionais e não funcionais |
| [docs/product/MODELAGEM-BANCO.md](docs/product/MODELAGEM-BANCO.md) | Tabelas, RLS, funções, migrações e decisões do banco |
| [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md) | Roteiro do projeto Supabase e lista do que falta antes de abrir para clientes |
| [docs/ops/backup.md](docs/ops/backup.md) | Backup, como abrir e restaurar uma cópia |
| [docs/ops/incidente.md](docs/ops/incidente.md) | O que fazer se houver vazamento |
| [frontend/tests/README.md](frontend/tests/README.md) | O que cada teste garante |
| [docs/superpowers/](docs/superpowers/) | Specs (decisões e riscos) de cada fatia (banco, front da cliente, painel) |

Para ler o código por onde ele é mais interessante: `supabase/migrations/20261201000600_agendar.sql` (reserva), `supabase/tests/060_rls.sql` (permissões), `supabase/tests/concorrencia/concorrencia.mjs` (corrida) e `supabase/functions/excluir-conta/handler.ts` (exclusão de conta).

## Status

A versão 1.0 técnica está no ar, ligada ao projeto Supabase real. A versão 1.1 (painel redesenhado, conclusão automática, avaliações, contato e portfólio editáveis) está no ar desde 07/12/2026, com as quatro migrações dela aplicadas no projeto real. A decisão de divulgar o endereço é do dono, e o roteiro ([docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md), passo 15) lista o que fecha antes disso. Os itens abertos hoje:

- Os textos de privacidade e de termos são rascunhos e precisam de revisão profissional, inclusive sobre a transferência internacional de dados (Supabase, GitHub e Cloudflare são empresas do exterior).
- Faltam o acordo com quem cuida do sistema, o registro das operações de tratamento, a regra de retenção de 24 meses (a rotina não existe) e o prazo dos registros de acesso do login.
- O retrato da Rachel e o texto da página "Sobre" ainda são de exemplo, rotulados no site. As fotos reais do portfólio já estão no banco de produção (importadas em 19/12/2026, com a autorização das clientes) e a Rachel as edita em `/painel/site`; a prévia em `frontend/public/portfolio-previa` só aparece se o banco ficar sem fotos.
- Os testes de navegador rodam só em Chromium (Pixel 7 emulado e desktop). Não há Safari nem Firefox.
- A restauração do backup está provada só no banco local, não no projeto hospedado.

O repositório tem 25 migrações. As 23 primeiras foram aplicadas no projeto real pelo dono (a última delas em 07/12/2026), e a 24ª, `20261218000100_portfolio_trabalho` (coluna `trabalho` do portfólio), foi rodada no SQL Editor em 19/12/2026, depois de o portfólio quebrar sem ela. A 25ª, `20261223000100_agendar_confere_preco`, tem de ser rodada antes de o site que a usa ser publicado: sem ela, agendar falha. Dois pontos não foram conferidos na fonte: se as duas Edge Functions estão publicadas (o DESIGN.md registra como informado pelo dono) e se o workflow de backup já rodou no GitHub (a confirmar na aba Actions).

## Licença

MIT, em [LICENSE](LICENSE). Os ícones (Lucide, licença ISC) e as fontes (Cinzel, Fraunces e Jost, SIL Open Font License 1.1) têm licença própria.
