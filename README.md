# Agenda da Rachel

Site e agendamento online da Rachel, nail designer. O site lê serviços, horários e expediente de um banco Supabase e grava cadastros e agendamentos nele. O projeto Supabase real ainda não foi criado: o roteiro está em [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md). Até lá, o site publicado é uma demonstração, e o desenvolvimento usa o Supabase local (Docker).

- O que o produto faz e para quem: [PRODUCT.md](PRODUCT.md) e [docs/product/](docs/product/)
- Visual, tom de voz, componentes e regras: [DESIGN.md](DESIGN.md)

O site usa Nuxt 4, Vue 3 e shadcn-vue, e fica na pasta `frontend/`.

## Rodar

Todos os comandos rodam dentro de `frontend/`:

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

O site precisa do banco. Antes do `npm run dev`, suba o Supabase local (Docker ligado) com `npm run db:start`, `npm run db:reset` e `npm run db:env`. Os detalhes estão no [DESIGN.md](DESIGN.md), em "Como rodar tudo no computador".

| Comando | Para quê |
|---|---|
| `npm test` | Testes unitários (regras de agenda, validação, tradução de erros, função de exclusão de conta, servidor dos e2e) |
| `npm run test:e2e` | Testes no navegador: acessibilidade, celular, fluxo de agendamento. Gera o site antes e precisa do Supabase local no ar |
| `npm run generate` | Gera o site estático em `frontend/.output/public` |
| `npm run lint` / `npm run typecheck` | Qualidade do código |
| `npm run tokens` | Gera `design-system/tokens.css` a partir de `design-system/tokens.json` |
| `npm run check:contrast` | Confere o contraste WCAG de todas as cores |
| `npm run check:tokens` | Procura cor (hex) e px soltos no código do site |

O guia do que cada teste garante está em [frontend/tests/README.md](frontend/tests/README.md).

## Onde fica cada coisa

```
├─ README.md, PRODUCT.md, DESIGN.md   comece por aqui
├─ CLAUDE.md                          instruções para agentes de IA
│
├─ frontend/               o site (Nuxt 4), com package.json próprio
│  ├─ app/
│  │  ├─ pages/            uma página por endereço (/servicos, /agendar…)
│  │  ├─ features/
│  │  │  ├─ agendamento/   fluxo de agendamento, horários livres e suas regras (lib/ + testes)
│  │  │  └─ conta/         Meus agendamentos, Meus dados e exclusão de conta
│  │  ├─ components/
│  │  │  ├─ layout/        cabeçalho, rodapé e faixa de página
│  │  │  └─ ui/            componentes do shadcn-vue, copiados pela CLI; as variantes ficam aqui
│  │  ├─ data/             dados fixos: marca e portfólio (de exemplo)
│  │  ├─ composables/      lógica com estado compartilhada (Supabase, sessão, serviços, horários, expediente)
│  │  └─ assets/css/       main.css: liga os tokens ao shadcn e ao Tailwind
│  ├─ public/              fontes (auto-hospedadas) e _headers (cabeçalhos de segurança)
│  └─ tests/e2e/           testes no navegador (os unitários ficam ao lado do código, *.test.ts)
│
├─ design-system/          identidade visual (fonte única)
│  ├─ tokens.json          cores, tipografia, espaçamento: edite aqui
│  ├─ tokens.css           gerado, não editar
│  ├─ brand/               logos e guia visual (demo.html)
│  └─ scripts/             verificação de contraste
│
├─ docs/                   requisitos, notas de produto e design, planos
├─ supabase/               banco, login e a função excluir-conta: migrações, testes, backup e config local
└─ .github/workflows/      CI (verificações e deploy) e backup diário do banco
```

Pastas que começam com ponto (`.claude`, `.impeccable`, `.obsidian`) são de ferramentas. `node_modules`, `.nuxt` e `.output` são geradas e não vão para o git.

## Onde o site é publicado

No Cloudflare Workers, só com arquivos estáticos (configuração em `frontend/wrangler.jsonc`). Produção: https://rachelferreira-nails.rachel-ferreira-nails.workers.dev

O deploy roda no CI (`.github/workflows/ci.yml`, job `deploy`), depois que a verificação passa:

- Push na `main` publica em produção.
- Cada PR ganha um preview em `https://<branch>-rachelferreira-nails.rachel-ferreira-nails.workers.dev`, sem mexer na produção. PR de fork não publica.

A `main` só recebe mudança por PR com o check `verificar` verde. Push direto é recusado, inclusive para administradores.

## Trocar dados de exemplo pelos reais

O que ainda é fictício está em `frontend/app/data/` (e marcado no site com o selo "Exemplo"); serviços e horários vêm do banco e se cadastram como descreve [docs/ops/projeto-supabase.md](docs/ops/projeto-supabase.md), passo 11. A logo (reconstruída até chegar o arquivo oficial) está em `design-system/brand/`: veja o [README da marca](design-system/brand/README.md).
