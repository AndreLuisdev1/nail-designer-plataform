# Front da cliente ligado ao Supabase — design

Data: 01/12/2026. Requisitos cobertos: RF-01, RF-10 a RF-13, RF-16 (menos troca de e-mail), RNF-02, RNF-04, RNF-06, RNF-07. O banco que esta fase consome está em `supabase/migrations/` e descrito em `docs/product/MODELAGEM-BANCO.md`.

## Intenção

Hoje o site é uma demonstração: serviços, horários e cupom são dados fictícios e nada do que a cliente preenche é enviado. Esta fase liga o site ao banco que já existe, para a cliente conseguir, de ponta a ponta:

1. escolher um serviço e ver os horários **reais** da Rachel;
2. provar que o e-mail é dela com um código enviado por e-mail, dentro da etapa "Seus dados";
3. confirmar o agendamento, que fica gravado no banco;
4. voltar depois em `/meus-agendamentos` para ver o que marcou, corrigir seus dados e exercer os direitos da LGPD.

O motivo de ser código por e-mail e não senha: não há senha para vazar nem reset para atacar, a cliente (que chega pelo WhatsApp, no celular) não precisa lembrar nada, e o código prova que o e-mail é dela.

## Metas

- Fluxo de agendamento da cliente funcionando contra o Supabase local (Docker), testado de ponta a ponta com o e-mail de teste (Mailpit).
- Nenhum dado fictício de agenda sobra no código do site.
- A sessão da cliente vive só na memória do navegador (RF-11, RNF-04): recarregar a página pede o código de novo.
- Cada fatia é um PR pequeno e verde.

## Fora do escopo (desta fase)

- **Cupom.** O banco de cupons é uma fatia futura. O campo de cupom sai do fluxo junto com `aplicarCupom` e volta com essa fatia.
- **Cancelar e reagendar** (RF-14, RF-25). Dependem de fatia própria no banco. A lista de agendamentos mostra o status e nada mais.
- **Feedback e portfólio dinâmico** (RF-02, RF-03, RF-15). Portfólio e fotos continuam estáticos, com os selos de exemplo que já têm.
- **Troca de e-mail** pela cliente. O e-mail vem do Auth e a mudança exige confirmação por código; fica para depois. Nome e celular são editáveis.
- **Painel da Rachel.**
- **Anti-abuso além dos limites do Supabase** (captcha). Registrado como risco.

## Anti-metas

- Guardar qualquer dado pessoal em `localStorage`, `sessionStorage`, cookie ou URL.
- Qualquer chave secreta no código do site. Só a chave pública (`anon`) vai para o navegador; `service_role` nunca.
- Dizer que o código foi enviado de forma diferente quando o e-mail não existe (RF-11).
- Deixar o site publicado quebrado no meio do caminho.

## Restrições

- Site estático no Cloudflare: não há servidor próprio. O navegador fala direto com o Supabase.
- `CLAUDE.md`: só shadcn-vue adicionado pela CLI, Tailwind só com tokens, sem valores soltos, animações pelas skills e tokens de movimento.
- A CSP atual (`frontend/public/_headers`) tem `connect-src 'self'`: precisa liberar a origem do Supabase.
- O banco define os códigos de erro (`P0001`): `NAO_AUTENTICADA`, `DADOS_INCOMPLETOS`, `EMAIL_NAO_CONFIRMADO`, `ACEITE_PENDENTE`, `SERVICO_INDISPONIVEL`, `LIMITE_AGENDAMENTOS`, `HORARIO_INDISPONIVEL`, `NOME_INVALIDO`, `CELULAR_INVALIDO`. A tela traduz cada um em mensagem clara em português.
- Fuso sempre `America/Sao_Paulo`; o banco já devolve `data` e `hora` no fuso certo.

## Abordagens consideradas

