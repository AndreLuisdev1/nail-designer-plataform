# Painel da Rachel — design

Status em 06/12/2026: implementado (rotas `/painel`, `/painel/marcar`, `/painel/servicos`, `/painel/horarios` e `/painel/clientes`) e publicado, segundo o dono. Este arquivo é o registro das decisões de 02/12. As frases "ainda não publicado" descrevem aquele dia. Continua por fazer: a escolha do visual das telas com `/prototype`.

Data: 02/12/2026. Requisitos cobertos: RF-20 (com mudança, abaixo), RF-22, RF-23, RF-27 e a parte de clientes do RNF-01; recuperação de senha pela Rachel (decisão de 01/12, RF-11); exclusão de ficha manual (LGPD, art. 18). Base: o banco do núcleo (`supabase/migrations/`, já aplicado no projeto real) e o front da cliente (`feat/front-cliente`, ainda não publicado).

## Intenção

Hoje a Rachel não tem como ver quem agendou, nem cadastrar serviços e horários, a não ser pelo SQL Editor do Supabase. O site não pode abrir para clientes assim. Este painel dá a ela, no celular, o que precisa para operar sozinha:

1. cadastrar e editar os serviços (nome, descrição, preço, duração e se a duração aparece para a cliente);
2. preencher, semana a semana, as faixas de horário em que atende;
3. ver as reservas por dia e por semana e mudar a situação de cada uma;
4. marcar horário para quem combinou pelo WhatsApp;
5. ver as clientes, corrigir fichas manuais, apagar ficha manual a pedido e redefinir a senha de quem esqueceu.

Decisões do dono nesta conversa (02/12/2026):

- **Horários semana a semana**, em **faixas** ("terça 09:00–12:00"), não em horários de início soltos. O sistema divide a faixa pela duração do serviço, como já faz hoje.
- **Faixas com data**: cada faixa vale para um dia do calendário. O horário fixo que se repete toda semana (`expediente`) deixa de existir. Um botão "copiar a semana anterior" evita digitar tudo de novo.
- **Duração obrigatória** no serviço (o sistema precisa dela), com a opção **"mostrar a duração para a cliente"**, que a Rachel liga ou desliga por serviço.
- **Preço** definido por ela. **Todos os campos** do serviço são editáveis.
- **Escopo completo** do painel (opção 3): agenda com mudança de situação, reserva feita por ela, lista de clientes.

## Metas

- A Rachel opera a agenda inteira pelo celular, sem SQL.
- Mudar serviço ou faixa nunca altera uma reserva já feita (a reserva guarda preço, duração e intervalo do momento em que foi feita; isso já existe).
- Nenhuma tela do painel mostra dado de cliente sem a sessão de administradora com o segundo fator (aal2).
- O site da cliente continua funcionando igual, só passando a ler as faixas com data e a respeitar "mostrar duração".

## Fora do escopo

- Pedidos de cancelamento e reagendamento feitos pela cliente (RF-14, RF-25), cupons (RF-24), dashboard (RF-30), feedbacks e portfólio (RF-02, RF-15, RF-28, RF-29): fatias próprias depois.
- Tela de bloqueios pontuais (a tabela `bloqueios` continua e continua sendo respeitada; com faixas por data, a Rachel bloqueia um período tirando ou encurtando a faixa).
- Mais de uma administradora, papéis, auditoria de quem mudou o quê além do `historico_status` que já existe.
- Avisos por e-mail ou WhatsApp (não há SMTP).
- Mudar as regras gerais pelo painel (`configuracoes`: intervalo entre atendimentos, passo, antecedência, limite de 3 reservas): continuam pelo SQL, com os valores padrão.

## Anti-metas

- Qualquer dado de cliente acessível sem aal2, ou chave de servidor (`service_role`/secret) no navegador.
- Uma mudança de faixa ou de serviço que cancele ou mova reservas existentes sem a Rachel pedir.
- Guardar dado pessoal no navegador (a regra do projeto vale também para a Rachel).

## Restrições

- As mesmas do front da cliente: site estático Nuxt no Cloudflare, sem servidor próprio; cliente Supabase único só em memória; shadcn-vue e Tailwind só com tokens (`CLAUDE.md`); custo R$ 0; textos em português do Brasil.
- Administradora = linha em `private.admins` **e** sessão aal2 (`private.eh_admin()`); vale para RLS, views e funções. Já existe e não muda.
- Visual: o projeto exige escolher a aparência das telas novas com `/prototype` (o dono chama). O construtor monta o fluxo com os componentes existentes e para antes de polir o visual, para essa escolha.
- **Sessão da Rachel lembrada no aparelho dela** (decisão do dono, 02/12/2026): o painel usa um cliente Supabase próprio, com `persistSession: true` e uma chave de armazenamento separada da do site; o cliente do site da cliente não muda (só memória). Validade máxima de 7 dias contada no aparelho (o plano gratuito não limita a duração da sessão no servidor): passado o prazo, o painel sai sozinho e pede senha e código de novo. "Sair" apaga a sessão guardada. O painel nunca guarda dados de clientes no navegador. Já registrado em `DESIGN.md`, `REQUIREMENTS.md` (RF-11) e na política de privacidade.

