# API · Origem: Ponto da Terra

Documentação da API REST do backend (Node.js 22, Express 5, TypeScript, Prisma, PostgreSQL, Redis). A **fonte da verdade é o Swagger**, gerado dos mesmos esquemas Zod que validam as requisições e conferido por um teste de contrato que compara as respostas reais com a documentação. Este arquivo resume as convenções, traz exemplos reais de requisição e resposta e lista todas as rotas.

| | |
|---|---|
| **Produção** | `https://ponto-da-terra-api.vercel.app/api` |
| **Local** | `http://localhost:3333/api` |
| **Swagger (testar as rotas)** | [ponto-da-terra-api.vercel.app/api/docs](https://ponto-da-terra-api.vercel.app/api/docs) |
| **OpenAPI (JSON)** | `GET /api/openapi.json` |
| **Tamanho** | 71 operações em 62 caminhos |
| **Mais detalhes** | [README do backend](md/README_BACKEND.md) · [arquitetura](arquitetura.md) · [evidências](md/EVIDENCIAS_AVALIACAO_2.md) |

## Convenções

**Resposta padrão (envelope).** Toda resposta tem o mesmo formato, de sucesso ou de erro:

```json
{ "success": true, "data": { }, "error": null, "meta": { "page": 1, "limit": 12, "totalItems": 40, "totalPages": 4 } }
```

`meta` só aparece em listas paginadas (`?page=1&limit=12`). Em erro: `success: false`, `data: null`, `error` com a mensagem e, quando há campos inválidos, `errors: [{ "campo", "mensagem" }]`.

**Autenticação.** `POST /api/auth/login` devolve um **JWT** (expira em 2 h). As rotas que exigem login recebem o cabeçalho `Authorization: Bearer <token>`. O token pode ser revogado na hora (`POST /api/auth/logout` incrementa o `tokenVersion` do usuário, e cada requisição confere a versão; decisão no [ADR-003](adr/adr-003-adotar-revogacao-imediata-de-acesso-com-jwt-e-tokenversion-conferido-a-cada-requisicao.md)).

**Perfis.** `CONSUMIDOR` (comprador), `ARTESAO` e `ADMIN`. Cada rota autenticada aceita só os perfis do seu papel. O login aceita o campo opcional `perfil` e recusa (403) se a conta for de outro tipo.

**Códigos de erro usados:** `400` dados inválidos · `401` sem login ou token inválido · `403` perfil sem acesso ou conta suspensa · `404` não encontrado · `409` conflito (por exemplo, e-mail já cadastrado) · `429` limite de tentativas de login.

**Cache.** A vitrine (`GET /api/produtos`), as categorias, as páginas de artesãos e as recomendações respondem do Redis quando possível. O cabeçalho **`X-Cache: HIT|MISS`** mostra de onde veio. O cache dura 60 s e é invalidado quando o catálogo muda ([ADR-001](adr/adr-001-adotar-cache-no-redis-com-fallback-para-o-postgresql-na-camada-de-servicos-da-vitrine.md)).

## Exemplos reais

Capturados em 02/12/2026 da API rodando localmente com os dados iniciais (seed). O token e as imagens foram abreviados.

### 1. Login (`POST /api/auth/login`)

Requisição:

```json
{ "email": "comprador@pontodaterra.com", "senha": "comprador123", "perfil": "CONSUMIDOR" }
```

Resposta `200`:

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5…",
    "usuario": {
      "id": "a07e54df-617c-4c19-8f4f-ee53e39581df",
      "nome": "Comprador Demonstração",
      "email": "comprador@pontodaterra.com",
      "tipo": "CONSUMIDOR",
      "status": "ATIVO",
      "consumidorId": "47762ce0-ea4e-461a-921a-93f7ad99e90f",
      "artesaoId": null
    }
  },
  "error": null
}
```

Se a conta for de outro tipo (por exemplo, o administrador escolhendo "Comprador"), a resposta é `403`:

```json
{ "success": false, "data": null, "error": "Esta conta não é de comprador. Escolha o perfil correto para entrar." }
```

### 2. Vitrine com filtro (`GET /api/produtos?limit=1&ordenacao=nome&tecnica=Renda%20Renascença`)

Pública. Cabeçalho da resposta: `X-Cache: MISS` (e `HIT` nas próximas, até o catálogo mudar). Resposta `200`:

```json
{
  "success": true,
  "data": [
    {
      "id": "3838ed12-4cf8-47f5-a08b-29254aa583be",
      "titulo": "Caminho de Mesa Renda Renascença",
      "descricao": "Faixa decorativa para mesas de jantar e aparadores. Padronagem clássica em pontos que atravessam gerações de artesãs.",
      "tecnica": "Renda Renascença",
      "poloOrigem": "Pesqueira",
      "preco": 190,
      "materiaisUtilizados": "Linha de puro algodão alvejado",
      "dimensoes": "120cm x 35cm",
      "prontaEntrega": true,
      "tempoProducaoDias": null,
      "imagensUrls": ["https://…"],
      "avaliacaoMedia": 0,
      "estoque": 5,
      "emEstoque": true,
      "categoria": { "id": "6efd8dc7-4e51-4b13-9f52-fcd59c0a2adb", "nome": "Renda & Têxtil" },
      "artesao": { "id": "20ec0891-3f00-4668-ab56-15073e13a2a1", "nome": "Dona Zilda", "cidade": "Pesqueira", "estado": "PE" },
      "criadoEm": "2026-12-02T17:08:15.221Z"
    }
  ],
  "error": null,
  "meta": { "page": 1, "limit": 1, "totalItems": 2, "totalPages": 2 }
}
```

Filtros disponíveis: `busca`, `categoria`, `tecnica`, `polo`, `artesaoId`, `precoMin`, `precoMax`, `ordenacao` (`recentes`, `preco-asc`, `preco-desc`, `nome`), `page` e `limit`.

### 3. Recomendação (`GET /api/recomendacoes`)

Pública. O frontend envia o que a pessoa viu e favoritou, e a API devolve as peças mais parecidas (categoria vale 4, técnica 3, polo de origem 2, mesmo artesão 1; as vistas mais recentes e as favoritas pesam mais). Requisição (os ids são de peças da vitrine):

```
GET /api/recomendacoes?vistas=3838ed12-4cf8-47f5-a08b-29254aa583be&excluir=16915bc5-ec46-4f04-90e0-07ac1906df56&limite=2
```

Cabeçalhos da resposta: `X-Cache: MISS` (depois `HIT`) e `X-Recomendacao-Criterio: afinidade` (ou `padrao`, quando não há afinidade e vale a ordem da vitrine). O corpo tem a mesma forma de peça da vitrine; a primeira das duas peças devolvidas foi a *Toalha de Mesa em Renda Renascença* (mesma técnica e mesmo polo da peça vista):

```json
{
  "success": true,
  "data": [
    {
      "id": "61aeb8bc-4698-4fda-b27f-7ba8ba883da8",
      "titulo": "Toalha de Mesa em Renda Renascença",
      "tecnica": "Renda Renascença",
      "poloOrigem": "Pesqueira",
      "preco": 280,
      "imagensUrls": ["…"]
    }
  ],
  "error": null
}
```

(O exemplo mostra só alguns campos da peça; a resposta traz todos, como no exemplo 2.) Parâmetros: `vistas` (até 20 ids, da mais recente para a mais antiga), `favoritas` (até 50), `excluir` (até 50) e `limite` (1 a 12, padrão 4). Ids inválidos são ignorados. Um `limite` fora do intervalo devolve `400`:

```json
{ "success": false, "data": null, "error": "Dados inválidos", "errors": [{ "campo": "limite", "mensagem": "Deve ser menor ou igual a 12" }] }
```

### 4. Carrinho salvo na conta (`PUT /api/carrinho`)

Exige login de comprador (`Authorization: Bearer <token>`). Substitui o carrinho; peças indisponíveis são descartadas e quantidades acima do estoque são limitadas. Requisição:

```json
{ "itens": [{ "produtoId": "3838ed12-4cf8-47f5-a08b-29254aa583be", "quantidade": 2 }] }
```

Resposta `200` (a peça vem com os mesmos campos da vitrine; abreviada aqui):

```json
{
  "success": true,
  "data": {
    "itens": [
      { "produto": { "id": "3838ed12-4cf8-47f5-a08b-29254aa583be", "titulo": "Caminho de Mesa Renda Renascença", "preco": 190, "estoque": 4 }, "quantidade": 2 }
    ]
  },
  "error": null
}
```

Sem token, qualquer rota autenticada responde `401`: `{ "success": false, "data": null, "error": "Autenticação necessária" }`. Com um perfil sem permissão (por exemplo, um comprador no painel do administrador), responde `403`: `{ "success": false, "data": null, "error": "Acesso negado" }`.

### 5. Checkout (`POST /api/checkout`)

Exige login de comprador. Preço e frete vêm do banco (o corpo não define valores). A reserva do estoque é **atômica**: com estoque insuficiente (inclusive sob concorrência), responde `400` "Item esgotado durante a finalização". Requisição:

```json
{
  "itens": [{ "produtoId": "3838ed12-4cf8-47f5-a08b-29254aa583be", "quantidade": 1 }],
  "endereco": { "cep": "01310-100", "rua": "Av. Paulista", "numero": "1000", "cidade": "São Paulo", "estado": "SP" }
}
```

Resposta `201` (a compra é dividida em um pedido por artesão):

```json
{
  "success": true,
  "data": {
    "codigo": "PT-MX6DW8C5-BFB4",
    "status": "AGUARDANDO_PAGAMENTO",
    "reservaExpiraEm": "2026-12-02T17:42:43.061Z",
    "valorProdutos": 190,
    "valorFrete": 24.9,
    "valorTotal": 214.9,
    "pedidos": [
      {
        "id": "418074d9-4778-4cdf-9300-1ecd13e77569",
        "status": "AGUARDANDO_PAGAMENTO",
        "artesao": { "id": "20ec0891-3f00-4668-ab56-15073e13a2a1", "nome": "Dona Zilda" },
        "valorTotal": 214.9,
        "itens": [{ "produtoId": "3838ed12-4cf8-47f5-a08b-29254aa583be", "titulo": "Caminho de Mesa Renda Renascença", "quantidade": 1, "precoUnitario": 190 }]
      }
    ]
  },
  "error": null
}
```

(Resposta resumida: ela também traz `endereco`, `pagamento` e os valores por pedido.) O pagamento vem depois, em `POST /api/compras/{codigo}/pagamento` (PIX, cartão ou boleto simulados).

## Todas as rotas

Tabela gerada em 02/12/2026 a partir do próprio Swagger (`GET /api/openapi.json`). "Entrada" lista os parâmetros de consulta e de caminho e indica quando há corpo JSON; os campos de cada corpo e as respostas completas estão no Swagger.

### Admin · Curadoria

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/admin/curadoria` | Fila de curadoria (padrão: peças PENDENTE, mais antigas primeiro) | sim | page, limit, status |
| `POST` | `/api/admin/produtos/{id}/aprovar` | Aprova uma peça PENDENTE → ATIVO (aparece na vitrine e o artesão é notificado) | sim | id (caminho) |
| `POST` | `/api/admin/produtos/{id}/reprovar` | Reprova uma peça PENDENTE → REJEITADO com justificativa obrigatória (TC04) | sim | id (caminho); corpo JSON |
| `GET` | `/api/admin/cadastros` | Fila de cadastros de artesãos (padrão: PENDENTE) — HU8 | sim | page, limit, status |
| `POST` | `/api/admin/artesaos/{id}/aprovar-cadastro` | Aprova o cadastro do artesão: o perfil e as peças aprovadas passam a aparecer na vitrine (HU8) | sim | id (caminho) |
| `POST` | `/api/admin/artesaos/{id}/reprovar-cadastro` | Reprova o cadastro do artesão com motivo; o artesão é notificado (HU8) | sim | id (caminho); corpo JSON |