**A. Fatias pequenas contra o banco local, branch de integração (escolhida).** Quatro fatias de código, cada uma num PR para `feat/front-cliente`; um PR final para `main` só quando o projeto Supabase real existir. Troca: `main` fica com o site de exemplo por mais tempo e a branch precisa se manter em dia com a `main`; em troca nunca se publica um site quebrado.

**B. Projeto real primeiro, fatias direto na `main`.** O site passa a ser real desde a primeira fatia. Descartada: qualquer visita já geraria dado real de cliente antes de o backup (adiado pelo dono) e do e-mail próprio estarem resolvidos.

**C. Um PR único no fim.** Descartada: impossível de revisar.

## Decisões

### Cliente Supabase
- Dependência nova: `@supabase/supabase-js`. Justificativa: cuida do Auth por código (`signInWithOtp`, `verifyOtp`), das chamadas às funções e das consultas; reescrever isso à mão seria mais código e mais risco.
- Um único cliente, criado uma vez, com `persistSession: false` e `detectSessionInUrl: false`. A sessão fica na memória do módulo: sobrevive à navegação dentro do site (ir de `/agendar` para `/meus-agendamentos` sem pedir o código de novo), não sobrevive a recarregar a página.
- URL e chave pública entram por `runtimeConfig.public` (variáveis `NUXT_PUBLIC_SUPABASE_URL` e `NUXT_PUBLIC_SUPABASE_ANON_KEY`). Um `.env.example` traz os valores do ambiente local; no deploy, entram como variáveis do repositório (não são segredos).
- Origem do Supabase liberada em `connect-src` da CSP.

### Serviços e horários
- Serviços: leitura direta da tabela `servicos` como anônimo (a política `servicos_ativos_publico` já permite só os ativos). Busca no navegador, em tempo de execução, com esqueleto de carregamento — assim valor ou serviço alterado pela Rachel aparece sem novo deploy (RF-01). Minha escolha: não buscar na hora do build, porque isso exigiria redeploy a cada alteração.
- Horários: `horarios_disponiveis(servico, de, ate)` sem `de`/`ate` (o banco usa hoje até o último dia aberto). O front agrupa por dia; o calendário só habilita dias com horário. Escolher outro serviço rebusca.
- A página inicial (`ProximosHorarios`) e a página de contato (horário de atendimento) passam a vir do banco também; o construtor confere se a tabela de expediente é legível por anônimo e, se não for, acrescenta a política em migration nova (com teste pgTAP).

### Etapa "Seus dados" (login por código embutido)
1. A cliente preenche nome, e-mail, celular, aceite dos termos e da política (obrigatório) e promoções (opcional, desmarcado) e toca em "Enviar código".
2. `signInWithOtp({email, shouldCreateUser: true})`. A mensagem é a mesma exista ou não a conta. O código tem 6 dígitos e vale 10 minutos (já configurado localmente).
3. Ela digita o código; `verifyOtp({email, token, type: 'email'})`.
4. Com a sessão aberta, o site chama `atualizar_meus_dados(nome, celular)` e `aceitar_termos_vigentes()`, e `definir_consentimento_promocoes(true)` **só se a caixa estiver marcada** (quem não marcar não revoga um consentimento que já tinha; revogar é na Minha área). Esse caminho é o mesmo para cliente nova e que volta, e dispensa passar dados pelos metadados do cadastro.
5. Etapa "Revisão": `criar_agendamento(servico, data, hora)`. `HORARIO_INDISPONIVEL` recarrega os horários e leva a cliente de volta à escolha com mensagem clara; os demais erros viram mensagem no próprio lugar.
- Se já há sessão aberta (ela voltou uma etapa), a etapa mostra "Você entrou como …" em vez de pedir outro código, com opção de trocar de e-mail (encerra a sessão).
- Reenvio do código com espera visível; o limite real é o do Supabase (RNF-07).

