# Front da cliente ligado ao Supabase — design

Status em 06/12/2026: implementado e publicado, menos o que a seção "Fora do escopo" lista. A fatia 5 (projeto real e publicação) foi feita, segundo o dono. Este arquivo é o registro das decisões de 01/12. Dois trechos descrevem o estado daquele dia e foram superados: a tabela `expediente` foi trocada por `faixas_atendimento` (spec do painel, 02/12), e a recuperação de senha pela Rachel já existe (função `redefinir-senha`). O estado atual está em `DESIGN.md` e em `MODELAGEM-BANCO.md`.

Data: 01/12/2026. Revisado no mesmo dia: o login passou de código por e-mail para **e-mail e senha, sem confirmação por e-mail e sem SMTP** (decisão do dono, substitui a de 30/11). Requisitos cobertos: RF-01, RF-10 a RF-13, RF-16 (menos troca de e-mail), RNF-02, RNF-04, RNF-06, RNF-07. O banco que esta fase consome está em `supabase/migrations/` e descrito em `docs/product/MODELAGEM-BANCO.md`.

## Intenção

Hoje o site é uma demonstração: serviços, horários e cupom são dados fictícios e nada do que a cliente preenche é enviado. Esta fase liga o site ao banco que já existe, para a cliente conseguir, de ponta a ponta:

1. escolher um serviço e ver os horários **reais** da Rachel;
2. criar a conta (ou entrar) com e-mail e senha, dentro da etapa "Seus dados", sem confirmação por e-mail;
3. confirmar o agendamento, que fica gravado no banco;
4. voltar depois em `/meus-agendamentos` para ver o que marcou, corrigir seus dados e exercer os direitos da LGPD.

O motivo de ser senha e não código por e-mail: o site não passa a depender de envio de e-mail (e, portanto, de domínio próprio e SMTP). O custo, que o dono aceitou, está em "Riscos": o e-mail da cliente não é verificado e não há recuperação de senha.

## Metas

- Fluxo de agendamento da cliente funcionando contra o Supabase local (Docker), testado de ponta a ponta.
- Nenhum dado fictício de agenda sobra no código do site.
- A sessão da cliente vive só na memória do navegador (RF-11, RNF-04): recarregar a página pede e-mail e senha de novo.
- Cada fatia é um PR pequeno e verde.

## Fora do escopo (desta fase)

- **Cupom.** O banco de cupons é uma fatia futura. O campo de cupom sai do fluxo junto com `aplicarCupom`. (Em 07/12/2026 os cupons saíram dos planos.)
- **Cancelar e reagendar** (RF-14, RF-25). Dependem de fatia própria no banco. A lista de agendamentos mostra o status e nada mais.
- **Feedback e portfólio dinâmico** (RF-02, RF-03, RF-15). Portfólio e fotos continuam estáticos, com os selos de exemplo que já têm.
- **Troca de e-mail** pela cliente. O e-mail vem do Auth, e o banco sincroniza a ficha com ele; sem confirmação por e-mail, mudá-lo livremente piora o risco de e-mail não verificado; fica para depois. Nome e celular são editáveis.
- **Recuperação de senha e qualquer e-mail enviado pelo site** (confirmação, aviso de agendamento). Sem SMTP nada disso existe; "Esqueci minha senha" orienta a falar com a Rachel, e a redefinição pela Rachel entra no plano do painel (ver "Riscos").
- **Painel da Rachel.**
- **Anti-abuso além dos limites do Supabase** (captcha). Registrado como risco.

## Anti-metas

- Guardar qualquer dado pessoal em `localStorage`, `sessionStorage`, cookie ou URL.
- Qualquer chave secreta no código do site. Só a chave pública (`anon`) vai para o navegador; `service_role` nunca.
- Mensagem de login que revele se o e-mail existe: o erro é sempre "e-mail ou senha incorretos". (O cadastro com e-mail já usado revela isso inevitavelmente; ver "Riscos".)
- Deixar o site publicado quebrado no meio do caminho.

## Restrições

