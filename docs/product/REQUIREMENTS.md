# Requisitos — Agenda da Rachel

Contexto em [PRODUCT.md](../../PRODUCT.md). Cada requisito tem um ID para ser referenciado em planos, testes e commits.

Situação em 07/12/2026, conferida no código:

- Entregues: RF-01, RF-02, RF-10, RF-11, RF-12 (sem cupom), RF-13, RF-16 (sem troca de e-mail), RF-20, RF-22, RF-23, RF-27, RF-28 (oculta, não remove) e RF-29.
- Parciais: RF-03 e RF-15 (funcionam sem imagens), RF-04 (as páginas existem, em rascunho), RF-21 (a tabela `bloqueios` vale para os horários, sem tela) e RF-26 (o prazo está em `configuracoes`, sem tela).
- Sem código: RF-14, RF-24, RF-25 e RF-30.

---

# REQUISITOS FUNCIONAIS

## Área pública (sem login)

**RF-01 — Página de serviços**
Exibe cada serviço ativo com nome, descrição, duração e valor.
- Aceite: serviço desativado pela Rachel não aparece; alteração de valor aparece sem novo deploy.

**RF-02 — Portfólio**
Galeria de imagens de trabalhos da Rachel.
- Aceite: a Rachel adiciona e remove imagens pelo painel (RF-29).
- Entregue em `/portfolio` e nas três primeiras fotos do início, lidas de `portfolio_itens` (só as ativas, na ordem do painel). Sem nenhuma foto cadastrada, o site mostra espaços "Foto de exemplo".

**RF-03 — Feedbacks públicos**
Exibe os feedbacks publicados (nota, comentário, imagens).
- Aceite: mostra apenas o primeiro nome da cliente; nunca e-mail ou celular.
- Entregue na página inicial, na seção "O que dizem as clientes": até 6 avaliações aprovadas e com comentário, cada uma com nota e primeiro nome. A seção não aparece sem avaliação aprovada. **Ainda não entregue:** as imagens.

**RF-04 — Política de privacidade e termos de uso**
Páginas acessíveis a partir de qualquer tela.

## Cliente

**RF-10 — Cadastro**
Cria conta com nome, e-mail, celular e senha, na etapa de dados do agendamento. O e-mail não é confirmado (decisão de 01/12/2026, para não depender de envio de e-mail).
- Aceite: se o e-mail já tem conta, o site avisa e orienta a entrar com a senha.
- Aceite: aceite da política de privacidade e dos termos é obrigatório e registrado com data/hora.
- Aceite: consentimento para receber promoções é opcional, separado e desmarcado por padrão.

**RF-11 — Login por e-mail e senha**
A cliente entra com o e-mail e a senha cadastrados. A Rachel (admin) entra com senha e segundo fator (RNF-01).
- Aceite: o erro de login não diz qual dos dois está errado ("e-mail ou senha incorretos"). O cadastro, ao contrário, avisa que o e-mail já tem conta (RF-10).
- Aceite: a sessão da cliente fica só na memória do navegador; ao recarregar a página, e-mail e senha são pedidos de novo.
- Aceite: a sessão da Rachel no painel fica lembrada no aparelho dela por até 7 dias (decisão do dono, 02/12/2026), só para o painel; "Sair" apaga na hora. Nenhum dado de cliente é guardado no aparelho.
- Aceite: a cliente logada pode alterar a própria senha.
- Aceite: a recuperação de senha não é automática (não há envio de e-mail); a cliente fala com a Rachel, que redefine a senha pelo painel (RF-27). A senha provisória aparece uma vez; o site não obriga a cliente a trocá-la.

**RF-12 — Agendar**
A cliente escolhe o serviço, depois um horário livre, e confirma.
- Aceite: só aparecem horários em que a duração do serviço cabe inteira na janela disponível.
- Aceite: duas clientes não conseguem confirmar o mesmo horário, mesmo ao mesmo tempo.
- Aceite: cupom válido (RF-24) pode ser aplicado e o valor final é exibido antes de confirmar.

**RF-13 — Meus agendamentos**
Lista os agendamentos futuros e passados da própria cliente, com status.
- Aceite: a cliente nunca vê agendamentos de outra pessoa.
- Entregue em `/meus-agendamentos`: agendamentos futuros confirmados ou aguardando a Rachel aparecem em "Próximos", e os futuros cancelados, recusados ou reagendados em "Cancelados", cada um com o status. Desde a versão 1.1, o que já passou não aparece mais na lista (o concluído dos últimos 30 dias aparece em "Como foi seu atendimento?" até ser avaliado, RF-15). Sem sessão, a página pede e-mail e senha.