### Admin · Dashboard

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/admin/dashboard/metricas` | Indicadores: receita, pedidos concluídos, novos artesãos, mais ativos, mais vendidas e mais buscadas (HU9) | sim | de, ate |

### Admin · Monitoramento

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/admin/monitoramento` | Métricas de rede e de execução da API (latência, vazão, jitter, perda, RTT do banco e do Redis) | sim | janela |

### Admin · Pedidos

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/admin/pedidos` | Todos os pedidos, com filtro (aguardando envio, atrasados, ...) — HU10 | sim | page, limit, filtro |
| `POST` | `/api/admin/pedidos/{id}/intervencoes` | Registra nota de intervenção interna no log do pedido (HU10) | sim | id (caminho); corpo JSON |

### Admin · Usuários

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/admin/usuarios` | Lista compradores, artesãos e admins com filtros (HU16) | sim | page, limit, tipo, status, busca |
| `POST` | `/api/admin/usuarios/{id}/suspender` | Suspende a conta com motivo formal: invalida as sessões e oculta as peças do artesão (HU16) | sim | id (caminho); corpo JSON |
| `POST` | `/api/admin/usuarios/{id}/reativar` | Reativa uma conta suspensa — o acesso é restabelecido imediatamente (HU16) | sim | id (caminho) |
| `POST` | `/api/admin/usuarios/{id}/inativar` | Inativa a conta (sem caráter punitivo): bloqueia o acesso e oculta as peças até ser reativada (HU16) | sim | id (caminho); corpo JSON |

