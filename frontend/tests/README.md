# Guia dos testes

Registro do que cada teste garante. Hoje só existem testes de unidade (testam uma função isolada), em `frontend/app/features/agendamento/lib/`. São 19.

## Como rodar

Dentro de `frontend/`:

```
npm test
```

## agenda.test.ts (12 testes)

`horariosLivres`
- Só oferece horário em que o serviço cabe inteiro na janela de atendimento (um serviço de 2 h 30 só começa às 09:00 e 09:30 de manhã).
- Respeita reservas já feitas e o intervalo de 15 minutos entre atendimentos.
- Ignora reservas de outros dias.
- Não oferece nada em dia sem expediente (segunda-feira, no exemplo).
- No dia de hoje, só mostra horários depois da antecedência mínima.

`proximosDias`
- Lista só os próximos dias com expediente, a partir de amanhã.

`agoraEmSaoPaulo`
- Converte um horário UTC para o fuso de São Paulo (UTC-3), inclusive quando muda o dia.

Formatação
- Preço: mostra "R$ 180" sem centavos, "R$ 162,50" com centavos e "R$ 1.234,56" com milhar.
- Duração: 150 minutos vira "2 h 30", 60 vira "1 h", 45 vira "45 min".
- Data curta: "2026-12-01" vira "ter, 01/12".

`aplicarCupom`
- Aplica o desconto, aceita o código com espaços e minúsculas e devolve o valor final com a mensagem de confirmação.
- Recusa cupom de outro serviço, vencido ou inexistente, com mensagem clara, e mantém o valor original.

## parametros.test.ts (4 testes)

`lerParametros` lê o endereço da página (`?servico=...&data=...&hora=...`). Qualquer pessoa pode digitar outra coisa ali, então só vale o que a agenda mesma geraria.
- Ignora serviço que não existe (inclusive texto malicioso como `<script>`) e volta ao primeiro passo.
- Quando a data não é válida, vai para a escolha de horário, sem data.
- Ignora hora que não está livre e deixa a hora vazia.
- Quando serviço, dia e hora são válidos, pula direto para o passo dos dados da cliente.

## validacao.test.ts (3 testes)

`validarDados` confere os dados da cliente.
- Aceita dados completos, sem nenhum erro.
- Para cada campo errado, devolve uma mensagem que diz como corrigir (nome, e-mail com exemplo, celular com DDD, aceite da política de privacidade).
- Aceita celular com +55 e telefone fixo com DDD.

## Outras checagens

Não são testes de código, mas também falham quando algo está errado. Rode dentro de `frontend/`:

- `npm run check:contrast`: confere 56 pares de cor no contraste AA.
- `npm run check:tokens`: procura cor (hex) ou px soltos no código do site. A pasta `app/components/ui` (código do shadcn-vue) fica de fora.

## Testes no navegador (Playwright)

Entram na Tarefa 3.