- **Custo: R$ 0, sempre.** Só planos gratuitos: Cloudflare Workers (site), Supabase Free (banco e Auth), GitHub Actions (CI, backup e rotina que mantém o projeto ativo). Nada que exija cartão, domínio pago ou plano pago.
- Site estático no Cloudflare: não há servidor próprio. O navegador fala direto com o Supabase.
- `CLAUDE.md`: só shadcn-vue adicionado pela CLI, Tailwind só com tokens, sem valores soltos, animações pelas skills e tokens de movimento.
- A CSP atual (`frontend/public/_headers`) tem `connect-src 'self'`: precisa liberar a origem do Supabase.
- O banco define os códigos de erro (`P0001`): `NAO_AUTENTICADA`, `DADOS_INCOMPLETOS`, `EMAIL_NAO_CONFIRMADO`, `ACEITE_PENDENTE`, `SERVICO_INDISPONIVEL`, `LIMITE_AGENDAMENTOS`, `HORARIO_INDISPONIVEL`, `NOME_INVALIDO`, `CELULAR_INVALIDO`. A tela traduz cada um em mensagem clara em português.
- Auth com `enable_confirmations = false`: o Auth marca o e-mail como confirmado já no cadastro, então as verificações `EMAIL_NAO_CONFIRMADO` do banco continuam passando sem migration. O plano prova isso com teste antes de depender dele.
- Senha mínima de 8 caracteres, configurada no Auth (local e real).
- Fuso sempre `America/Sao_Paulo`; o banco já devolve `data` e `hora` no fuso certo.

## Abordagens consideradas

**A. Fatias pequenas contra o banco local, branch de integração (escolhida).** Quatro fatias de código, cada uma num PR para `feat/front-cliente`; um PR final para `main` só quando o projeto Supabase real existir. Troca: `main` fica com o site de exemplo por mais tempo e a branch precisa se manter em dia com a `main`; em troca nunca se publica um site quebrado.

**B. Projeto real primeiro, fatias direto na `main`.** O site passa a ser real desde a primeira fatia. Descartada: qualquer visita já geraria dado real de cliente antes de o backup estar funcionando.

**C. Um PR único no fim.** Descartada: impossível de revisar.

## Decisões

### Cliente Supabase
- Dependência nova: `@supabase/supabase-js`. Justificativa: cuida do Auth por e-mail e senha (`signUp`, `signInWithPassword`), das chamadas às funções e das consultas; reescrever isso à mão seria mais código e mais risco.
- Um único cliente, criado uma vez, com `persistSession: false` e `detectSessionInUrl: false`. A sessão fica na memória do módulo: sobrevive à navegação dentro do site (ir de `/agendar` para `/meus-agendamentos` sem pedir a senha de novo), não sobrevive a recarregar a página.
- URL e chave pública entram por `runtimeConfig.public` (variáveis `NUXT_PUBLIC_SUPABASE_URL` e `NUXT_PUBLIC_SUPABASE_ANON_KEY`). Um `.env.example` traz os valores do ambiente local; no deploy, entram como variáveis do repositório (não são segredos).
- Origem do Supabase liberada em `connect-src` da CSP.

### Serviços e horários
- Serviços: leitura direta da tabela `servicos` como anônimo (a política `servicos_ativos_publico` já permite só os ativos). Busca no navegador, em tempo de execução, com esqueleto de carregamento — assim valor ou serviço alterado pela Rachel aparece sem novo deploy (RF-01). Minha escolha: não buscar na hora do build, porque isso exigiria redeploy a cada alteração.
- Horários: `horarios_disponiveis(servico, de, ate)` sem `de`/`ate` (o banco usa hoje até o último dia aberto). O front agrupa por dia; o calendário só habilita dias com horário. Escolher outro serviço rebusca.
- A página inicial (`ProximosHorarios`) e a página de contato (horário de atendimento) passam a vir do banco também; o construtor confere se a tabela de expediente é legível por anônimo e, se não for, acrescenta a política em migration nova (com teste pgTAP).

