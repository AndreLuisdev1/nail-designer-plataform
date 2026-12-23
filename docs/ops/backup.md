# Backup do banco

Para o dono do projeto. Explica o que o backup guarda, onde fica, como abrir uma cópia e como restaurá-la. O workflow que faz o backup é `.github/workflows/backup.yml`. O roteiro para criar o projeto e as chaves está em [projeto-supabase.md](projeto-supabase.md).

## O que o workflow faz

O workflow `Backup` roda todo dia às 06:00 UTC (03:00 em Brasília) e também quando você clica em "Run workflow" na aba Actions do GitHub. Em cada rodada, na ordem:

1. Acessa a API e o banco do projeto Supabase. Essa atividade impede que o plano gratuito pause o projeto por falta de uso.
2. Gera uma cópia do banco com `pg_dump` (programa do Postgres que exporta o banco) pelo script `supabase/backup/dump.sh`.
3. Criptografa a cópia com `age` (programa de criptografia) usando a chave pública que está na variável `AGE_PUBLIC_KEY`, e apaga a cópia sem criptografia.
4. Guarda só o arquivo criptografado, com o nome `agenda-AAAA-MM-DD.dump.age`, num release em rascunho (página "Releases" do repositório, visível só para quem tem permissão de escrita).
5. Apaga os rascunhos de backup que completaram 30 dias.

A conexão do job com o banco exige criptografia (`PGSSLMODE=require`). O log da rodada não mostra a URL do banco nem o conteúdo da cópia.

## O que entra e o que não entra

Entram três schemas do banco (`dump.sh`: `--schema=public --schema=private --schema=auth`):

- `public`: clientes, consentimentos, agendamentos, histórico de status, serviços, categorias, faixas de atendimento, bloqueios, configurações, avaliações, a lista de fotos do portfólio (só os nomes dos arquivos) e os dados de contato.
- `private`: a lista de administradoras (`private.admins`).
- `auth`: as contas do login, com e-mail e a senha já transformada em hash (impossível de ler, mas ainda é dado pessoal), as identidades de login e o segredo do TOTP da Rachel. Por isso, perder a chave privada do `age` vaza mais do que hashes de senha.

Não entram:

- Os dados de sete tabelas do `auth`: `refresh_tokens`, `sessions`, `mfa_amr_claims`, `mfa_challenges`, `flow_state`, `one_time_tokens` e `audit_log_entries`. Elas têm tokens de sessão ativos, endereços IP e e-mails. Depois de uma restauração, todo mundo precisa entrar de novo.
- Os arquivos do Storage, ou seja, as fotos do portfólio (bucket `portfolio`). O backup guarda a lista delas, mas não as imagens. Se o projeto for perdido, a lista volta e as fotos não: cada item fica sem imagem até ser enviado de novo. Por isso as fotos originais devem ficar com a Rachel, porque o painel envia só a versão recortada (960 × 1200 px). Não há backup das imagens.
- Os outros schemas do projeto (os que o Supabase mantém por conta própria).
- O que se configura no painel do Supabase (Site URL, regras do Auth). Está descrito em [projeto-supabase.md](projeto-supabase.md).
- O código das Edge Functions `excluir-conta` e `redefinir-senha`. Ele está no repositório, em `supabase/functions/`.

## Onde a cópia fica e quem pode baixar

Na página "Releases" do repositório, nos itens "Backup AAAA-MM-DD" marcados como "Draft" (rascunho). Entre no GitHub com a sua conta e baixe o arquivo `.age` direto, sem `.zip`. O workflow apaga cada cópia quando ela completa 30 dias.

O repositório é público, mas um release em rascunho só aparece para quem tem permissão de escrita nele (os donos, os colaboradores e os aplicativos autorizados a escrever). **Nunca publique um desses rascunhos** (botão "Publish release"): isso deixaria a cópia aberta para qualquer pessoa. Por isso também o workflow não usa artefato nem cache do Actions, que qualquer conta do GitHub pode baixar num repositório público.

A criptografia continua sendo a segunda proteção: quem não tem a chave privada recebe um arquivo ilegível. Por isso:

- Se a chave ou uma cópia vazar, siga [incidente.md](incidente.md).
- A chave privada nunca vai para o GitHub nem para o repositório. Fica no gerenciador de senhas e em uma cópia offline.
- Se a chave privada se perder, nenhum backup pode ser aberto, e não há como recuperá-la.
- O arquivo sem criptografia (`agenda.dump`) é dado de cliente. Apague depois de usar.
- Nunca abra uma cópia dentro da pasta do repositório: ele é público, e um `git add .` publicaria os dados. O `.gitignore` do repositório ignora `*.dump`, `*.age` e `chave-privada*` como segunda barreira, mas a regra é trabalhar fora dele.