## Abordagens consideradas

**Para os horários (decidido pelo dono): A. Faixas com data.** Tabela nova de faixas por dia; a semana fixa sai; "copiar a semana anterior". Mais simples de entender e de construir. Custo: semana sem faixa não oferece horário.
B. Semana padrão com ajustes: descartada pelo dono (dois conceitos, mais regras).

**Para onde fica o painel (decisão minha): no mesmo site, em `/painel`.** Reaproveita cliente Supabase, componentes, CSP, deploy e testes. Um app separado dobraria a manutenção sem ganho. A rota tem `noindex` e não aparece no menu.

## O que muda no banco (migrations novas; o projeto real recebe por `db push --remote`)

1. **Faixas com data**: tabela nova (nome sugerido `faixas_atendimento`: `data`, `hora_inicio`, `hora_fim`), sem segundos, `hora_fim > hora_inicio`, sem sobreposição no mesmo dia (EXCLUDE). Leitura pública (como `expediente` hoje); escrita só da admin. `private.slots_livres` passa a gerar horários a partir dela em vez de `expediente`. O teto `dias_abertos` (30 dias) continua valendo.
2. **`expediente` sai** (tabela, política, testes e o uso no site). O projeto real não tem linhas nela.
3. **Serviço**: coluna `mostrar_duracao boolean not null default true`. O site da cliente esconde a duração quando `false`.
4. **Exclusão de ficha manual**: função de admin que anonimiza uma ficha `origem = 'manual'` sem conta (mesmo resultado da anonimização existente: sem nome, celular e e-mail, com `anonimizado_em`; reservas passadas ficam, futuras são canceladas).
5. **Sem mudança** nas funções que já servem o painel: `admin_criar_agendamento` (aceita fora da grade e no passado, de propósito), `admin_alterar_status`, `admin_atualizar_cliente_manual`, `admin_vincular_cliente`, as views `agenda_admin` e `resumo_clientes`, e a escrita direta em `servicos` e `categorias_servico` pela RLS de admin.
6. O `seed.sql` local passa a criar faixas para os próximos dias a partir da data em que roda (os testes e2e dependem de haver horários).

## O painel (telas)

- **Entrar**: e-mail e senha; depois o código de 6 dígitos do aplicativo autenticador. Na primeira vez, a tela de ativação mostra o QR code e pede um código para confirmar (Supabase MFA TOTP). Sem aal2 ou sem linha em `private.admins`, o painel não mostra nada além de "acesso só da administradora".
- **Agenda**: dia e semana (domingo a sábado), com navegação entre semanas. Cada reserva mostra horário, serviço, nome e celular (link para o WhatsApp). Ações: concluído, faltou, cancelado (pede confirmação; motivo opcional), e voltar para confirmado quando o banco permitir. Reservas criadas desde a última visita aparecem destacadas (a marca da "última visita" pode ficar no navegador: é só uma data, não é dado pessoal).
- **Marcar horário**: escolhe serviço, dia e hora (sugere os horários livres, mas aceita outro), e uma cliente existente (busca por nome ou celular) ou uma nova só com nome e celular. Preço pré-preenchido com o do serviço, editável.
- **Serviços**: lista com ativos e inativos; criar e editar todos os campos (nome, nome curto, descrição, preço em reais, duração, mostrar duração, categoria, ordem, ativo). Categoria: escolhe uma existente ou cria nova pelo nome. Serviço com reservas não se apaga, só se desativa.
- **Horários da semana**: escolhe a semana; para cada dia, adiciona, edita e remove faixas. "Copiar a semana anterior" copia as faixas para a semana escolhida (se ela já tiver faixas, pergunta antes de substituir). Tirar uma faixa com reserva dentro não mexe na reserva; o painel avisa que ela existe.
- **Clientes**: lista com busca, contato e número de reservas (`resumo_clientes`); a ficha mostra o histórico. Ficha manual: editar nome, celular e e-mail; apagar (anonimizar) a pedido. Cliente com conta: botão **"redefinir senha"**.

## Redefinir senha (Edge Function nova)

Função `redefinir-senha`, chamada pelo painel com o token da Rachel. Confere que quem chama é admin com aal2 (pela própria função do banco, com o token dela), gera uma senha provisória forte, troca a senha da cliente (`auth.admin.updateUserById`, chave de servidor só dentro da função) e devolve a senha provisória **uma vez**, para a Rachel mandar pelo WhatsApp depois de conferir que o celular bate com a ficha. Não registra senha, e-mail nem token em log. A cliente troca a senha em "Meus dados" (já existe). Encerrar as sessões antigas da cliente ao redefinir: o construtor confere se a API permite e faz, se permitir.