### Etapa "Seus dados" (conta e entrada embutidas)
A etapa tem duas abas: **"Primeira vez"** e **"Já tenho conta"**.
1. **Primeira vez:** nome, e-mail, celular, senha, aceite dos termos e da política (obrigatório) e promoções (opcional, desmarcado). `signUp({email, password, options: {data: {nome, celular, aceite_termos, aceite_promocoes}}})`: o gatilho `ao_criar_usuario` do banco já cria a ficha e grava os aceites na mesma operação. Como a confirmação está desligada, a sessão abre na hora.
2. **Já tenho conta:** e-mail e senha, `signInWithPassword`. Depois de entrar, o site chama `aceitar_termos_vigentes()` (cobre versão nova dos termos) e, se a ficha estiver sem nome ou celular, `atualizar_meus_dados`. Erro de login é sempre "e-mail ou senha incorretos".
3. "Esqueci minha senha" mostra a orientação de falar com a Rachel (link do WhatsApp). Não há recuperação automática.
4. Etapa "Revisão": `criar_agendamento(servico, data, hora)`. `HORARIO_INDISPONIVEL` recarrega os horários e leva a cliente de volta à escolha com mensagem clara; os demais erros viram mensagem no próprio lugar.
- Se já há sessão aberta (ela voltou uma etapa), a etapa mostra "Você entrou como …" em vez de pedir tudo de novo, com opção de sair e usar outra conta.
- Cadastro com e-mail já usado devolve "esse e-mail já tem conta, entre na aba 'Já tenho conta'".
- Os limites de tentativa são os do Supabase Auth (RNF-07).

### `/meus-agendamentos`
- Sem sessão: formulário de e-mail e senha (o mesmo componente da etapa "Seus dados"). Com sessão: lista da view `meus_agendamentos` (futuros e passados, com status e valor), "Meus dados" (nome e celular editáveis, e-mail só leitura), "Alterar senha" (`auth.updateUser`, já que não há recuperação por e-mail), consentimento de promoções (liga/desliga), "Baixar meus dados" (`exportar_meus_dados`, gera um JSON no navegador) e "Excluir minha conta".
- **Excluir conta** precisa de uma Edge Function `excluir-conta` (usa `service_role`, só no servidor): confere o token da cliente e apaga o usuário no Auth (`auth.admin.deleteUser`). Só isso: o gatilho `clientes_desvinculado` anonimiza a ficha e cancela os futuros na mesma transação do Auth, então a exclusão é atômica e, se falhar, a cliente pode tentar de novo (chamar `anonimizar_conta` antes baniria a conta e travaria a nova tentativa). Incluída nesta fase porque o direito do art. 18 precisa existir antes de haver dado real. Se atrasar, é a primeira coisa a sair para uma fatia própria; o resto não depende dela.

### Limpeza do que é fictício
- Saem: `data/agenda-exemplo.ts`, `horariosLivres`, `proximosDias`, `aplicarCupom`, `reservasDeExemplo`, o campo de cupom, `data/servicos.ts` (se tudo passar a vir do banco), os selos "Exemplo" ligados a agenda e serviços, o texto do rodapé "nada do que você preenche é enviado ou guardado" (passa a ser falso) e os testes desses itens.
- Ficam: selos do portfólio e fotos, e-mail e Instagram da marca (ainda são exemplos), `noindex` do layout (só sai no go-live).
- `privacidade.vue` e `termos.vue` são revisados para refletir o tratamento real (o que se coleta, para quê, por quanto tempo — 24 meses, e os direitos), com a skill `lgpd`.

### Testes
- Unitários (vitest): tradução dos códigos de erro, agrupamento de horários por dia, validações.
- E2E (Playwright) contra o Supabase local com seed: escolher serviço → horário → cadastro → confirmar → aparece em `/meus-agendamentos`; entrar com conta existente; senha errada; e-mail repetido no cadastro; horário tomado por outra cliente; recarregar pede e-mail e senha de novo; nada em `localStorage`/`sessionStorage`. Os e2e atuais que dependem do mock são reescritos.
- CI: o e2e passa a precisar do stack local, com o mesmo molde do job `banco`.

## Fatias

1. **Fundação e leitura:** (a decisão de login já está registrada em `REQUIREMENTS.md` e `DESIGN.md`) desligar a confirmação de e-mail e fixar a senha mínima na config do Auth (com teste de que `criar_agendamento` aceita a conta sem confirmação); cliente Supabase, config e CSP; serviços, horários, página inicial e contato lendo do banco; mocks de agenda removidos.
2. **Conta e agendar:** etapa "Seus dados" com cadastro e entrada, revisão e confirmação, e2e, rodapé e textos legais.
3. **`/meus-agendamentos`:** lista, meus dados, consentimento, baixar dados, Edge Function e exclusão de conta.
4. **Fechamento e backup:** sobras de mock, `docs/` e `DESIGN.md` atualizados; workflow `backup.yml` (dump criptografado + atividade diária) com teste de restauração local; e roteiro (`docs/ops/`) para criar o projeto real, incluindo gerar a chave do backup.
5. **Go-live (guiado, fora do código):** projeto Supabase em São Paulo, `db push`, Auth (confirmação desligada, senha mínima, limites), variáveis no deploy, PR final para `main`. Executado com o dono, passo a passo.

