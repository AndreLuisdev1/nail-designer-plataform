# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Nuxt 4 + Vue 3 + TypeScript, shadcn-vue (Reka UI), Tailwind v4 ligado aos tokens. Testes: Vitest, Playwright e axe. Lint: ESLint + Prettier. Hospedagem: Cloudflare Workers com arquivos estáticos; o site é gerado estático e lê o Supabase (banco e login) no navegador. O site está no ar, ligado ao projeto Supabase real (região de São Paulo). Detalhes no DESIGN.md, seção 6.

## Users

- **Clientes da Rachel:** chegam quase sempre pelo link do WhatsApp, no celular. Querem ver serviços, preços e trabalhos, e marcar um horário sem a troca de mensagens.
- **Rachel (admin):** nail designer que atende sozinha. Gerencia agenda, serviços, horários e clientes num painel (`/painel`), com senha e código TOTP. Também decide quais avaliações vão ao site e edita as fotos do portfólio e os dados de contato.

## Product Purpose

Trocar o agendamento manual (WhatsApp + papel) por um sistema em que a cliente escolhe um horário livre e a Rachel administra a agenda. Sucesso: menos ida e volta de mensagens, zero horário marcado em dobro, visão clara de ocupação e faturamento. Detalhes em `docs/product/REQUIREMENTS.md`.

## Positioning

É o site e a agenda de uma profissional específica, não um marketplace: uma única nail designer, que atende em casa, com o alongamento de unhas como especialidade.

## Operating Context

- Atendimento na casa da Rachel: Rua José Bonifácio, 422, Jardim Rafael, Caçapava-SP (publicado completo por decisão do usuário; ver "Em aberto").
- Contato: (12) 99657-9458, WhatsApp e ligação. Instagram: @rachelferreira.nails. E-mail ainda não informado, e a página de contato esconde a linha de e-mail enquanto ele estiver vazio. Esses dados e o endereço moram na tabela `contato` do banco e a Rachel os edita em `/painel/site`; o `frontend/app/data/marca.ts` não tem mais nenhum deles.
- Fuso fixo `America/Sao_Paulo`.
- Prazo de cancelamento e reagendamento definido pela Rachel (padrão de 48 h).

## Capabilities and Constraints

- Áreas: pública (início, serviços, portfólio, sobre, contato, privacidade, termos), cliente (agendar, meus agendamentos, meus dados) e admin (`/painel`: agenda, marcar horário, serviços, horários, clientes, avaliações, site). A cliente avalia o atendimento concluído; a avaliação só aparece no início do site com a autorização dela e a aprovação da Rachel, e só com o primeiro nome. Um atendimento confirmado vira "concluído" sozinho, de 10 em 10 minutos, depois do horário de fim.
- Coleta mínima: nome, e-mail, celular. Celular nunca público.
- Backend: Supabase (banco, login e Storage). Serviços, horários, agendamentos, contato, avaliações e a lista de fotos do portfólio vêm do banco; os arquivos das fotos ficam no Storage. Continuam como exemplo, rotulados, o retrato da Rachel e o texto da página "Sobre". As fotos do portfólio são reais e já estão no banco de produção (19/12/2026); a prévia em `frontend/public/portfolio-previa` só aparece se o banco ficar sem fotos.

## Brand Commitments

- **Nome da marca: Rachel Ferreira Nail Designer** (confirmado em 27/11/2026, igual à logo). "Agenda da Rachel" é o nome do projeto.
- **Logo: oficial.** A versão em `design-system/brand/` vem da imagem do Instagram (150 px): monograma RF vetorizado e nome refeito em Cinzel. Trocar só se chegar um SVG ou PDF em alta resolução.
- Nunca usar emoji como ícone. Nunca exibir dado fictício sem rótulo.
- Direção visual: o usuário escolheu de propósito o padrão do setor (serifa para títulos, sans geométrica, muito respiro), em vez das direções sorteadas, em 26/11/2026. A paleta é a dourada (taupe e dourado da logo), escolhida pelo dono em 27/11/2026; ver DESIGN.md. A régua de acabamento é a de estúdios de beleza premium brasileiros (sem referência específica).

## Evidence on Hand

- As fotos reais entram pelo painel (`/painel/site`), recortadas em 4:5, e as fotos da mesma unha são juntas num "trabalho" que o site mostra em leque. Sem nenhuma foto cadastrada, o site mostra a prévia com as fotos reais da pasta `portfolio-previa`. Não inventar trabalhos.
- Depoimento só existe se vier de uma avaliação real, autorizada e aprovada; sem ela, a seção "O que dizem as clientes" nem aparece. Não inventar feedbacks, notas, número de clientes ou preços como se fossem reais.

## Product Principles

1. Marcar é mais rápido que mandar mensagem.
2. A cliente vê o preço e a duração antes de decidir.
3. Privacidade é padrão: só o primeiro nome aparece em público, e nada pessoal fica guardado no navegador.
4. O trabalho da Rachel é a vitrine; a interface não compete com ele.

## Accessibility & Inclusion

WCAG 2.2 AA (RNF-21). Mobile primeiro, margem lateral de 16 px, nenhuma rolagem horizontal.

## Em aberto

- Nome oficial do estúdio e logo.
- Endereço: o usuário escolheu publicar o endereço completo. Alternativa recomendada por segurança: publicar só o bairro e enviar o endereço depois do agendamento confirmado.
- Itens já listados em `docs/product/REQUIREMENTS.md` (verificação de e-mail, retenção de dados, desempenho, backup).