### Artesão · Central de orientação

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/artesao/checklist` | Checklist de documentos para a Carteira do Artesão / MEI, com percentual de prontidão (HU15) | sim | — |
| `PUT` | `/api/artesao/checklist` | Salva o progresso do checklist no perfil (HU15) | sim | corpo JSON |

### Artesão · Indicadores

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/artesao/indicadores` | Faturamento mensal, peças mais vendidas, taxa de conclusão e pedidos por polo (HU18). Padrão: últimos 6 meses | sim | de, ate |

### Artesãos

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/artesaos` | Lista artesãos (substitui fakeApi.getArtesaos) | não | page, limit, polo |
| `GET` | `/api/artesaos/{id}` | Perfil público do artesão com as peças ativas (HU3 / TC11) | não | id (caminho) |
| `GET` | `/api/artesao/perfil` | Perfil do ateliê do artesão logado | sim | — |
| `PUT` | `/api/artesao/perfil` | Atualiza biografia, técnicas, polo e dados do ateliê (HU7 / TC10) | sim | corpo JSON |
| `POST` | `/api/artesao/perfil/fotos` | Envia a foto de perfil ou da oficina (multipart, campo `foto`, JPG/PNG até 5 MB) | sim | tipo; corpo JSON |

### Autenticação

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `POST` | `/api/auth/cadastro` | Cadastra um comprador ou artesão | não | corpo JSON |
| `POST` | `/api/auth/login` | Autentica e retorna um JWT | não | corpo JSON |
| `POST` | `/api/auth/logout` | Encerra a sessão (invalida todos os tokens emitidos para o usuário) | sim | — |
| `GET` | `/api/me` | Perfil do usuário autenticado | sim | — |
| `PUT` | `/api/me` | Atualiza nome e telefone | sim | corpo JSON |
| `DELETE` | `/api/me` | Exclui a própria conta (bloqueado se houver pedidos vinculados) | sim | — |
| `PUT` | `/api/me/senha` | Troca a senha (exige a senha atual) | sim | corpo JSON |
| `POST` | `/api/auth/esqueci-senha` | Envia por e-mail um link para criar uma nova senha | não | corpo JSON |
| `POST` | `/api/auth/redefinir-senha` | Cria a nova senha com o link recebido por e-mail | não | corpo JSON |

### Avaliações

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `POST` | `/api/avaliacoes` | Avalia uma peça recebida (nota 1–5). Só para quem tem pedido ENTREGUE dessa peça (HU17) | sim | corpo JSON |
| `GET` | `/api/produtos/{id}/avaliacoes` | Avaliações públicas de uma peça | não | id (caminho), page, limit |

### Carrinho e Frete

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/carrinho` | Carrinho salvo do comprador (acompanha a conta entre aparelhos) | sim | — |
| `PUT` | `/api/carrinho` | Substitui o carrinho salvo. Peças indisponíveis são descartadas e quantidades acima do estoque são limitadas | sim | corpo JSON |
| `POST` | `/api/carrinho/calcular` | Calcula subtotal, frete e total com preços do banco (ignora valores enviados pelo frontend) | não | corpo JSON |
| `GET` | `/api/frete` | Cota o frete (simulado) por CEP de destino | não | cep, quantidade |