## Site da cliente

- Lê as faixas com data no lugar do horário fixo (via `horarios_disponiveis`, sem mudança de assinatura).
- Esconde a duração onde ela aparece (lista de serviços, assistente, resumo, "Pronto", próximos horários) quando `mostrar_duracao` é falso.
- Página de contato: o cartão de horários de atendimento vira um convite para ver os horários livres em `/agendar`.
- Textos de privacidade e termos: acrescentar que a Rachel pode redefinir a senha a pedido (o que vê e o que não vê) e que ela usa um painel com acesso aos dados das clientes. O construtor marca para a revisão jurídica, sem inventar fatos.

## Testes

- pgTAP: faixas (sobreposição, leitura pública, escrita só admin com aal2), `slots_livres` a partir das faixas (inclusive borda de dia, fuso e faixa sem espaço para a duração), `mostrar_duracao`, anonimização de ficha manual, e os testes que hoje usam `expediente` migrados.
- e2e: entrar no painel com TOTP (o segredo do fator vem do enroll no próprio teste), cada tela principal, e o efeito no site da cliente (faixa nova aparece como horário; serviço com duração escondida). Sem conta admin com aal2, nenhuma rota de dados responde.
- Edge Function: unitário no padrão de `excluir-conta` (handler puro, dependências injetadas) e um e2e real local.

## Riscos

- Semana esquecida = site sem horários naquela semana. O painel mostra, na tela de horários, quais das próximas semanas estão vazias.
- Sessão lembrada: quem pegar o aparelho da Rachel desbloqueado entra no painel. Risco aceito pelo dono; mitigado pela validade de 7 dias e pelo "Sair".
- TOTP no plano gratuito do Supabase: confirmado pelo dono em 02/12/2026 (ligado em Authentication, Multi-Factor, no projeto real).
- O e2e com TOTP precisa gerar códigos a partir do segredo (sem dependência nova, se possível: o algoritmo cabe em poucas linhas com `crypto`).
- Redefinir senha dá à Rachel o poder de entrar na conta da cliente (ela sabe a senha provisória). Precisa estar na política e no acordo do art. 39.

## Respostas à leitura do construtor (decisões minhas, marcadas para o dono conferir)

- **Conta da Rachel**: criada à mão, como no roteiro (`docs/ops/projeto-supabase.md`, passo 12: usuário pelo painel do Supabase e `insert` em `private.admins` pelo `id`). O site nunca cria administradora. Localmente, o e2e cria a conta admin com a chave de serviço e um `insert` pelo `pg`, no padrão dos testes atuais.
- **Fuso**: tudo em `America/Sao_Paulo` (RNF-22), como `slots_livres` já faz; "hoje" e os limites da semana do painel vêm desse fuso, nunca do relógio do aparelho.
- **Faixas no passado e longe demais**: o painel só cria ou edita faixas de hoje em diante (regra na tela e na função/política, com teste). Faixas além de `dias_abertos` são aceitas, com um aviso de que o site só mostra os próximos 30 dias.
- **Tirar faixa com reserva**: escrita direta pela RLS de admin. Antes de salvar, o painel consulta `agenda_admin` e, se houver reserva no trecho, pede confirmação dizendo quais; não bloqueia e não mexe na reserva.
- **Copiar a semana anterior**: copia só para os dias de hoje em diante; se a semana de destino já tiver faixas, pede confirmação antes de substituir, avisando de reservas que ficariam fora de faixa.
- **Semanas vazias**: a tela de horários mostra as próximas 4 semanas e marca as que não têm nenhuma faixa.
- **Virada do `expediente` para as faixas**: o site novo ainda não foi publicado, e o projeto real não tem linhas em `expediente`. Ordem: `db push` das migrations do painel, a Rachel preenche serviços e faixas pelo painel, e só então o PR final publica o site. Até lá, `/agendar` sem horário é esperado.
- **Função `redefinir-senha`**: publicada à mão como a `excluir-conta` (`supabase functions deploy … --use-api`), com o mesmo padrão de teste unitário e e2e local (o stack local já serve funções; o CI já sobe o `edge-runtime`). Se a API não permitir encerrar as sessões antigas da cliente, segue sem isso, e o texto de privacidade diz que a senha provisória vale a partir dali e a sessão antiga expira sozinha.
- **Anonimizar ficha manual**: recusa ficha com conta (essas usam a exclusão de conta da própria cliente).

## Deixado ao construtor

Nomes de tabelas, colunas, funções e componentes (os sugeridos acima podem mudar), a divisão em fatias e PRs, a forma exata das telas até a escolha visual com `/prototype`, e como o e2e cria a conta admin local.
