# Evidências da Avaliação 2

Este documento reúne as evidências pedidas nos "Entregáveis da Avaliação 2" e diz onde está cada um dos itens da lista. A evidência de **recomendação** foi atualizada em **02/12/2026** (o cálculo passou do navegador para a API). As demais evidências abaixo foram coletadas em **22/11/2026**, em ambiente local (Windows 11, PostgreSQL 16 e Redis 7 em Docker, API, worker de filas e site rodando), com o código da branch `integracao-backend` já com a `juliana-backend` incorporada.

## Situação de cada entregável

| Entregável | Onde está | Situação |
|---|---|---|
| Repositório GitHub final | [github.com/comparoto/Ponto-da-Terra](https://github.com/comparoto/Ponto-da-Terra), branch `integracao-backend` ([README](../../README.md)) | Frontend, backend e instruções de execução. Está na `main`, e as mudanças entram por pull request com o CI verde |
| Deploy final | [Site](https://ponto-da-terra-eight.vercel.app) · [API](https://ponto-da-terra-api.vercel.app/api/health) ([DEPLOY_VERCEL.md](DEPLOY_VERCEL.md)) | Publicado a cada merge na `main` pelo pipeline de CD (GitHub Actions), com testes de fumaça. Última conferência em produção: 01/12/2026 (API com banco e Redis ok, painel negando acesso sem token, site respondendo) |
| Vídeo ou screencast | Link do README (1ª entrega) | **Pendente:** é preciso gravar um novo, com o *Network* do navegador aberto |
| Documentação da API | [Swagger](https://ponto-da-terra-api.vercel.app/api/docs) · [docs/md/README_BACKEND.md](README_BACKEND.md) | 71 operações em 62 caminhos, com teste de contrato que compara as respostas com a documentação. Convenções, exemplos reais e todas as rotas em [docs/api.md](../api.md) |
| README atualizado | [README.md](../../README.md) | Arquitetura, execução, tecnologias e deploy |
| `.env.example` | [.env.example](../../.env.example) e [backend/.env.example](../../backend/.env.example) | Só valores de exemplo; tokens e chaves ficam vazios |
| Evidência de banco de dados | [Seção 1](#1-evidência-de-banco-de-dados) | Abaixo |
| Evidência de recomendação | [Seção 2](#2-evidência-de-recomendação) | Abaixo |
| Evidência de assíncrono | [Seção 3](#3-evidência-de-assíncrono) | Abaixo |
| Evidência de cache | [Seção 4](#4-evidência-de-cache) | Abaixo |

Também vale mostrar no screencast as quatro evidências abaixo funcionando, com o *Network* aberto.

---

## 1. Evidência de banco de dados

**Banco:** PostgreSQL 16, acessado pelo Prisma 7. Em produção é o Neon. O modelo tem 24 tabelas, descritas em [DIAGRAMA_DE_CLASSES.md](DIAGRAMA_DE_CLASSES.md), com 7 migrations versionadas em `backend/prisma/migrations`.

**Persistência real.** Foi feita uma compra pela API (checkout e pagamento por PIX), os dados foram consultados no banco, o **contêiner do PostgreSQL foi reiniciado** e a mesma consulta foi repetida.

Contagem de linhas antes do reinício (consulta direta no banco):

| Tabela | Linhas |
|---|---|
| Usuario | 8 |
| Artesao | 6 |
| Produto | 15 |
| Compra | 2 |
| Pedido | 2 |
| Pagamento | 2 |
| NotificacaoLog | 20 |
| EventoOutbox | 33 |

A compra `PT-MWSG3BTO-9020`, antes e depois do reinício do banco:

```
$ docker exec ponto-da-terra-postgres psql -U pdt -d pontodaterra -c "SELECT c.codigo, c.status, pg.metodo, pg.status, p.status, p."valorTotal" FROM "Compra" c JOIN "Pagamento" pg ON ... JOIN "Pedido" p ON ... WHERE c.codigo='PT-MWSG3BTO-9020';"

ANTES    codigo: PT-MWSG3BTO-9020 | compra: AGUARDANDO_PAGAMENTO | metodo: PIX | pagamento: PENDENTE | pedido: AGUARDANDO_PAGAMENTO | valorTotal: 107.90
         (contêiner reiniciado em 2026-11-22T23:06:02Z)
DEPOIS   codigo: PT-MWSG3BTO-9020 | compra: AGUARDANDO_PAGAMENTO | metodo: PIX | pagamento: PENDENTE | pedido: AGUARDANDO_PAGAMENTO | valorTotal: 107.90
```

Os dados continuam depois do reinício, porque estão gravados no volume do PostgreSQL e não na memória da API. Em produção, a persistência vem do Neon.

**Como repetir:** `cd backend && npm run db:up && npm run db:migrate && npm run db:seed`, depois `npm run db:studio` para ver as tabelas.

---

## 2. Evidência de recomendação

**O que é.** A seção **"Feitas para você"** da página inicial sugere peças a partir do que o comprador **visualizou** e **favoritou**. Desde 02/12/2026 o cálculo é feito **pela API**: `GET /api/recomendacoes` (rota, service, repositório e regras em [`backend/src/modules/recomendacoes/`](../../backend/src/modules/recomendacoes)), consumida por [`src/services/recomendacaoService.ts`](../../src/services/recomendacaoService.ts) e usada em [`src/app/home/page.tsx`](../../src/app/home/page.tsx). Antes, o mesmo cálculo era feito no navegador.

**Como funciona:**
- Cada peça aberta no detalhe (modal) entra no histórico de visualização, guardado no `localStorage` do navegador (até 20 peças). É esse histórico, mais os favoritos e os destaques já exibidos, que a home envia à API.
- A API pontua cada peça candidata do catálogo visível: **categoria** vale 4, **técnica** 3, **polo de origem** 2 e **mesmo artesão** 1. As vistas mais recentes pesam mais que as antigas, e os favoritos pesam 1,5.
- Peças já vistas, favoritas, excluídas (os destaques) ou fora da vitrine não são sugeridas. As melhores (4 na home) são devolvidas, com o cabeçalho `X-Recomendacao-Criterio` (`afinidade` ou `padrao`).
- Sem nenhuma afinidade, a resposta é o catálogo restante na ordem da vitrine.
- **Cache:** a resposta usa o mesmo cache do catálogo (Redis, `X-Cache: HIT|MISS`), com a versão do catálogo na chave, então muda quando o catálogo muda.
- **Reserva:** se a API de recomendações não responder, a home usa o mesmo cálculo no navegador, para a seção não sumir.

**Limites, para falar com clareza:** é uma recomendação por regras de similaridade, **não usa IA nem aprendizado de máquina**, e não olha o histórico de compras. O mockup em Python/BentoML feito em outra disciplina (`modulo-recomendacao-pronto/`) **não é chamado pela aplicação**; a integração dele exigiria hospedá-lo como um serviço à parte.

**Evidência de 02/12/2026 (ambiente local: API, Redis e site rodando, com os dados iniciais):**
1. A home carregou e a seção "Feitas para você" apareceu, com a chamada `GET /api/recomendacoes` respondendo `200` (primeira resposta: `X-Cache: MISS`, `X-Recomendacao-Criterio: padrao`, porque ainda não havia histórico).
2. O comprador abriu o detalhe de uma peça, e ao voltar à home o pedido à API passou a levar `vistas=<id da peça>`.
3. Com a rota `/api/recomendacoes` bloqueada no navegador, a seção continuou na tela (reserva local).
4. Exemplo de requisição e resposta real, com a peça *Caminho de Mesa Renda Renascença* como vista: `GET /api/recomendacoes?vistas=3838ed12-4cf8-47f5-a08b-29254aa583be&excluir=16915bc5-ec46-4f04-90e0-07ac1906df56&limite=2` devolveu `X-Recomendacao-Criterio: afinidade`, com a *Toalha de Mesa em Renda Renascença* (mesma técnica e mesmo polo) em primeiro lugar. O exemplo completo está em [docs/api.md](../api.md#3-recomendação-get-apirecomendacoes).
5. **Testes automatizados** ([`backend/tests/recomendacoes.test.ts`](../../backend/tests/recomendacoes.test.ts), 11 testes): pesos da pontuação, peças vistas e favoritas nunca sugeridas, peso maior para a vista mais recente, ordem do catálogo sem afinidade, ids inválidos ignorados, limite de 1 a 12, `MISS` depois `HIT` e `MISS` de novo quando o catálogo muda, e formato de cada peça igual ao documentado no Swagger.

**Como repetir:** `cd backend && npx jest tests/recomendacoes` (testes) e, para ver na tela, subir API e site (`npm run dev` em `backend/` e na raiz) e abrir a home com a aba *Network* aberta. As capturas de tela abaixo são de 22/11/2026, de quando o cálculo ainda era no navegador; o resultado visível é o mesmo:

   ![Peça aberta no detalhe](../evidencias/recomendacao-2-peca-visualizada.png)

   ![Seção Feitas para você](../evidencias/recomendacao-3-depois.png)

---

## 3. Evidência de assíncrono

**O que é.** Quando um comprador faz um pedido, o aviso ao artesão **não é gerado dentro da requisição**: ele passa por uma fila e é processado por um processo separado, o worker.

**Fluxo ([docs/md/README_BACKEND.md](README_BACKEND.md)):**
1. O checkout grava a compra, os pedidos e um registro em `EventoOutbox` **na mesma transação do banco** (padrão Transactional Outbox). Se a transação falhar, não sobra evento solto.
2. Um *relay* publica os eventos pendentes na fila (BullMQ com Redis localmente; QStash na Vercel).
3. O **worker** consome o evento e grava a notificação em `NotificacaoLog`. O consumo é **idempotente**: o `eventoId` é único, então um evento repetido não gera notificação duplicada.
4. O artesão vê a notificação na tela, com o contador no sino.

Também passam pela fila a expiração de PIX e boleto vencidos (devolvendo o estoque) e o processamento de imagens enviadas.

**Evidência.** O comprador de demonstração comprou 1× *Moringa de Barro Polida* (PIX). A API respondeu ao checkout sem esperar o worker. Segundos depois:

Log do worker:
```
[worker] 1 evento(s) publicados na fila
[worker] NOVO_PEDIDO processado (evento e2866abf-2a0f-4df0-a6be-4239670e097e)
```

Banco, ligando o evento à notificação (consulta pelo código da compra `PT-MWSG3BTO-9020`):
```
eventoId                             | tipoEvento  | enviadoComSucesso | tipo (outbox) | publicado
e2866abf-2a0f-4df0-a6be-4239670e097e | NOVO_PEDIDO | t                 | NOVO_PEDIDO   | t
```

A conta do artesão (Mestre Severino Ramos) passou de 19 para 20 notificações, e a nova aparece no topo, com o contador de não lidas no sino:

![Notificação do artesão](../evidencias/assincrono-notificacao-do-artesao.png)

**Como repetir:** subir API e worker (`npm run dev` e `npm run dev:worker`, em `backend/`) e rodar `node evidencias-avaliacao-2.cjs` em `e2e/`. Sem o worker, a API funciona, mas os avisos não são gerados (veja o README do backend).

---

## 4. Evidência de cache

**Onde foi aplicado.** No **catálogo da vitrine** (`GET /api/produtos`, em [`produtos.service.ts`](../../backend/src/modules/produtos/produtos.service.ts)), nas **categorias**, nas **páginas de artesãos** (lista e perfil público, em `artesaos.routes.ts`) e nas **recomendações** (`GET /api/recomendacoes`, em [`recomendacoes.service.ts`](../../backend/src/modules/recomendacoes/recomendacoes.service.ts), desde 02/12/2026). Cache no **Redis** (Upstash em produção).

**Por que.** A vitrine é a página mais acessada e a consulta é cara: junta peças, artesões, categorias e estoque, com filtros e paginação. O catálogo muda pouco em relação à frequência de leitura, então vale guardar a resposta.

**Como funciona ([`shared/cache.ts`](../../backend/src/shared/cache.ts)):**
- A chave depende da consulta feita (filtros, página, ordenação).
- O tempo de vida é de **60 segundos** (`CACHE_TTL_SECONDS`).
- **Invalidação por versão:** qualquer mudança que afete a vitrine (aprovação ou reprovação na curadoria, edição de peça, mudança de estoque por compra ou por devolução, alterações de conta de artesão) aumenta o número da versão no Redis. As chaves antigas deixam de ser lidas e expiram sozinhas.
- Se o Redis falhar, a API responde direto do banco, sem cache.
- A resposta traz o cabeçalho **`X-Cache: HIT`** (veio do cache) ou **`MISS`** (veio do banco). Primeiras requisições nesta coleta: `MISS`, depois `HIT`.

**Medição.** 50 usuários simultâneos por 15 s em cada cenário, com o script [`vitrine-cache.mjs`](../../backend/tests/carga/vitrine-cache.mjs):

| Cenário | Requisições | Por segundo | Mediana | p95 | Erros |
|---|---|---|---|---|---|
| **Com cache** (mesma consulta, `HIT`) | 2.176 | 145 | 301 ms | 394 ms | 0 |
| **Sem cache** (consulta diferente a cada vez, `MISS`) | 400 | 27 | 2.019 ms | 2.250 ms | 0 |

Com cache, a API atendeu **cerca de 5 vezes mais requisições por segundo** e com **mediana cerca de 7 vezes menor**. Das 2.176 respostas do cenário com cache, 2.126 foram `HIT` e 50 foram `MISS` (as primeiras, antes de o cache ser preenchido).

**Limites desta medição, para falar com clareza:**
- Foi feita numa máquina de desenvolvimento, com outras aplicações abertas e o banco em Docker. Vale como **comparação entre os dois cenários**, não como capacidade de produção.
- Os valores absolutos ficaram abaixo dos medidos em 11/11/2026 e registrados no [RELATORIO_TESTES.md](RELATORIO_TESTES.md) (naquela data, com cache: 282 req/s e mediana de 158 ms; sem cache: 152 req/s e mediana de 298 ms). Não investiguei a causa da diferença. A comparação (o cache é bem mais rápido) se mantém nas duas medições.
- A versão do mesmo teste em **k6 via Docker**, rodada hoje nesta máquina, **reprovou nos limites** em duas execuções (tempos altos e algumas falhas com 50 usuários simultâneos; na 1ª, as falhas foram erros 500 por tempo esgotado de transação no banco). Uma medição direta com Node, no mesmo momento, não teve nenhum erro. O k6 em Docker no Windows pode estar limitado por essa máquina. Não repeti em outra.

**Como repetir:** com a API rodando, `cd backend && node tests/carga/vitrine-cache.mjs`. Versão em k6: `npm run test:carga:vitrine`.