### Checkout e Pagamentos

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `POST` | `/api/checkout` | Finaliza a compra com reserva ATÔMICA do estoque (HU11 / TC02) | sim | corpo JSON |
| `GET` | `/api/compras/{codigo}` | Detalhe da compra (pagamento e pedidos) — somente o próprio comprador | sim | codigo (caminho) |
| `POST` | `/api/compras/{codigo}/pagamento` | Paga a compra: PIX (QR + copia e cola, 30 min), cartão (1x a 6x, síncrono) ou boleto (3 dias úteis) — HU5 | sim | codigo (caminho); corpo JSON |
| `POST` | `/api/compras/{codigo}/simular-pagamento` | Simula o pagamento do PIX/boleto (gateway simulado — ambiente de demonstração) | sim | codigo (caminho) |
| `POST` | `/api/pagamentos/webhook` | Callback do gateway (simulado) confirmando o pagamento — idempotente (TC16) | não | corpo JSON |
| `GET` | `/api/pagamentos/{codigoTransacao}/boleto.pdf` | PDF do boleto simulado (link enviado ao comprador) | não | codigoTransacao (caminho) |

### Contato com o produtor

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `POST` | `/api/produtos/{id}/mensagens` | Envia uma dúvida ao artesão sobre a peça; gera notificação no painel dele (HU14) | sim | id (caminho); corpo JSON |
| `GET` | `/api/artesao/mensagens` | Dúvidas recebidas pelo artesão (HU14) | sim | page, limit |

