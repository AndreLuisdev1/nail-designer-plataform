# O que fazer num incidente

Para quem cuida do sistema e para a Rachel, que é a controladora (quem responde pelos dados das clientes, na LGPD). Este procedimento nunca foi ensaiado, e os nomes de telas do Supabase e do GitHub precisam ser confirmados no painel.

## O que é um incidente

Qualquer um destes, mesmo na dúvida:

- vazou ou sumiu a senha do banco, o endereço de conexão (`SUPABASE_DB_URL`), a chave `service_role` ("secret") ou a chave privada do `age`;
- uma cópia aberta do banco (o dump sem criptografia), ou qualquer cópia dele, foi parar em lugar público (repositório, chat, e-mail, pasta compartilhada);
- alguém entrou na conta da Rachel, de uma cliente, do Supabase ou do GitHub.

A chave pública (`anon` ou `publishable`) não conta: ela já vai para o navegador.

## Primeiros 30 minutos

Anote a hora em que você soube. Avise a Rachel. Depois faça o que se aplica.

| Vazou | O que fazer |
|---|---|
| Senha do banco ou `SUPABASE_DB_URL` | No Supabase, troque a senha do banco ("Project Settings", "Database"; só letras e números). Copie de novo o endereço do "Session pooler" e atualize o segredo `SUPABASE_DB_URL` no GitHub ([projeto-supabase.md](projeto-supabase.md), passo 8). Rode o backup à mão para testar. |
| `service_role` ou "secret" | Em "Project Settings", "API Keys", crie uma chave nova e revogue a antiga (a confirmar: nas chaves antigas, em formato JWT, a troca é do segredo JWT e muda também a chave pública). Se a pública mudar, atualize a variável `SUPABASE_ANON_KEY` e publique o site de novo. Confira se a função `excluir-conta` precisa ser publicada outra vez (passo 6; a confirmar). |
| Chave privada do `age` | Gere um par novo (passo 7), troque a variável `AGE_PUBLIC_KEY` e rode o backup. Apague os backups antigos: os rascunhos "Backup" na página "Releases" (e, se ainda houver, os artefatos `backup-` na aba Actions). Veja abaixo o que continua exposto. |
| Cópia aberta em lugar público | Tire do ar. Se entrou num commit, apagar o arquivo não apaga o histórico: trate como vazado. Troque as senhas das contas administrativas. |
| Conta invadida | Da Rachel: rode `delete from private.admins where user_id = '<ID>';` (corta o acesso de administradora na hora) e depois apague a conta e recrie pelo passo 12. De cliente: apague a conta em "Authentication", "Users" (a ficha é anonimizada e os horários futuros são cancelados; ela perde o histórico). Do Supabase ou GitHub: troque a senha, encerre as outras sessões e revise o segundo fator. |

Sobre cópias antigas: trocar a chave do `age` não protege o que já foi gerado. As cópias já geradas continuam abrindo com a chave antiga. As que foram guardadas como artefato do Actions (o jeito antigo) podem ter sido baixadas por qualquer pessoa com conta no GitHub; as que estão em rascunho de release, só por quem tem permissão de escrita no repositório. Cada cópia tem os dados das clientes, os hashes das senhas e o segredo do TOTP da Rachel. Se a chave privada vazou, considere esses dados expostos e cadastre o TOTP dela de novo.

Para encerrar todas as sessões do site: procure a opção em "Authentication", "Users", ou troque o segredo JWT, se o plano permitir (a confirmar). Um token de acesso já emitido pode continuar valendo até expirar (1 hora na configuração local, `jwt_expiry`; confirmar no projeto real).

## Quem decide avisar

A Rachel decide, com apoio de quem cuida do sistema. A LGPD (art. 48) manda comunicar à ANPD e às clientes afetadas o incidente que possa causar risco ou dano relevante. A Resolução CD/ANPD nº 15/2024 dá o prazo de 3 dias úteis, e a primeira comunicação pode ser preliminar (confirmar com a assessoria jurídica). O prazo é curto: procure a orientação no mesmo dia.

## O que registrar

Guarde fora do repositório, mesmo que a decisão seja não comunicar:

- data e hora do incidente e de quando foi descoberto;
- o que aconteceu e quais dados e quantas pessoas podem ter sido afetados;
- quem fez o quê, e quando;
- se houve comunicação à ANPD e às clientes, e por quê.
