# Criar o projeto real no Supabase e colocar o site no ar

Para o dono do projeto, que nunca usou o Supabase. Cada passo diz o que clicar ou digitar e o que você deve ver. O custo é R$ 0: só planos gratuitos. Nenhum passo pede cartão de crédito nem domínio pago.

Situação em 19/12/2026, segundo o dono: o site está no ar no Cloudflare Workers, o projeto Supabase real existe na região de São Paulo, as 23 primeiras migrações estão aplicadas (as da versão 1.1 foram aplicadas em 07/12/2026) e a 24ª foi rodada no SQL Editor em 19/12/2026, as duas funções estão publicadas e o painel `/painel` abre com TOTP. Não conferi nada disso no painel do Supabase. Os passos 1 a 6, 8, 9, 12 e 13 ficam aqui para recriar o projeto ou recuperar um acesso. O que ainda vale como lista de trabalho é o passo 15, "Antes de abrir para clientes": o endereço do site só deve ser divulgado depois dele. O que foi feito além do informado, como a primeira rodada do backup, está a confirmar.

Este roteiro não foi testado de ponta a ponta num projeto real. Os nomes de botões e menus do painel do Supabase podem estar um pouco diferentes. Se uma tela não bater com o texto, pare e pergunte antes de seguir.

O que você precisa ter à mão:

- O repositório clonado, com o terminal aberto na pasta `frontend/` e `npm ci` já rodado (instala as dependências do site, inclusive o programa de linha de comando do Supabase, a CLI).
- Uma conta no GitHub com acesso de administrador ao repositório.
- Um gerenciador de senhas.
- Docker Desktop instalado e ligado, só para a restauração de teste do backup (passo 10). A publicação da função (passo 6) usa `--use-api` e dispensa o Docker.

Todos os comandos `npx supabase` abaixo rodam dentro de `frontend/`. O `--workdir ..` diz à CLI que a pasta `supabase/` está um nível acima. É o mesmo que os scripts `npm run db:*` fazem.

## 1. Criar a conta no Supabase

1. Abra https://supabase.com e clique em "Sign in".
2. Escolha "Continue with GitHub" (usa a sua conta do GitHub) ou crie a conta com e-mail e senha.

