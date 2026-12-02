# Arquitetura · Origem: Ponto da Terra

Visão da arquitetura da aplicação (frontend, backend, banco, cache, fila e deploy), das camadas do código e das decisões técnicas. As decisões mais importantes têm um ADR em [`docs/adr/`](adr).

## Visão geral

```mermaid
flowchart LR
  U["Navegador<br/>comprador, artesão, admin"] -->|HTTPS · HTML/JS| S["Site Next.js<br/>Vercel"]
  U -->|HTTPS · REST + JWT| A["API Express 5<br/>Vercel (função serverless)"]
  A -->|Prisma · TCP+TLS| P[("PostgreSQL<br/>Neon")]
  A -->|RESP · TCP+TLS| R[("Redis<br/>Upstash: cache")]
  A -->|HTTPS| Q["QStash<br/>fila"]
  Q -->|webhook assinado| A
  A -->|HTTPS| B["Vercel Blob<br/>fotos"]
  A -->|SMTP| M["E-mail<br/>Mailtrap"]
```

- **Frontend:** Next.js 16 (App Router) com Chakra UI, em `src/`. Não conhece a URL de nenhuma rota fora de `src/services/`.
- **Backend:** Node.js 22, Express 5 e TypeScript, em `backend/src/`. Valida com Zod, autentica com JWT e gera o Swagger dos mesmos esquemas.
- **Dados:** PostgreSQL pelo Prisma (24 modelos, migrations versionadas). Nada de dados em memória como substituto do banco.
- **Cache:** Redis, com invalidação por versão do catálogo ([ADR-001](adr/adr-001-adotar-cache-no-redis-com-fallback-para-o-postgresql-na-camada-de-servicos-da-vitrine.md)).
- **Assíncrono:** Transactional Outbox + fila. Localmente BullMQ sobre Redis (processo `worker`); na Vercel, QStash chamando um webhook da própria API.
- **Deploy:** site e API em projetos separados na Vercel; CI e CD no GitHub Actions ([ci.yml](../.github/workflows/ci.yml) e [deploy.yml](../.github/workflows/deploy.yml)). As imagens Docker também são publicadas no GitHub Container Registry.

## Camadas do backend

Cada módulo de `backend/src/modules/<assunto>/` segue o mesmo caminho para uma requisição:

```text
rota (Express)  →  middlewares  →  service  →  Prisma  →  PostgreSQL
 <x>.routes.ts      autenticar,      <x>.service.ts
                    autorizar,
                    validar (Zod)
```

| Camada | Responsabilidade | Onde |
|---|---|---|
| **Rotas** | Declaram o endpoint e a documentação Swagger (`documentar`), encadeiam os middlewares e chamam o service. Cada handler tem poucas linhas: recebe a entrada já validada e devolve o envelope. | `modules/*/*.routes.ts` |
| **Middlewares** | Autenticação (JWT e `tokenVersion`), autorização por perfil (`somente(...)`), validação (Zod), limite de tentativas, tratamento de erros. | `shared/` |
| **Services** | Regras de negócio: estoque, preço, frete, curadoria, status dos pedidos, notificações. | `modules/*/*.service.ts` |
| **Acesso ao banco** | Consultas Prisma. No módulo de recomendações ficam num **repositório** próprio; nos demais, dentro do service. | `modules/recomendacoes/*.repository.ts`, services |
| **Esquemas** | Entrada e saída validadas e documentadas (a mesma definição valida a requisição e gera o Swagger). | `modules/*/*.schemas.ts`, `docs/` |
| **Jobs** | Fila, Outbox, consumidores idempotentes, processamento de imagem. | `jobs/` |

### Como isso se compara à estrutura sugerida pela disciplina

A disciplina sugere `routes`, `controllers`, `services`, `repositories`, `middlewares`, `validators`, `config`, `cache`, `queues`, `jobs`, `integrations` e `utils`, e diz que a estrutura pode ser adaptada desde que a separação de responsabilidades seja clara. O que fizemos:

| Sugerido | No projeto | Observação |
|---|---|---|
| `routes/` + `controllers/` | `modules/*/*.routes.ts` | Rota e controlador juntos: o handler é fino (entrada validada, chamada ao service, envelope de resposta). A regra de negócio **não** está nas rotas. |
| `services/` | `modules/*/*.service.ts` | Igual ao sugerido. |
| `repositories/` | Só em `modules/recomendacoes/` | **Diferença declarada:** nos outros módulos o service chama o Prisma direto. Os fluxos mais críticos (checkout, pagamento, expiração) usam transações do Prisma que atravessam várias tabelas e travam linhas na ordem certa; separar isso em repositórios exigiria passar a transação por todas as camadas. Módulos novos seguem o padrão com repositório. |
| `middlewares/` | `shared/auth.ts`, `shared/validate.ts`, `shared/rate-limit.ts`, `shared/errors.ts` | Igual ao sugerido, em `shared/`. |
| `validators/` | `modules/*/*.schemas.ts` (Zod) | Os esquemas também alimentam o Swagger. |
| `config/` | `config/` (env validado, Prisma, Redis) | Igual. |
| `cache/` | `shared/cache.ts` | Uma função (`comCache`) e a invalidação por versão. |
| `queues/` e `jobs/` | `jobs/` | Fila, Outbox e consumidores no mesmo lugar. |
| `integrations/` | `modules/compras/` (gateway de pagamento simulado, padrão Strategy) | Pagamento e e-mail. |
| `database/prisma/` | `backend/prisma/` | Schema, migrations e seed. |