### `/meus-agendamentos`
- Sem sessão: pede e-mail e código (mesma mensagem neutra). Com sessão: lista da view `meus_agendamentos` (futuros e passados, com status e valor), "Meus dados" (nome e celular editáveis, e-mail só leitura), consentimento de promoções (liga/desliga), "Baixar meus dados" (`exportar_meus_dados`, gera um JSON no navegador) e "Excluir minha conta".
- **Excluir conta** precisa de uma Edge Function `excluir-conta` (usa `service_role`, só no servidor): confere o token da cliente, chama `anonimizar_conta` e depois apaga o usuário no Auth. Incluída nesta fase porque o direito do art. 18 precisa existir antes de haver dado real. Se atrasar, é a primeira coisa a sair para uma fatia própria; o resto não depende dela.

### Limpeza do que é fictício
- Saem: `data/agenda-exemplo.ts`, `horariosLivres`, `proximosDias`, `aplicarCupom`, `reservasDeExemplo`, o campo de cupom, `data/servicos.ts` (se tudo passar a vir do banco), os selos "Exemplo" ligados a agenda e serviços, o texto do rodapé "nada do que você preenche é enviado ou guardado" (passa a ser falso) e os testes desses itens.
- Ficam: selos do portfólio e fotos, e-mail e Instagram da marca (ainda são exemplos), `noindex` do layout (só sai no go-live).
- `privacidade.vue` e `termos.vue` são revisados para refletir o tratamento real (o que se coleta, para quê, por quanto tempo — 24 meses, e os direitos), com a skill `lgpd`.

### Testes
- Unitários (vitest): tradução dos códigos de erro, agrupamento de horários por dia, validações.
- E2E (Playwright) contra o Supabase local com seed e o Mailpit local (a API dele devolve o código do e-mail): escolher serviço → horário → dados → código → confirmar → aparece em `/meus-agendamentos`; código errado; horário tomado por outra cliente; recarregar pede o código de novo; nada em `localStorage`/`sessionStorage`. Os e2e atuais que dependem do mock são reescritos.
- CI: o e2e passa a precisar do stack local, com o mesmo molde do job `banco`.

## Fatias

1. **Fundação e leitura:** cliente Supabase, config e CSP, serviços, horários, página inicial e contato lendo do banco; mocks de agenda removidos.
2. **Código por e-mail e agendar:** etapa "Seus dados" com código, revisão e confirmação, e2e com Mailpit, rodapé e textos legais.
3. **`/meus-agendamentos`:** lista, meus dados, consentimento, baixar dados, Edge Function e exclusão de conta.
4. **Fechamento:** sobras de mock, `docs/` e `DESIGN.md` atualizados, e roteiro (`docs/ops/`) para criar o projeto real.
5. **Go-live (guiado, fora do código):** projeto Supabase em São Paulo, `db push`, Auth e SMTP, variáveis no deploy, PR final para `main`. Executado com o dono, passo a passo.

## Riscos e dependências do go-live

- **E-mail próprio exige domínio.** O SMTP embutido manda só 2 e-mails por hora, o que inviabiliza o código. Serviços como o Resend só enviam de um domínio verificado (domínio próprio está pendente no projeto).
- **Backup** adiado pelo dono: precisa estar resolvido antes do primeiro dado real. O plano gratuito do Supabase não faz backup automático.
- **Abuso do "enviar código"**: qualquer pessoa pode pedir códigos para um e-mail alheio. O Supabase limita por e-mail e por hora; captcha fica para depois.
- A branch de integração precisa de merge periódico da `main` para não divergir.
- O dono nunca configurou um projeto Supabase; o roteiro da fatia 5 deve ser escrito para quem não conhece.

## Deixado ao construtor

Nomes de arquivos e componentes, estrutura das telas (reaproveitando Stepper, Field, Input, Button e demais já existentes; novos componentes só pela CLI do shadcn-vue), textos exatos das mensagens, texto do e-mail de código (template do Auth) e como o CI sobe o stack local.