## Abrir uma cópia

Trabalhe numa pasta temporária **fora do repositório** (por exemplo `C:\restauracao`). Baixe para lá o arquivo `agenda-AAAA-MM-DD.dump.age` do rascunho. Com o `age` instalado e a chave privada em `chave-privada-backup.txt` (copie-a para a mesma pasta e apague a cópia no fim):

```
age -d -i chave-privada-backup.txt -o agenda.dump agenda-AAAA-MM-DD.dump.age
```

Use `-o` para nomear o arquivo de saída. No PowerShell do Windows, o `>` regrava o arquivo em outra codificação e estraga o conteúdo.

## Restaurar

O caminho provado é restaurar num Supabase local novo, no seu computador. O teste automático `npm run db:restaurar-teste` (dentro de `frontend/`) faz esse caminho inteiro: cria uma conta e um agendamento, gera o dump com o `dump.sh`, recria o banco, restaura com o `restaurar.sh` e confere que a ficha, o agendamento, os consentimentos e o login com a mesma senha voltaram iguais. O teste apaga o banco local e termina com `npm run db:reset`.

**Restaurar dentro do projeto hospedado no Supabase não foi provado.** A restauração usa `--disable-triggers`, que exige superusuário, e o papel `postgres` do projeto hospedado não é superusuário. No banco local, o papel `postgres` também não consegue o equivalente: o banco recusa com `permission denied to set parameter "session_replication_role"` (registrado na tarefa 13). Não sei se o `postgres` do projeto hospedado teria a permissão. Se um dia precisar restaurar o projeto real, restaure primeiro localmente, confira os dados, e só então decida como levá-los ao projeto.

### Passo a passo local

Antes de restaurar, atualize a CLI do Supabase (o pacote `supabase` do `frontend/package.json`). Se o Auth do projeto hospedado for mais novo que o do seu Supabase local, a restauração pode falhar por colunas que não existem aqui. Dentro de `frontend/`: `npm install -D supabase@latest` (isso altera o `package.json` e o `package-lock.json`; não testei a atualização).

Precisa de Docker Desktop ligado, do repositório clonado, do `age` e da chave privada. Os comandos de `docker` abaixo foram escritos para o Git Bash. Trabalhe na pasta temporária fora do repositório (a do `agenda.dump`). Só o passo 1 roda dentro de `frontend/`, e o passo 4 aponta para o `restaurar.sh` pelo caminho completo do repositório.

1. Suba o Supabase local e deixe o banco só com as migrações, sem dados de exemplo. Dentro de `frontend/` (o `db reset` sem `--remote` age só no banco local):

   ```
   npm run db:start
   npx supabase --workdir .. db reset --no-seed
   ```

2. Abra a cópia na pasta temporária (comando da seção anterior). O resultado é `agenda.dump`.

3. Confira o nome do container do banco. Deve aparecer `supabase_db_nail-designer-plataform`:

   ```
   docker ps --format "{{.Names}}"
   ```

4. Copie a cópia para dentro do container e rode o `restaurar.sh` lá. O `restaurar.sh` pede o `pg_restore` e o `psql` na versão 17 ou mais nova, que o container do banco já traz. O `tr -d '\r'` tira as quebras de linha do Windows, que fazem o script falhar:

   ```
   export MSYS_NO_PATHCONV=1
   BANCO=supabase_db_nail-designer-plataform
   REPO=/c/caminho/do/repositorio
   docker cp agenda.dump $BANCO:/tmp/agenda.dump
   tr -d '\r' < $REPO/supabase/backup/restaurar.sh | docker exec -i $BANCO sh -s -- postgresql://supabase_admin:postgres@127.0.0.1:5432/postgres /tmp/agenda.dump
   docker exec $BANCO rm -f /tmp/agenda.dump
   ```

   Troque `REPO` pelo caminho do repositório no seu computador, no formato do Git Bash (`C:\Dev\projeto` vira `/c/Dev/projeto`). A linha `export MSYS_NO_PATHCONV=1` evita que o Git Bash troque `/tmp/...` por um caminho do Windows. Sem erro na tela, a restauração terminou.