**RF-14 — Solicitar cancelamento ou reagendamento**
A cliente pede cancelamento ou reagendamento (escolhendo um novo horário livre) até o prazo definido pela Rachel (padrão: 48h antes).
- Aceite: fora do prazo o botão fica indisponível, com a orientação de falar diretamente com a Rachel.
- Aceite: o agendamento fica como "aguardando aprovação" até a Rachel decidir; o resultado aparece em "Meus agendamentos".
- Aceite: no reagendamento, o novo horário fica reservado enquanto aguarda aprovação.

**RF-15 — Feedback**
Após um atendimento com status "concluído", a cliente pode enviar um feedback: nota, comentário e até 2 imagens.
- Aceite: um feedback por atendimento.
- Aceite: imagens só em JPG/PNG/WebP, com tamanho máximo definido; metadados (EXIF/GPS) removidos no upload.
- Aceite: a cliente autoriza explicitamente a publicação do feedback e das imagens antes de enviar.
- Aceite: o feedback só aparece no site depois que a Rachel aprova (RF-28).
- Entregue em "Como foi seu atendimento?", na página `/meus-agendamentos`: nota de 1 a 5, comentário de até 500 caracteres e a caixa de autorização. Vale para atendimento concluído nos últimos 30 dias, um por atendimento (`enviar_feedback`). **Ainda não entregue:** as imagens e a remoção de metadados; o Storage existe, mas o feedback não o usa.

**RF-16 — Meus dados**
A cliente edita nome, e-mail e celular (o e-mail ainda não, ver abaixo), altera o consentimento de promoções, baixa seus dados e exclui a conta (LGPD, art. 18).
- Aceite: ao excluir a conta, os dados pessoais são apagados ou anonimizados; feedbacks publicados são removidos ou anonimizados.
- Entregue em "Meus dados", na página `/meus-agendamentos`: editar nome e celular, ligar e desligar o consentimento de promoções, alterar a senha, baixar os dados (arquivo JSON, com as avaliações) e excluir a conta.
- Exclusão: a Edge Function `excluir-conta` apaga o usuário no Auth; o banco anonimiza a ficha (nome, e-mail e celular viram nulos) e cancela os agendamentos futuros. Os passados ficam sem identificação. Nos feedbacks, o comentário e o nome são limpos e o feedback fica oculto; a nota continua, sem identificação.
- **Ainda não entregue:** trocar o e-mail. Sem confirmação por e-mail, mudá-lo livremente pioraria o risco de e-mail não verificado (ver "Em aberto").

## Rachel (Admin)

**RF-20 — Janela de horários**
Define, semana a semana, as faixas de horário de cada data (mudança de 02/12/2026: o horário fixo por dia da semana deixou de existir). Uma pausa são duas faixas.
- Aceite: alterações não apagam agendamentos já confirmados.
- Entregue em `/painel/horarios`: adicionar, editar e remover faixas de hoje em diante, copiar a semana anterior, aviso de reservas afetadas e de semanas vazias.
- **Fora do painel:** as regras gerais (intervalo entre atendimentos, passo, antecedência mínima, dias abertos, limite de horários futuros) continuam em `configuracoes`, mudadas por SQL.

**RF-21 — Bloqueios pontuais**
Bloqueia datas ou faixas específicas (férias, feriados, compromissos).
- Aceite: horários bloqueados deixam de aparecer para as clientes na hora.
- Hoje: a tabela `bloqueios` é respeitada por `horarios_disponiveis`, mas o painel não tem tela para ela. Para fechar um período, a Rachel tira ou encurta a faixa de atendimento.

**RF-22 — Serviços**
Cria, edita e desativa serviços (nome, descrição, duração, valor) sem mexer em código.
- Entregue em `/painel/servicos`, com categoria, ordem e a opção de mostrar a duração para a cliente.

**RF-23 — Agenda**
Visualiza a agenda por dia e por semana; cria agendamento manual (cliente que marcou por fora); altera status: confirmado, concluído, faltou, cancelado.
- Entregue em `/painel` (agenda) e `/painel/marcar` (reserva manual, para cliente nova ou existente, com preço editável).

**RF-24 — Cupons e promoções**
Cria cupons (código digitado pela cliente) e promoções (desconto automático) sem mexer em código.
- Regras configuráveis: desconto em % ou R$, início e fim da validade, serviços em que vale, limite total de usos, limite de usos por cliente.
- Aceite: cupom expirado, esgotado ou fora dos serviços válidos é recusado com mensagem clara.