### Favoritos

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/comprador/favoritos` | Peças favoritas do comprador (somente as que continuam na vitrine) | sim | — |
| `POST` | `/api/favoritos/{produtoId}` | Adiciona a peça aos favoritos (idempotente) | sim | produtoId (caminho) |
| `DELETE` | `/api/favoritos/{produtoId}` | Remove a peça dos favoritos (idempotente) | sim | produtoId (caminho) |

### Infra

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/health` | Health check (API, banco e Redis) | não | — |

### Interno · Filas

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `POST` | `/api/jobs/evento` | Processa um evento da fila (chamado pelo QStash) — notificação + e-mail simulado | não | — |
| `POST` | `/api/jobs/expirar-reservas` | Cancela compras com reserva vencida e devolve o estoque (QStash agendado / Vercel Cron) | não | — |
| `POST` | `/api/jobs/outbox-relay` | Publica eventos pendentes da outbox (rede de segurança via Vercel Cron) | não | — |

### Notificações

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/notificacoes` | Notificações do usuário logado (mais recentes primeiro) | sim | page, limit, naoLidas |
| `POST` | `/api/notificacoes/marcar-todas-lidas` | Marca todas as notificações do usuário como lidas | sim | — |
| `PATCH` | `/api/notificacoes/{id}/lida` | Marca uma notificação como lida | sim | id (caminho) |

### Pedidos

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/comprador/pedidos` | Meus pedidos (somente os do comprador logado — TC13) | sim | page, limit |
| `GET` | `/api/pedidos/{id}` | Detalhe do pedido com linha do tempo e rastreio (HU6 / TC12). Pedido de outra pessoa → 404 (TC13) | sim | id (caminho) |
| `POST` | `/api/pedidos/{id}/confirmar-recebimento` | Comprador confirma o recebimento (DESPACHADO → ENTREGUE) | sim | id (caminho) |
| `GET` | `/api/artesao/pedidos` | Pedidos recebidos pelo artesão (HU13) | sim | page, limit, status |
| `PATCH` | `/api/artesao/pedidos/{id}/status` | Atualiza o status de envio. DESPACHADO ("Postado") exige código de rastreio (HU13) | sim | id (caminho); corpo JSON |

### Produtos

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/produtos` | Vitrine pública (somente peças aprovadas), paginada e com filtros | não | page, limit, busca, categoria, tecnica, polo, artesaoId, precoMin, precoMax, ordenacao |
| `POST` | `/api/produtos` | Cadastra uma peça (entra como PENDENTE para curadoria) | sim | corpo JSON |
| `GET` | `/api/produtos/{id}` | Detalhe público de uma peça aprovada | não | id (caminho) |
| `PUT` | `/api/produtos/{id}` | Edita uma peça própria (volta para PENDENTE) | sim | id (caminho); corpo JSON |
| `DELETE` | `/api/produtos/{id}` | Remove uma peça (dono ou admin). Peças com pedidos não podem ser removidas. | sim | id (caminho) |
| `GET` | `/api/categorias` | Lista as categorias de produtos | não | — |
| `GET` | `/api/artesao/produtos` | Peças do artesão logado (todos os status de curadoria) | sim | page, limit, status |
| `GET` | `/api/artesao/produtos/{id}` | Detalhe de gestão de uma peça (dono ou admin), incluindo status e justificativa da curadoria | sim | id (caminho) |
| `PATCH` | `/api/produtos/{id}/estoque` | Define a quantidade em estoque de uma peça própria | sim | id (caminho); corpo JSON |
| `POST` | `/api/produtos/{id}/imagens` | Envia uma foto da peça (multipart, campo `imagem`, JPG/PNG até 5 MB) | sim | id (caminho), substituir; corpo JSON |

### Recomendações

| Método | Caminho | O que faz | Exige login | Entrada |
|---|---|---|---|---|
| `GET` | `/api/recomendacoes` | Peças recomendadas por similaridade com o que a pessoa viu e favoritou | não | vistas, favoritas, excluir, limite |