5. Confira os números. Eles devem bater com os do projeto real no dia da cópia (rode a mesma consulta no SQL Editor do Supabase):

   ```
   docker exec $BANCO psql postgresql://supabase_admin:postgres@127.0.0.1:5432/postgres -c "select (select count(*) from auth.users) as contas, (select count(*) from public.clientes) as fichas, (select count(*) from public.agendamentos) as agendamentos"
   ```

6. Terminou? Apague o dado restaurado e a cópia aberta. Dentro de `frontend/`:

   ```
   npm run db:reset
   ```

   Depois apague a pasta temporária inteira (`agenda.dump`, o `.age` e a cópia da chave privada).

Variante sem container: `bash <caminho-do-repositório>/supabase/backup/restaurar.sh <url-do-banco-local-como-superusuário> agenda.dump`, com `psql` e `pg_restore` 17 ou mais novos instalados no computador. Não testei esta variante. No Windows, faça o checkout com `git config core.autocrlf false`, ou o `bash` falha nas quebras de linha.

### Cuidados com o `restaurar.sh`

- O script roda `truncate public.configuracoes`, que esvazia a tabela de regras da agenda antes de restaurar (as migrações já criam uma linha, e a restauração colidiria com ela). Por isso o script recusa qualquer URL de banco que não seja local. Aponte só para um banco local que possa ser apagado.
- Desde a versão 1.1, a migração `20261207000100_` também insere uma linha em `public.contato`, e o script esvazia só `configuracoes`. O `pg_restore` roda com `--exit-on-error`, então a restauração deve parar com chave duplicada em `contato`. Não rodei: confirme com `npm run db:restaurar-teste`. Se falhar, o script precisa de um `truncate public.contato` (mudança de código, que esta documentação não fez).
- A URL de superusuário leva a senha na linha de comando, e outros programas do computador podem lê-la. Num Supabase local de teste não há problema (a senha local é `postgres`). Num servidor de verdade, não use este jeito.
- O script restaura só os dados (`--data-only`): as tabelas vêm das migrações. Por isso o banco precisa ter sido criado com `db reset --no-seed`, e a pasta `supabase/migrations/` precisa estar na mesma versão do dia da cópia.

## LGPD

As cópias ficam 30 dias. Quando uma cliente exclui a conta, os dados da conta e da ficha somem do banco na hora e das cópias em até 30 dias. Os registros de acesso do Auth (`auth.audit_log_entries`) são outra coisa: a exclusão não os apaga. No banco local, as linhas continuaram depois de excluir a conta, com o e-mail; o campo de IP estava vazio (no projeto hospedado pode vir preenchido, a confirmar). Eles não entram nas cópias. O prazo para limpá-los no banco é uma decisão aberta, e o SQL está no passo 15 de [projeto-supabase.md](projeto-supabase.md). A página de privacidade (`frontend/app/pages/privacidade.vue`) diz o mesmo. Se você restaurar uma cópia antiga, repita as exclusões feitas depois dela.

## Quando o backup para

- Sem a variável `SUPABASE_URL`, o job é pulado (não falha). Se a variável não foi criada (passo 8 de [projeto-supabase.md](projeto-supabase.md)), nada roda.
- Com o workflow parado, as cópias antigas **não** são apagadas sozinhas. Se ele ficar parado, apague na página "Releases" os rascunhos com mais de 30 dias, que é o prazo prometido em `/privacidade`.
- O GitHub desativa workflows agendados de repositório público depois de 60 dias sem atividade. O passo final do workflow (`gh workflow enable backup.yml`) deve reativar o próprio agendamento e reiniciar essa contagem (não conferi), mas só roda se o workflow rodar. Se ele nunca rodou ou já foi desativado, ligue de novo em Actions, no workflow Backup, pelo botão "Enable workflow".
- O GitHub avisa por e-mail quando uma rodada falha. Confira em Settings, Notifications, que o aviso de Actions está ligado na sua conta.
- O backup só roda a partir do ramo `main`: o GitHub só dispara agendamento e "Run workflow" de workflows que estão no ramo padrão.

## Não conferido

Não sei se o workflow já rodou no GitHub (a confirmar na aba Actions). Não verifiquei a instalação do cliente do Postgres 17 no runner, a conexão pelo pooler do Supabase nem o efeito dos 60 dias. A criação do rascunho e a limpeza foram simuladas com um `gh` falso: rode o workflow à mão depois de mesclar e confira que o rascunho apareceu. A restauração foi testada só no Supabase local.