Você deve ver o painel (https://supabase.com/dashboard), vazio ou pedindo para criar uma organização. Se pedir, crie uma e escolha o plano **Free**.

## 2. Criar o projeto em São Paulo

1. No painel, clique em "New project".
2. Preencha:
   - Nome: `agenda-rachel` (pode ser outro).
   - Database password: a senha do banco. Clique em gerar uma senha. Escolha uma senha longa **só com letras e números**, porque a senha vai dentro de um endereço (passo 8) e símbolos como `@` ou `/` quebram o endereço. Guarde no gerenciador de senhas agora: você vai usá-la nos passos 4 e 8.
   - Region: **South America (São Paulo)**.
   - Plano: Free ($0/month).
3. Clique em "Create new project" e espere uns minutos, até o painel do projeto abrir.

**Se aparecer pedido de cartão de crédito, ou qualquer plano pago selecionado, pare e pergunte.** O plano gratuito não pede cartão.

## 3. Anotar a URL e a chave pública

No painel do projeto, abra "Project Settings" (engrenagem, no menu da esquerda) e depois "API" (em versões novas, "API Keys"). Anote:

| O quê | Como é | Para quê |
|---|---|---|
| Project URL | `https://<REF>.supabase.co` | Endereço do projeto. O `<REF>` (o código do projeto, a parte antes de `.supabase.co`) aparece de novo nos passos 4 e 8. |
| Chave pública | chave chamada `anon` ("public") ou `publishable` | O site a envia ao navegador. Pode ir para o GitHub como variável. |

**Nunca compartilhe a chave `service_role` (ou "secret").** Ela dá acesso total ao banco e ignora todas as regras de segurança. Não cole no repositório, no chat, em print, nem em variável do site. A Edge Function `excluir-conta` recebe essa chave do próprio Supabase, sem você fazer nada. A senha do banco (passo 2) também é sigilosa.

## 4. Ligar a CLI ao projeto e criar as tabelas

Dentro de `frontend/`:

```
npx supabase --workdir .. login
npx supabase --workdir .. link --project-ref <REF>
```

O `login` abre o navegador para você autorizar. O `link` termina com uma mensagem de que ligou o projeto; ele pode pedir a senha do banco (passo 2).

Agora aplique as migrações. Migração é um arquivo que cria ou muda tabelas do banco; estão em `supabase/migrations/`. São 25 arquivos: 11 do núcleo (do `20261201000100_` ao `20261201001000_`), 8 do painel, 4 da versão 1.1, 1 do portfólio em leque e 1 da conferência de preço (o dono informou que as 23 primeiras já estão aplicadas no projeto real, e a 24ª foi aplicada em 19/12/2026; a 25ª precisa ser aplicada antes de publicar o site que a usa):

- `20261202000100_faixas_atendimento.sql`
- `20261202000200_servico_mostrar_duracao.sql`
- `20261202000300_admin_anonimizar_ficha.sql`
- `20261202000400_e_admin_cadastrada.sql`
- `20261202000500_admin_substituir_faixas.sql`
- `20261205000100_redefinir_senha_sem_admin.sql`
- `20261205000200_historico_sem_motivo_na_anonimizacao.sql`
- `20261206000100_motivo_ignorado_em_ficha_anonimizada.sql`
- `20261206000200_concluir_atendimentos_sozinho.sql` (liga a extensão `pg_cron`)
- `20261206000300_feedbacks.sql`
- `20261207000100_portfolio_e_contato.sql`
- `20261207000200_sem_cupom.sql`
- `20261218000100_portfolio_trabalho.sql` (coluna `trabalho` de `portfolio_itens`, que junta as fotos da mesma unha)
- `20261223000100_agendar_confere_preco.sql` (`criar_agendamento` confere o preço que a cliente viu)

Num projeto novo, a CLI lista os 25. Aplique-os antes de publicar a função `redefinir-senha` (passo 6), que depende da `20261205000100_`, e antes de publicar o site, porque o site lê as tabelas novas.

A migração `20261202000100_` apaga a tabela `expediente` e se recusa a rodar, interrompendo o `db push`, se ela tiver linhas. Num projeto novo, ela está vazia.

Primeiro só veja o que seria aplicado:

```
npx supabase --workdir .. db push --remote --dry-run
npx supabase --workdir .. db push --remote
```

O `--remote` diz que o alvo é o projeto ligado no passo anterior; sem ele, a CLI usa o banco local do seu computador (o do Docker), e o projeto real ficaria vazio. O segundo comando pergunta se pode aplicar; responda `Y`. Se o `db push --remote` pedir a senha, use a do passo 2, ou acrescente `--password '<SENHA-DO-BANCO>'` ao comando. A saída da CLI pode mostrar o endereço do banco com a senha: não cole essa saída em lugar nenhum.

**Não use `--include-seed`.** O `supabase/seed.sql` tem serviços e horários de exemplo, só para o computador local. O `db push` não o aplica por padrão.

Para conferir: no painel, "Table Editor" deve listar 12 tabelas no schema `public` (`agendamentos`, `bloqueios`, `categorias_servico`, `clientes`, `configuracoes`, `consentimentos`, `contato`, `faixas_atendimento`, `feedbacks`, `historico_status`, `portfolio_itens`, `servicos`). Num projeto recém-criado, só `configuracoes` e `contato` têm uma linha.

## 5. Ajustar o login (Authentication)

No painel, abra "Authentication". Os valores abaixo espelham o `supabase/config.jsonc`, que é a configuração que os testes locais usam.

| Opção no painel | Valor | No `config.jsonc` |
|---|---|---|
| Email (provedor de e-mail e senha) | ligado | `auth.email.enabled: true` |
| Allow new users to sign up | ligado | `auth.enable_signup: true` |
| Confirm email | **desligado** | `auth.email.enable_confirmations: false` |
| Allow anonymous sign-ins | **desligado** | `auth.enable_anonymous_sign_ins: false` |
| Minimum password length | 8 | `auth.minimum_password_length: 8` |
| Site URL | `https://rachelferreira-nails.rachel-ferreira-nails.workers.dev` | `auth.site_url` (local: `http://127.0.0.1:3000`) |
| Segundo fator por aplicativo (TOTP) | ligado | `auth.mfa.totp.enroll_enabled` e `verify_enabled: true` |

Por que a confirmação de e-mail fica desligada: o site não envia e-mail (não há SMTP, o servidor de envio). A cliente cria a conta e entra na hora. O custo é que o e-mail não é verificado.

Site URL é o endereço do site em produção, o que está em `DESIGN.md`, seção 6. Se o endereço mudar, mude aqui também.

Limite de cadastros: o `config.jsonc` local permite 200 cadastros ou logins a cada 5 minutos por endereço de internet (`auth.rate_limit.sign_in_sign_ups`), valor alto só para os testes automáticos rodarem. No projeto real, deixe o limite que o painel já mostra em "Rate Limits" e anote o valor. Se clientes reclamarem de "Muitas tentativas", é aí que se aumenta.

TOTP no plano gratuito: a spec registra que o dono o ligou no projeto real em 02/12/2026 (o comentário "plano Pro" no `config.jsonc` vem do modelo da CLI). Se o painel não deixar ligar, pare e pergunte: sem TOTP a Rachel não entra no painel dela (passo 12).

Dois valores para conferir nesta tela e anotar (os dois a confirmar no projeto hospedado):

- Em "Rate Limits", veja se há um limite de tentativas para o código do TOTP (verificação de segundo fator) e qual é. Sem limite, alguém que descubra a senha da Rachel poderia testar códigos de 6 dígitos em sequência. Se não encontrar o limite, anote isso e pergunte.
- A validade do token de acesso (a "chave" temporária que o navegador usa depois do login; procure "JWT expiry" nas configurações de sessão ou de JWT). O esperado é 3600 segundos (1 hora), como no `config.jsonc`. A política de privacidade diz "até 1 hora".

## 6. Publicar as duas funções

Edge Function é um pequeno programa que roda nos servidores do Supabase, onde a chave `service_role` fica protegida. São duas:

- `excluir-conta` (`supabase/functions/excluir-conta/`) apaga a conta de uma cliente quando ela pede em "Meus agendamentos".
- `redefinir-senha` (`supabase/functions/redefinir-senha/`) gera uma senha provisória para uma cliente quando a Rachel pede no painel.

Antes, o passo 4 precisa estar feito: a `redefinir-senha` usa uma função do banco criada pela migração `20261205000100_`. Dentro de `frontend/`:

```
npx supabase --workdir .. functions deploy excluir-conta --use-api
npx supabase --workdir .. functions deploy redefinir-senha --use-api
```

O `--use-api` publica sem usar o Docker. Ele aparece na ajuda do comando (`functions deploy --help`), mas não testei: se der erro, instale o Docker Desktop, ligue-o e rode o comando sem `--use-api`.

O `verify_jwt` das duas é `false` no `supabase/config.jsonc` (bloco `functions`), e a CLI lê esse arquivo ao publicar. Isso desliga a checagem de login que o Supabase faria antes de a função rodar. É necessário porque o navegador manda uma pergunta prévia (`OPTIONS`) sem login, e a checagem a recusaria. Cada função confere o login sozinha: a `excluir-conta` exige o token da própria cliente, e a `redefinir-senha` exige o da administradora com o segundo fator. Sem isso, respondem 401.

Confira que cada função respondeu ela mesma, e não o Supabase. No terminal (`curl.exe`, com `.exe`, porque no PowerShell `curl` é outro comando):

```
curl.exe -i -X POST https://<REF>.supabase.co/functions/v1/excluir-conta
curl.exe -i -X POST https://<REF>.supabase.co/functions/v1/redefinir-senha
```

Esperado nas duas: `401` com o texto `{"ok":false}`. Se vier outra mensagem de 401 (por exemplo, falando de "authorization header"), o `verify_jwt` não foi aplicado: publique de novo aquela função com `--no-verify-jwt` no fim do comando (`... functions deploy <NOME> --use-api --no-verify-jwt`).

## 7. Gerar a chave do backup

O backup diário é criptografado com um par de chaves: a pública criptografa (fica no GitHub), e a privada abre (só você tem). Baixe o `age`, programa gratuito de criptografia, em https://github.com/FiloSottile/age/releases (para Windows, o `.zip` traz `age.exe` e `age-keygen.exe`). Numa pasta **fora do repositório**:

```
age-keygen -pq=false -o chave-privada-backup.txt
```

O `-pq=false` é obrigatório. Sem ele, a versão atual do `age-keygen` gera uma chave "pós-quântica" (começa com `age1pq1`) que o `age` do GitHub (Ubuntu) não consegue usar.

O comando mostra `Public key: age1...`. Essa linha é a chave pública. Para vê-la de novo:

```
age-keygen -y chave-privada-backup.txt
```

Guarde o arquivo `chave-privada-backup.txt`:

- no gerenciador de senhas (anexo ou o texto do arquivo), e
- em uma cópia offline (pen drive guardado em casa).

Nunca no GitHub, nem dentro da pasta do repositório. Se perder as duas cópias, nenhum backup abre mais. Só a chave **pública** vai para o GitHub.

## 8. Criar os segredos e as variáveis no GitHub

No repositório, abra Settings, "Secrets and variables", "Actions". Segredo é um valor que o GitHub guarda escondido. Variável fica visível; serve para o que não é sigiloso.

Aba "Secrets", "New repository secret":

| Nome | Valor |
|---|---|
| `SUPABASE_DB_URL` | O endereço do banco pelo "Session pooler" (veja abaixo) |

Aba "Variables", "New repository variable", três vezes:

| Nome | Valor |
|---|---|
| `SUPABASE_URL` | O Project URL do passo 3 |
| `SUPABASE_ANON_KEY` | A chave pública do passo 3 |
| `AGE_PUBLIC_KEY` | A chave `age1...` do passo 7 |

Como obter o `SUPABASE_DB_URL`: no painel do projeto, clique em "Connect" (no alto da página), escolha o modo "Session pooler" e copie o endereço (tipo URI). O formato é:

```
postgresql://postgres.<REF>:<SENHA-DO-BANCO>@<HOST>.pooler.supabase.com:5432/postgres
```

Troque `[YOUR-PASSWORD]` (ou `<SENHA-DO-BANCO>`) pela senha do passo 2. O usuário é `postgres.<REF>`, a porta é 5432 e o endereço termina em `.pooler.supabase.com`. O pooler aceita conexões IPv4, que é o que o GitHub tem. Os nomes têm de ser exatamente estes: o `backup.yml` os lê.

## 9. Dar ao site o endereço do projeto

O job `deploy` do `.github/workflows/ci.yml` gera o site e o publica no Cloudflare. O site precisa saber a URL e a chave pública no momento de gerar. O `ci.yml` já as passa ao job, então não há nada para editar: confira só que o bloco `env:` tem estas linhas:

```yaml
      NUXT_PUBLIC_SUPABASE_URL: ${{ github.event_name == 'push' && vars.SUPABASE_URL || '' }}
      NUXT_PUBLIC_SUPABASE_ANON_KEY: ${{ github.event_name == 'push' && vars.SUPABASE_ANON_KEY || '' }}
```

São os mesmos valores do passo 8, com os nomes que o site lê. Só o job `deploy` precisa disso: o job `verificar` usa o banco local.

O `github.event_name == 'push' && ... || ''` quer dizer: use o valor só quando o job roda por um push, que neste `ci.yml` só acontece na `main`; nos outros casos, deixe vazio. Sem essa condição, a prévia de cada PR (a cópia de teste do site que o job publica antes do merge) gravaria cadastros e agendamentos no banco real. Com a URL vazia, a prévia abre, mas as partes que dependem do banco mostram o estado de erro. Isso é esperado.

Na hora de gerar, o `frontend/scripts/aplicar-csp.mjs` pega `NUXT_PUBLIC_SUPABASE_URL` e a coloca no `connect-src` da política de segurança do site (a lista de endereços com que o navegador pode falar). Ele só aceita `https://`. Sem essas variáveis, o site é gerado mas não consegue falar com o banco.

## 9.1 Ligar o captcha (Cloudflare Turnstile)

O captcha impede que um robô teste senhas em massa no login e no cadastro. O site mostra o widget e manda o token; o Supabase Auth confere o token com a chave secreta. A ordem importa: se o Supabase passar a exigir o captcha antes de o site publicado mandar o token, ninguém entra, nem a Rachel.

1. No painel da Cloudflare, abra "Turnstile" e clique em "Add widget". Nome: `agenda-rachel`. Hostname: o do site (`rachelferreira-nails.rachel-ferreira-nails.workers.dev`). Modo: "Managed". Guarde a **Site Key** (pública) e a **Secret Key** (sigilosa, vai só para o Supabase).
2. No GitHub, em Settings → Secrets and variables → Actions → Variables, crie a variável `TURNSTILE_SITE_KEY` com a Site Key. O job `deploy` a passa ao site como `NUXT_PUBLIC_TURNSTILE_SITE_KEY`, só no push da `main`.
3. Mescle o PR do captcha e espere o deploy da `main`. Abra o site e confira que "Entrar" ainda funciona (o captcha só aparece quando a Cloudflare desconfia; quase sempre fica invisível).
4. Só então, no Supabase, abra Authentication → Attack Protection, ligue "Enable Captcha protection", escolha "Turnstile by Cloudflare" e cole a Secret Key. Salve e entre no site e no painel de novo para conferir.

Se o login quebrar depois do passo 4, desligue o captcha no Supabase (volta a funcionar na hora) e confira a variável do passo 2. O captcha também passa a valer para o `db:cadastro` e outros scripts que falem com o projeto real; os testes locais não usam captcha.

## 10. Rodar o backup uma vez e restaurar a cópia

O workflow `.github/workflows/backup.yml` já está na `main`, e o GitHub só deixa rodar um workflow à mão ("Run workflow") se ele estiver lá. Ele só faz o backup quando a variável `SUPABASE_URL` existe (passo 8).

No GitHub: aba Actions, workflow "Backup", "Run workflow". Espere acabar.

Você deve ver a rodada verde e, na página "Releases" do repositório, um rascunho "Backup AAAA-MM-DD" com o arquivo `.age`. Não publique o rascunho. Se ficar vermelha, abra o log: o passo que falhou diz onde. O log não mostra o endereço do banco.

Baixe o arquivo do rascunho e restaure localmente, seguindo [backup.md](backup.md), seção "Restaurar". Faça isso numa pasta fora do repositório: a cópia aberta tem dados de clientes, e o repositório é público. Essa primeira restauração prova o caminho (dump, criptografia, restauração) com o banco ainda quase vazio. A prova com dados vem no passo 15, com uma conta de teste.

## 11. Cadastrar os serviços e os horários reais

Faça os passos 13 e 12 antes deste: o painel só abre para a administradora com o TOTP ativado.

Os serviços e os horários entram pelo painel da Rachel, em `/painel` no site publicado; é ela mesma quem cadastra:

1. Em `/painel/servicos`, cadastre cada serviço (nome, descrição, preço, duração, categoria e se a duração aparece para a cliente).
2. Em `/painel/horarios`, escolha a semana e adicione as faixas de cada dia, por exemplo 09:00 às 12:00. Uma pausa de almoço são duas faixas. "Copiar a semana anterior" repete as faixas na semana escolhida. Semana sem faixa não oferece horário no site.

O site mostra os próximos 30 dias (`dias_abertos`). Preço alterado aparece sem publicar o site de novo.

### Plano B: pelo SQL Editor

Use só se o painel não abrir. No SQL Editor, clique em "New query", cole o texto, clique em "Run".

Regras que o banco confere:

- Preço em **centavos**: R$ 180,00 vira `18000`.
- `duracao_min`: de 5 a 720 minutos.
- `slug`: texto curto sem acento, em minúsculas, com hífen no lugar de espaço (`gel`, `manutencao-gel`). É único e vai na URL.
- `nome_curto`: até 20 caracteres. `descricao`: até 500.
- Faixas de horário (`faixas_atendimento`): cada uma tem a data, o início e o fim, sem segundos. O fim vem depois do início, e duas faixas do mesmo dia não podem se sobrepor.

Exemplo. Os nomes e valores são inventados: troque pelos da Rachel.

```sql
insert into public.categorias_servico (nome, ordem) values ('Alongamento', 1);

insert into public.servicos (slug, nome, nome_curto, descricao, duracao_min, preco_centavos, categoria_id, ordem)
select 'gel', 'Alongamento em gel', 'Gel', 'Texto que a cliente lê no site.', 150, 18000, id, 1
from public.categorias_servico
where nome = 'Alongamento';

insert into public.faixas_atendimento (data, hora_inicio, hora_fim) values
  ('2026-12-15', '09:00', '12:00'),
  ('2026-12-15', '13:00', '19:00'),
  ('2026-12-19', '08:00', '14:00');
```

Para trocar um preço: `update public.servicos set preco_centavos = 19000 where slug = 'gel';`. Para tirar um serviço do site, desative em vez de apagar: `update public.servicos set ativo = false where slug = 'gel';` (serviço que já tem agendamento não pode ser apagado). O site lê os serviços a cada visita, então a mudança aparece sem publicar o site de novo.

A linha de `configuracoes` já vem com valores padrão: 15 minutos entre atendimentos, horários de 30 em 30 minutos, 2 h de antecedência mínima, 30 dias de agenda aberta, 3 horários futuros por cliente. O painel não tem tela para mudar essas regras; a mudança é por SQL. Também não há tela de bloqueio: para fechar um período, tire ou encurte a faixa.

## 12. Criar a conta da Rachel como administradora e ativar o TOTP

O dono informou que a conta da Rachel e o TOTP já estão ativos. Este passo fica para refazer a conta ou recuperar o acesso. Faça-o com o site publicado (passo 13), com a Rachel ao seu lado, com o celular dela, abrindo `/painel` no endereço do site. Os itens 4 (tornar administradora) e 6 (ativar o TOTP) são feitos um em seguida do outro, sem pausa: entre os dois, quem souber a senha da conta consegue cadastrar o próprio aplicativo autenticador e entrar como administradora. Por isso, prepare o item 6 (aplicativo autenticador instalado no celular dela, página `/painel` aberta) antes de começar o item 4.

A conta da Rachel é criada no painel do Supabase, **nunca pelo site**. O site não verifica e-mails: qualquer pessoa pode se cadastrar com o e-mail dela antes. Se você depois tornasse administradora a conta com aquele e-mail, estaria dando o acesso a essa pessoa.

A Rachel é administradora quando duas coisas são verdadeiras: o `id` da conta dela está na tabela `private.admins`, e a sessão dela passou pelo segundo fator (TOTP, o código de 6 dígitos de um aplicativo no celular). Só a linha na tabela não dá acesso a nada.

1. No SQL Editor, confira que ninguém usa o e-mail dela. A consulta deve voltar **vazia**:

   ```sql
   select id, email, created_at from auth.users where lower(email) = lower('<E-MAIL-DA-RACHEL>');
   ```

2. No painel, abra "Authentication", "Users", "Add user" (opção de criar usuário). Preencha o e-mail dela em minúsculas e uma senha longa que a própria Rachel escolhe e digita. Marque a opção de confirmar o usuário automaticamente ("Auto Confirm User"). Os nomes desses botões: confirmar no painel.
3. Rode a consulta do item 1 de novo. Ela deve mostrar **exatamente uma linha**, com `created_at` de poucos instantes atrás (o horário aparece em UTC, 3 horas à frente de Brasília). Copie o `id`.
4. Torne essa conta administradora, pelo `id`:

   ```sql
   insert into private.admins (user_id) values ('<ID-COPIADO>');
   ```

5. Confira: `select * from private.admins;` deve mostrar uma linha, com esse `id`.
6. Logo em seguida, ative o TOTP. TOTP é o código de 6 dígitos que um aplicativo autenticador (Google Authenticator, por exemplo) mostra no celular e troca a cada 30 segundos.
   1. Em `/painel`, a Rachel digita o e-mail e a senha dela e clica em "Entrar".
   2. Na primeira entrada aparece a tela "Ativar o código", com um QR code e uma chave escrita.
   3. No aplicativo autenticador do celular dela, adicione uma conta e leia o QR code (ou digite a chave). Não fotografe nem copie o QR code ou a chave: quem os tiver gera os mesmos códigos.
   4. Digite o código de 6 dígitos e clique em "Ativar e entrar".
   5. A agenda deve abrir.

Nas entradas seguintes o painel pede a senha e o código. A sessão fica lembrada no aparelho por até 7 dias, e "Sair" apaga na hora. Se ela perder o celular com o aplicativo, o fator precisa ser removido da conta pelo painel do Supabase ou por SQL (caminho a confirmar; não foi testado).

**Pare** se a consulta do item 1 mostrar alguma linha, se o painel (ou o site) disser que o e-mail já tem conta, ou se o item 3 mostrar um `created_at` que não é de agora. Outra pessoa pode ter criado essa conta. Não rode o `insert`: apague a conta em "Authentication", "Users", e recomece do item 1. Se já tiver rodado o `insert` numa conta errada, apague a conta (a linha em `private.admins` sai junto) e siga [incidente.md](incidente.md).

### Conferir a redefinição de senha

Faça uma vez, depois de ativar o TOTP. A ideia é confirmar que trocar a senha pelo painel encerra as sessões da cliente (as entradas que ela deixou abertas). No Supabase local um teste automático prova isso; no projeto hospedado está a confirmar.

1. No site publicado, crie uma conta de teste agendando um horário (precisa de um serviço e uma faixa, passo 11). Deixe essa aba aberta, sem recarregar.
2. No SQL Editor, conte as sessões dela (o resultado deve ser 1 ou mais):

   ```sql
   select count(*) from auth.sessions s
   join auth.users u on u.id = s.user_id
   where u.email = '<E-MAIL-DA-CONTA-DE-TESTE>';
   ```

3. Em outro navegador (ou janela anônima), em `/painel/clientes`, abra a ficha de teste, clique em "Redefinir senha" e em "Sim, redefinir a senha". A senha provisória aparece uma vez.
4. Rode a contagem de novo. O esperado é `0`. Se continuar maior que zero, as sessões não são encerradas: pare e pergunte, porque a política de privacidade diz que são.
5. Entre com a senha provisória em "Meus agendamentos" e troque-a em "Meus dados", "Alterar senha". Depois exclua a conta de teste.

Mesmo com as sessões encerradas, um acesso que já estava aberto pode continuar valendo até o token vencer (até 1 hora). Se o SQL Editor não deixar ler `auth.sessions`, anote e pergunte.

## 13. Publicar o site

O PR final de `feat/front-cliente` para a `main` (PR #21, pelo histórico do git) já foi mesclado. A cada push na `main`, o job `deploy` do `ci.yml` gera o site e o publica no Cloudflare Workers, ligado ao projeto real pelas variáveis do passo 9.

Antes de publicar num projeto novo, confira: migrações aplicadas (passo 4), duas funções publicadas (passo 6) e variáveis do passo 9. Os passos 12 e 11 vêm depois da publicação, pelo `/painel` do site no ar; até lá o `/agendar` fica sem serviços e horários.

O `noindex` continua no código, então os buscadores ficam de fora. O endereço do site está no `DESIGN.md`. Como o endereço é público, só compartilhe depois do passo 15.

## 14. Se o projeto for pausado

O plano gratuito pausa o projeto depois de cerca de uma semana sem uso. O workflow de backup evita isso: todo dia ele acessa a API e o banco.

Se o painel mostrar o projeto como pausado, abra o projeto e clique no botão de restaurar ("Restore project"). Espere alguns minutos. Depois rode o workflow Backup à mão para confirmar que tudo respondeu.

A proteção para se o workflow parar (por exemplo, o GitHub desligar o agendamento depois de 60 dias sem atividade no repositório): veja "Quando o backup para" em [backup.md](backup.md). Não conferi por quanto tempo o Supabase guarda um projeto gratuito pausado antes de apagá-lo; leia a política atual dele antes de deixar o projeto parado.

## 15. Antes de abrir para clientes

Marque cada item. Enquanto houver um aberto, não divulgue o endereço do site.

- [ ] **Versão 1.1 no projeto real.** As quatro migrações dela foram aplicadas pelo dono em 07/12/2026 (passo 4), e o site da 1.1 foi publicado em seguida. O site lê `contato`, `portfolio_itens` e `feedbacks_publicados` no projeto real. Falta o teste à mão: confira que o bucket `portfolio` aparece em Storage e, em `/painel/site`, envie uma foto de teste e apague-a. Marque este item depois disso.

- [ ] **Textos legais aprovados por você.** `/privacidade` e `/termos` são rascunhos. A versão aceita pelas clientes está registrada na tabela `configuracoes` (`versao_termos` e `versao_privacidade`), hoje `rascunho-2026-11-28`, e o componente `frontend/app/components/TextoLegal.vue` mostra o aviso "Versão em rascunho". Feche os textos finais **antes** de mudar as versões. Primeiro publique os textos aprovados, sem o aviso; depois troque `versao_termos` e `versao_privacidade` por SQL. Quando a versão muda, a cliente que já tem conta aceita a nova ao entrar: a aba "Já tenho conta" mostra um aviso com os links antes do botão "Entrar e continuar", e o login grava o aceite.
- [ ] **Revisão jurídica da transferência internacional de dados (LGPD, art. 33).** Supabase (banco e login), GitHub (cópias de segurança criptografadas) e Cloudflare (entrega do site e registros de acesso com IP) são empresas do exterior, mesmo com o banco em São Paulo. Peça a um profissional que confirme o que a política de privacidade precisa dizer, inclusive a base legal das cópias e dos registros (art. 7º, IX, e art. 46).
- [ ] **Acordo entre a Rachel e quem cuida do sistema (LGPD, art. 39).** Quem cuida do sistema acessa o banco, a chave `service_role` e a chave do backup, então trata dados em nome dela. Escreva as instruções (o que pode ser acessado, para quê, sigilo, o que fazer num incidente) e as duas partes guardam uma cópia.
- [ ] **Registro das operações de tratamento (LGPD, art. 37).** Uma página: quais dados, para quê, base legal, onde ficam (Supabase, GitHub, Cloudflare), quem acessa e por quanto tempo.
- [ ] **Retenção de 24 meses.** A política diz que a intenção é anonimizar quem passa 24 meses sem agendar e que a rotina está em preparação. Nenhuma rotina existe hoje. Decida antes de haver dado real: criar um SQL que a Rachel (ou quem cuida do sistema) roda à mão; agendá-lo com o `pg_cron` do Supabase, se o plano gratuito permitir (a confirmar); ou mudar o texto.
- [ ] **Prazo dos registros de acesso do login.** A tabela `auth.audit_log_entries` guarda o e-mail de cadastros, logins e exclusões, e excluir a conta não apaga essas linhas. Isso foi observado no banco local; lá o campo de IP estava vazio, e no projeto hospedado pode vir preenchido (a confirmar). Escolha o prazo (por exemplo, 30 dias) e rode de tempos em tempos no SQL Editor, ou agende com o `pg_cron`, se o plano permitir:

  ```sql
  delete from auth.audit_log_entries where created_at < now() - interval '30 days';
  ```

  Se uma cliente que excluiu a conta pedir para apagar também esses registros, não espere o prazo. O e-mail fica em dois lugares da coluna `payload`:

  ```sql
  delete from auth.audit_log_entries
  where lower(payload->>'actor_username') = lower('<E-MAIL-DA-CONTA-EXCLUIDA>')
     or lower(payload->'traits'->>'user_email') = lower('<E-MAIL-DA-CONTA-EXCLUIDA>');
  ```

  Nenhum dos dois comandos foi rodado no projeto hospedado, e não sei se o SQL Editor tem permissão para apagar dessa tabela lá (a confirmar). Veja também no painel se há uma opção para o Auth não gravar esses registros no banco (a confirmar). Escolhido o prazo, escreva-o em `/privacidade`.
- [ ] **Menores de idade.** Hoje a política diz que o agendamento de menor é feito por um responsável, mas o cadastro não pergunta a idade. Decida entre uma declaração "tenho 18 anos ou mais" na caixa de aceite ou um texto de aceite pelo responsável. É mudança no código.
- [ ] **Procedimento de incidente lido.** A Rachel e quem cuida do sistema leram [incidente.md](incidente.md) e sabem como se falar com urgência.
- [ ] **Dados de contato reais.** Eles não estão mais em `frontend/app/data/marca.ts`: vêm da tabela `contato`, que a Rachel edita em `/painel/site` (depende da migração `20261207000100_`). A linha nasce com o WhatsApp, o Instagram e o endereço que já estavam publicados e com o e-mail vazio, e a página de contato não mostra o e-mail enquanto ele estiver vazio. Confirme com a Rachel que os valores continuam valendo e peça o e-mail, se ela quiser divulgar um. As fotos do portfólio entram pelo mesmo painel; até lá o site mostra "Foto de exemplo".
- [ ] **Cancelamento.** Três telas (`index.vue`, `servicos.vue` e o assistente em `Agendamento.vue`) dizem "Cancelamento até 48 h antes", e os termos dizem para falar direto com a Rachel. Decida qual texto vale.
- [ ] **Backup restaurado com dados.** Crie uma conta de teste pelo site e faça um agendamento. Rode o backup, restaure a cópia localmente ([backup.md](backup.md)) e confira que os números batem.
- [ ] **Exclusão testada com uma conta real de teste.** Pelo site, em "Meus agendamentos", exclua a conta de teste do item anterior (com o agendamento futuro que ela fez). Depois, no SQL Editor:

  ```sql
  select c.anonimizado_em, c.nome, c.email, a.status, a.inicio
  from public.agendamentos a
  join public.clientes c on c.id = a.cliente_id
  order by a.criado_em desc
  limit 5;
  ```

  Esperado: a ficha sem nome nem e-mail, com `anonimizado_em` preenchido, e o agendamento futuro `cancelado`. Em "Authentication", "Users", a conta não aparece mais.
- [ ] **Tirar o `noindex`.** É o último passo, o que abre o site aos buscadores. Em `frontend/app/layouts/default.vue`, apague a linha `robots: 'noindex, nofollow',` e o comentário acima dela. Em `frontend/tests/e2e/site.spec.ts` (por volta da linha 75), apague a conferência desse `noindex`, ou o teste falha. A página `/meus-agendamentos` tem `noindex` próprio e continua assim. Publique pelo PR de sempre.

## Se algo der errado

Chave ou senha vazada, cópia do banco em lugar público ou conta invadida: siga [incidente.md](incidente.md).

## Corrigir o e-mail de uma cliente

A cliente não troca o próprio e-mail no site; ela pede à Rachel.

1. Confirme que o pedido é dela, por exemplo respondendo pelo celular que está na ficha.
2. No painel, "Authentication", "Users", abra a conta e edite o e-mail (a confirmar no painel: não sei se essa tela permite editar). Se não permitir, não altere `auth.users` por SQL, porque o Auth guarda o e-mail em mais de uma tabela. Pare e pergunte.
3. O gatilho (ação automática do banco) `ao_atualizar_email` copia o novo e-mail para a ficha em `clientes`, desde que a conta esteja confirmada. Confira:

   ```sql
   select nome, email, celular from public.clientes where email = '<E-MAIL-NOVO>';
   ```

## Se alguém encher a agenda com reservas falsas

O limite de horários futuros é por conta, e o e-mail não é verificado, então alguém pode criar várias contas.

1. Se ainda estiver acontecendo, desligue "Allow new users to sign up" em "Authentication" (passo 5). Enquanto estiver desligado, nenhuma cliente nova consegue se cadastrar.
2. Liste o que foi criado no período do ataque (horário de Brasília, `-03`):

   ```sql
   select a.id, a.cliente_id, c.nome, c.email, c.celular, a.inicio, a.criado_em
   from public.agendamentos a
   join public.clientes c on c.id = a.cliente_id
   where a.origem = 'site' and a.status = 'confirmado' and a.inicio > now()
     and a.criado_em between '2026-12-10 14:00-03' and '2026-12-10 18:00-03'
   order by a.criado_em;
   ```

3. Leia a lista e anote o `id` (a primeira coluna, que é o do agendamento, **não** o `cliente_id`) de cada agendamento verdadeiro do mesmo período.
4. Cancele o resto, trocando as datas e os `id` (vários ficam assim: `('<ID-1>', '<ID-2>')`). O `set_config` grava o motivo no histórico:

   ```sql
   begin;
   select set_config('app.motivo_status', 'reserva falsa', true);
   update public.agendamentos set status = 'cancelado'
   where origem = 'site' and status = 'confirmado' and inicio > now()
     and criado_em between '2026-12-10 14:00-03' and '2026-12-10 18:00-03'
     and id not in ('<ID-VERDADEIRO>');
   commit;
   ```

   Se não houver nenhum agendamento verdadeiro no período, apague a linha do `and id not in`. Para uma conta só, troque as linhas do `criado_em` e do `id not in` por `and cliente_id = '<CLIENTE_ID>'`.

5. Apague as contas falsas em "Authentication", "Users", e religue o cadastro.

O banco não tem gatilho que recuse esse `update` (a regra de troca de status fica na função que o painel usa), mas não rodei esses comandos. Para dificultar uma repetição, existe o Cloudflare Turnstile (captcha gratuito) ligado no Auth do Supabase; ele pede mudança no código e está nas pendências do `DESIGN.md`.

## Não conferido

Os nomes de menus e botões do painel do Supabase, a publicação da função (inclusive o `--use-api`, que veio da ajuda do comando) e o comportamento de `verify_jwt` no projeto hospedado, se o `link` pede a senha do banco, a regra do GitHub sobre workflows só rodarem à mão se estiverem na `main`, a política de pausa do plano gratuito, o limite de tentativas do TOTP e o encerramento das sessões quando a senha é redefinida vieram do que o repositório e a documentação indicam, sem teste num projeto real. O dono informou que o painel já abre com TOTP no projeto real; os outros itens desta lista seguem a confirmar. A habilitação do `pg_cron` e a criação do bucket `portfolio` pela migração também não foram testadas no projeto hospedado.