## Camadas do frontend

```text
src/app/          páginas e rotas (App Router): montam a tela
src/components/   componentes reutilizáveis (Navbar, CartDrawer, ProductCard, ProductManager, OrderManager...)
src/services/     cliente HTTP (http.ts) e um serviço por assunto, todos devolvendo ApiResult<T>
src/store/        estado global (carrinho, favoritos)
src/hooks/        useSession, useCarregar (loading, erro e recarga)
src/types/        tipos das entidades
src/data/         listas fixas e conteúdo institucional (os dados de peças e artesãos vêm da API)
```

Foi a estrutura da 1ª entrega (Fake API) que permitiu trocar os dados simulados pela API real sem refazer as telas: as páginas só falam com `services/`, e os `mocks/` deixaram de existir na versão final.

## Fluxos principais

- **Vitrine:** `GET /api/produtos` → cache no Redis (`X-Cache`) → PostgreSQL. Só aparecem peças ATIVAS de artesãos APROVADOS.
- **Recomendação ("Feitas para você"):** a home envia o histórico de peças vistas (guardado no navegador) e os favoritos para `GET /api/recomendacoes`. A API pontua o catálogo por similaridade (categoria 4, técnica 3, polo 2, mesmo artesão 1; vistas recentes e favoritas pesam mais) e responde com cache no Redis. Se a API não responder, a home usa o mesmo cálculo no navegador como reserva. Código: `backend/src/modules/recomendacoes/` e `src/services/recomendacaoService.ts`. **Não usa IA nem aprendizado de máquina.** O mockup em Python/BentoML de outra disciplina (`modulo-recomendacao-pronto/`) é um módulo separado e **não é chamado pela aplicação**.
- **Carrinho e pedido:** o carrinho de quem está logado fica no banco (`GET/PUT /api/carrinho`) e acompanha a conta entre aparelhos; visitantes usam o navegador. O checkout reserva o estoque de forma atômica, em transação ([ADR-002](adr/adr-002-centralizar-a-reserva-de-estoque-no-servidor-com-transacao-atomica.md) e [ADR-004](adr/adr-004-adotar-reserva-atomica-de-estoque-no-checkout-com-update-condicional-no-banco.md)) e cria um pedido por artesão.
- **Notificações:** o checkout grava o evento na Outbox **na mesma transação** do pedido. Um relay publica na fila; o consumidor idempotente grava a notificação que o artesão vê no sino.
- **Autenticação e perfis:** cadastro, login e sessão com JWT; o token é revogável na hora ([ADR-003](adr/adr-003-adotar-revogacao-imediata-de-acesso-com-jwt-e-tokenversion-conferido-a-cada-requisicao.md)); rotas e telas protegidas por perfil (comprador, artesão, administrador).

## Decisões e limites

| Decisão | Motivo | Limite |
|---|---|---|
| Sessão por JWT no cabeçalho, não por cookie | Funciona com site e API em domínios diferentes e sem estado no servidor (serverless não guarda memória) | O token fica no navegador; a revogação imediata cobre o logout e a suspensão de contas |
| Cache por versão do catálogo | Invalida tudo de uma vez sem varrer o Redis | Até 60 s de defasagem em dados que não passam pelas rotas que invalidam |
| Recomendação por similaridade | Explicável e sem dependência de treino | Não aprende; não usa o histórico de compras |
| Services acessam o Prisma direto (fora de recomendações) | Transações atravessam tabelas | Menos isolamento para testes unitários do que com repositórios; os testes são de integração, com banco real |
| Painel de monitoramento só na instância que responde | Função serverless não compartilha memória | Ver [relatório de SO](md/RELATORIO_SO_U2.md#6-painel-de-monitoramento) |

## Onde ver mais

[API](api.md) · [README](../README.md) · [Evidências da Avaliação 2](md/EVIDENCIAS_AVALIACAO_2.md) · [Deploy](md/DEPLOY_VERCEL.md) · [Declaração de uso de IA](uso-de-ia.md) · [Índice de todos os documentos](md/INDICE.md)