**RF-25 — Aprovar solicitações**
Aprova ou recusa pedidos de cancelamento e reagendamento.
- Aceite: pedidos pendentes ficam destacados no painel.

**RF-26 — Prazo de cancelamento**
Define o prazo mínimo (em horas) para a cliente solicitar cancelamento ou reagendamento.

**RF-27 — Clientes**
Lista clientes com nome, e-mail, celular e histórico de agendamentos.
- Entregue em `/painel/clientes`: busca por nome ou celular, histórico, edição e anonimização de ficha manual, e redefinição de senha de cliente com conta.

**RF-28 — Moderação de feedbacks**
Aprova antes da publicação, oculta ou remove feedbacks.
- Entregue em `/painel/avaliacoes`: "Publicar no site" e "Tirar do site". A função `admin_moderar_feedback` recusa publicar o que a cliente não autorizou. Não há remoção: ocultar é o que existe.

**RF-29 — Portfólio**
Adiciona e remove imagens do portfólio.
- Entregue em `/painel/site`: adicionar foto com recorte 4:5 no navegador, editar título, descrição e visibilidade, mudar a ordem e excluir (o arquivo sai do Storage antes do item). O bucket aceita WebP ou JPEG de até 1 MB.

**RF-30 — Dashboard**
Métricas por período selecionável:
- Faturamento estimado (soma dos valores dos atendimentos concluídos).
- Número de agendamentos e de clientes (novas e recorrentes).
- Serviços mais agendados.
- Taxa de ocupação da agenda e horários mais ociosos.
- Faltas e cancelamentos.
- Uso de cupons e promoções.

---

# REQUISITOS NÃO FUNCIONAIS

## Segurança e privacidade

**RNF-01** — Apenas a Rachel acessa o painel administrativo, com senha forte e autenticação em dois fatores.

**RNF-02** — Autorização verificada no servidor: cada cliente acessa somente os próprios dados e agendamentos.

**RNF-03** — O celular da cliente é visível apenas para a própria cliente e para a Rachel: nunca em páginas públicas, feedbacks, URLs, logs ou respostas de API destinadas a terceiros.

**RNF-04** — Coleta mínima: apenas nome, e-mail e celular (LGPD, art. 6º, III). Nenhum dado pessoal armazenado no navegador além da sessão.

**RNF-05** — Consentimento de promoções registrado com data/hora e revogável a qualquer momento.

**RNF-06** — Nenhuma chave ou segredo no código; tudo em variáveis de ambiente.

**RNF-07** — Limite de tentativas em login, cadastro e reset de senha.

**RNF-08** — Senhas (da cliente e da Rachel) armazenadas apenas com hash forte (ex.: Argon2 ou bcrypt).

**RNF-09** — HTTPS em todo o site; logs sem dados pessoais.

**RNF-10** — Uploads validados no servidor (tipo real do arquivo, tamanho) e servidos sem os metadados originais.

## Usabilidade

**RNF-20** — Mobile-first: todo o fluxo da cliente funciona bem no celular (a maioria vai chegar pelo link do WhatsApp).

**RNF-21** — Acessibilidade WCAG 2.2 AA.

**RNF-22** — Datas e horários sempre no fuso `America/Sao_Paulo`.

---

# Em aberto

- **Verificação de e-mail e recuperação automática de senha:** dependem de SMTP; adiadas por decisão do dono (01/12/2026). Enquanto isso, o e-mail da cliente não é verificado.
- **Notificações:** canal para avisar a cliente (confirmação, resultado de cancelamento, lembrete) e a Rachel (novo agendamento, pedido pendente). WhatsApp tem custo e burocracia; e-mail é a alternativa.
- **Retenção de dados:** decidido em 30/11/2026: 24 meses sem agendar, aviso por e-mail e anonimização. Nada disso está implementado, e o aviso por e-mail depende de SMTP. A política de privacidade diz que a rotina está em preparação e que a anonimização ou exclusão pode ser pedida à Rachel. Antes de haver dado real, o dono decide: implementar a rotina (SQL rodado à mão, ou `pg_cron`, que a versão 1.1 já usa para concluir atendimentos; no projeto hospedado, a confirmar) ou mudar o texto.
- **Desempenho:** as metas estão no DESIGN.md, seção 7. Falta medir o JS inicial.
- **Backup do banco:** a custo zero, por workflow agendado no GitHub Actions com dump criptografado (decisão de 01/12/2026); precisa funcionar, com restauração testada, antes de guardar dados reais de clientes. A primeira rodada no GitHub: a confirmar.