## Riscos e dependências do go-live

- **E-mail não verificado.** Qualquer pessoa pode abrir conta com o e-mail de outra. Consequências: a ficha pode ter um e-mail que não é de quem se cadastrou (dado impreciso, LGPD art. 6º, V); alguém pode ocupar o e-mail de uma cliente real antes dela; e o futuro envio de avisos poderia chegar à pessoa errada. Se um dia houver SMTP, ligar a confirmação resolve, e o banco já está pronto para isso.
- **Recuperação de senha é manual, pela Rachel.** Sem e-mail não há link de redefinição. Até o painel da Rachel ter a tela, quem esquecer a senha precisa que a Rachel apague a conta pelo painel do Supabase e se cadastre de novo (perde o histórico). A solução definitiva está no painel: uma Edge Function `redefinir-senha` (só a admin com segundo fator, usa `service_role`) que gera uma senha provisória, que a Rachel envia pelo WhatsApp depois de conferir que é a cliente (o celular da ficha deve bater). Fica no plano do painel, não neste.
- **Cadastro revela se o e-mail já existe.** Com a confirmação desligada, o Auth devolve "usuário já cadastrado", e o site avisa a cliente (decisão do dono; `REQUIREMENTS.md` RF-10 e RF-11 já refletem isso).
- **Senha fraca ou reaproveitada.** Só há o mínimo de 8 caracteres; a checagem de senhas vazadas do Supabase é de plano pago.
- **Abuso de cadastros** (contas falsas em massa): só os limites do Supabase por IP; captcha fica para depois.
- **Backup e pausa do projeto, no plano gratuito.** O Supabase Free não faz backup e pausa o projeto após cerca de uma semana sem atividade (a cliente abriria o site e nada carregaria). A solução também custa zero: um workflow agendado no GitHub Actions (`backup.yml`) que, todo dia, (1) acessa o banco e a API, o que o mantém ativo; (2) faz o dump do banco; (3) **criptografa o dump com uma chave pública (age)** e o guarda como artefato do próprio GitHub, com retenção de 30 dias. Pontos de cuidado:
  - O repositório é **público**: o artefato nunca pode sair sem criptografia, e os logs não podem ter dado pessoal. A chave privada fica só com o dono (fora do repositório e do GitHub).
  - A conexão usa o *pooler* do Supabase (compatível com IPv4, que é o que o GitHub Actions tem), e o `pg_dump` precisa ser da mesma versão do banco (17).
  - Uma restauração de teste num banco local é critério de aceite: backup que nunca foi restaurado não conta.
  - Retenção de 30 dias casa com a LGPD: uma conta apagada some dos backups em até 30 dias, e a política de privacidade diz isso.
  - O GitHub desativa workflows agendados de repositório público sem nenhuma atividade por 60 dias. O próprio `backup.yml` se reativa: um passo chama a API do GitHub (`gh workflow enable backup.yml`, com permissão `actions: write` só nesse workflow), o que reinicia a contagem de 60 dias; sem commit e sem ruído no histórico. Limite: não dá para provar isso antes de 60 dias de espera, então o plano de fallback é o aviso por e-mail do GitHub (um commit manual também reinicia a contagem). Se o backup falhar, o GitHub também avisa por e-mail.
  - O backup cobre os dados da cliente. Fotos do futuro Storage ficam fora (outra fatia).
- A branch de integração precisa de merge periódico da `main` para não divergir.
- O dono nunca configurou um projeto Supabase; o roteiro da fatia 5 deve ser escrito para quem não conhece.

## Deixado ao construtor

Nomes de arquivos e componentes, estrutura das telas (reaproveitando Stepper, Field, Input, Button e demais já existentes; novos componentes só pela CLI do shadcn-vue), textos exatos das mensagens e como o CI sobe o stack local.
