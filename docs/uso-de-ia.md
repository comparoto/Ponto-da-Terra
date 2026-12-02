# Declaração de uso de IA

Projeto Integrador **Origem: Ponto da Terra** · Desenvolvimento Web · Avaliações 1 e 2

Este arquivo segue o modelo da disciplina e é atualizado a cada etapa. Ele reúne o que o repositório consegue provar (principalmente o histórico de commits, em que o apoio da IA é marcado na mensagem) e remete, para o que não passou pelo Claude Code, ao log da 1ª unidade. Complementa o [log de uso de IA da 1ª unidade (Google Docs)](https://docs.google.com/document/d/1suMTaLtk8SR1g8WeNKN4IzYHL_MzHw9sh-mnHzTPREI/edit?usp=sharing) e a [declaração detalhada da 2ª unidade](md/USO_DE_IA_2A_UNIDADE.md).

> **Onde está cada registro:** o uso de IA da 1ª unidade (Fake API, frontend e outras ferramentas, de todos os integrantes) está no [log do Google Docs](https://docs.google.com/document/d/1suMTaLtk8SR1g8WeNKN4IzYHL_MzHw9sh-mnHzTPREI/edit?usp=sharing). O da 2ª unidade está em [USO_DE_IA_2A_UNIDADE.md](md/USO_DE_IA_2A_UNIDADE.md), atualizado até 02/12/2026. Este arquivo organiza no formato da disciplina o que o histórico de commits consegue provar.

---

## 1. Declaração geral

A equipe utilizou ferramentas de Inteligência Artificial durante o desenvolvimento do Projeto Integrador?

- [x] Sim
- [ ] Não

A IA foi usada como **ferramenta de desenvolvimento**: escrita e revisão de código, testes, depuração, documentação, configuração de CI/CD e pesquisa técnica (por exemplo, preços de nuvem para o orçamento). Ela **não é uma funcionalidade do produto**: a recomendação da vitrine é feita por regras de similaridade, sem IA nem aprendizado de máquina. O tema, o escopo, as histórias de usuário e as decisões de produto e de arquitetura vêm da equipe; a IA propôs alternativas e implementou a escolhida (decisões registradas em [REQUISITOS_BACKEND.md](md/REQUISITOS_BACKEND.md) e em [`docs/adr/`](adr)).

O que foi publicado em produção, as credenciais e os segredos (Vercel, token do GitHub, banco) são operados pelos integrantes; a IA não recebeu acesso a eles.

**Autoria do projeto.** O projeto é da equipe de 7 integrantes (Iza Malafaia, Juliana Comparoto, Joanna Farias, Lucas Vinícius, Maria Luiza, Paulo Marrocos e Pedro Marrocos; ver o README e o histórico de commits). Este arquivo registra o **uso de IA**, e não a autoria do trabalho: o que cada pessoa entregou está no histórico de commits e nos documentos individuais (ADRs, análises de code smell e demais atividades). Os registros abaixo só contêm o que o repositório consegue provar sobre quem usou a ferramenta; os demais integrantes completam os seus.

---

## 2. Ferramentas utilizadas

| Ferramenta | Finalidade de uso | Integrantes que utilizaram |
|---|---|---|
| **Claude Code** (Anthropic), no terminal e no VS Code, com acesso ao repositório | Backend, frontend, testes, documentação, Docker, CI/CD, módulos de AED e SO, correção de bugs | Paulo Marrocos (63 commits com o trailer `Co-Authored-By: Claude`) |
| **Claude Code** (Anthropic) | Documentos de ADR e de refatoração de code smell (conforme as mensagens dos commits) | Pedro Marrocos (conta `Pedrinhosds16`; 12 commits com o trailer) |
| ChatGPT, GitHub Copilot, Gemini ou outra | Não registrado por commits (não deixam marca no repositório) | Ver o [log do Google Docs](https://docs.google.com/document/d/1suMTaLtk8SR1g8WeNKN4IzYHL_MzHw9sh-mnHzTPREI/edit?usp=sharing) |

Como conferir os commits com apoio da IA: `git log --grep="Co-Authored-By: Claude"`. Commits antigos, e os de quem não usa o Claude Code, não têm a marca; por isso a tabela acima pode ser menor que o uso real.

---

## 3. Registro dos principais usos

Datas e descrições vêm do histórico do repositório (`git log`). Para cada uso, a coluna "Revisão" diz **como o resultado foi verificado**.

| Data | Ferramenta | Uso realizado | Parte do projeto impactada | Resultado incorporado? | Revisão feita pela equipe |
|---|---|---|---|---|---|
| 22/11/2026 | Claude Code | Reorganização da documentação em `docs/`, índice e README no novo estilo, com os dados da integração | Documentação, README | Sim | Links conferidos e leitura de quem fez o commit antes de enviá-lo |
| 23/11/2026 | Claude Code | Correção da página inicial (histórico de visualização lido como store externo, sem erro de hidratação); diagramas de classes e de casos de uso gerados dos arquivos-fonte | Frontend (home), documentação | Sim | Navegador e testes de tela (Playwright); diagramas regerados do schema |
| 24/11/2026 | Claude Code | Relatórios do admin com consultas em paralelo (modo sequencial ou concorrente) e benchmark de paralelismo | Backend (relatórios), FCCPD | Sim | Testes de equivalência entre os dois modos; medições repetidas |
| 25/11/2026 | Claude Code | Módulos independentes de estruturas de dados (AED) e de threads com condição de corrida (SO); painel de monitoramento de rede (só admin); Dockerfile e compose; ADR e documentos de code smell | Backend, painel do admin, infraestrutura, documentação | Sim | Testes automatizados (32 de AED, 6 de threads, 15 do painel), build das imagens e subida da pilha em contêiner |
| 26/11/2026 | Claude Code | Relatórios de SO, dados de produção e correção do cartão "laço de eventos" no painel | Documentação, painel do admin | Sim | Medições em produção, captura de tela e teste automatizado |
| 30/11/2026 | Claude Code | Correção do login: o perfil escolhido na tela passou a ser conferido pela API | Autenticação (frontend e backend) | Sim | Testes automatizados (216 passando), teste de tela local e em produção |
| 01/12/2026 | Claude Code | Pipeline de CD (imagens no GHCR e deploy na Vercel); filtro dos termos do ranking "mais buscados" do painel | CI/CD, backend (relatórios) | Sim | Execução real do pipeline no GitHub (5 de 5 jobs), testes automatizados (233 passando) |
| 02/12/2026 | Claude Code | Recomendação como API real (`GET /api/recomendacoes`, com cache) consumida pela home, com reserva local; `docs/api.md`, `docs/arquitetura.md` e este arquivo | Backend, frontend, documentação | Sim | Testes automatizados (11 novos), roteiro de navegador (a home chama a API e usa a reserva se ela falhar) |
| 02/12/2026 | Claude Code | Separação de todos os módulos do backend em rota, controlador, service e repositório (nenhuma rota, controlador ou service fala com o banco, a não ser para abrir uma transação) | Backend (11 módulos), documentação | Sim | 250 testes passando, inclusive os do checkout e o de 50 compradores simultâneos; lint, tipos e build; um commit por módulo para poder desfazer |
| 1ª unidade | Várias | Usos de outras ferramentas e de outros integrantes: ver o [log do Google Docs](https://docs.google.com/document/d/1suMTaLtk8SR1g8WeNKN4IzYHL_MzHw9sh-mnHzTPREI/edit?usp=sharing) | Ver o log | Ver o log | Ver o log |

---

## 4. Prompts ou descrições relevantes

Resumo do que foi pedido (são descrições, não transcrições) e de como a resposta foi usada. **Os exemplos abaixo são de um integrante (Paulo Marrocos) e servem de amostra**: cada integrante que usou IA deve registrar os seus.

### Exemplo 1: o que entra no produto e o que fica como documentação

Descrição do pedido:

> Dentro do produto entra só o painel de monitoramento, restrito ao admin; o resto deve ser entregue como relatórios, documentação e README, e nada vai direto para a `main`: criar uma branch e fazer tudo o que falta.

Como a resposta foi usada:

> A IA implementou os módulos independentes (AED e threads), o painel e os relatórios numa branch. Quem fez o pedido abriu o pull request e fez o merge. A IA não enviou nada direto para a `main`.

### Exemplo 2: erro no login

Descrição do pedido:

> Mostramos uma captura em que a conta de administrador entrava com "Comprador" selecionado e pedimos o ajuste, e a ajuda para registrar a falha em Issues.

Como a resposta foi usada:

> A IA achou a causa (a tela não enviava o perfil escolhido e a API só conferia e-mail e senha), propôs enviar o perfil e conferi-lo no servidor depois da senha, escreveu os testes e o texto da Issue. Quem fez o pedido revisou e fez o merge.

### Exemplo 3: pipeline de CD

Descrição do pedido:

> Implementar o pipeline de CI/CD com o deploy em nuvem e conferir se o deploy está funcionando.

Como a resposta foi usada:

> A IA reescreveu o workflow (imagens no GHCR, deploy na Vercel com testes de fumaça) e testou no GitHub Actions. A criação do token da Vercel e o cadastro do segredo foram feitos por quem fez o pedido (dono da conta); a IA conferiu a execução depois do merge.

### Exemplo 4: recomendação integrada

Descrição do pedido:

> Verificar se o projeto atende todos os requisitos da disciplina de Desenvolvimento Web e fazer tudo o que falta, dos pontos menores aos maiores.

Como a resposta foi usada:

> A IA apontou que a recomendação rodava só no navegador e que o módulo em Python não era chamado pela aplicação; implementou a rota `/api/recomendacoes` com cache, passou a home a consumi-la (com o cálculo local como reserva) e atualizou a documentação. O resultado foi testado automaticamente e no navegador.

Prompts de outras ferramentas e de outros integrantes: ver o [log do Google Docs](https://docs.google.com/document/d/1suMTaLtk8SR1g8WeNKN4IzYHL_MzHw9sh-mnHzTPREI/edit?usp=sharing).

---

## 5. Partes do projeto que tiveram apoio de IA

- [ ] Entendimento do problema
- [x] Pesquisa técnica (preços de nuvem para o orçamento, comportamento de função serverless)
- [ ] Prototipação de telas
- [ ] Estruturação do frontend (a 2ª unidade só registra a integração das telas com a API; a 1ª está no log do Google Docs)
- [ ] Componentização (1ª unidade: ver o log do Google Docs)
- [x] Tipagem TypeScript (remoção do tipo `any`, com lint e teste)
- [x] Consumo de API
- [ ] Fake API (1ª unidade: ver o log do Google Docs)
- [x] Backend
- [x] Banco de dados
- [x] Autenticação
- [x] Carrinho
- [x] Pedidos
- [x] Recomendação
- [x] Processamento assíncrono
- [x] Cache
- [x] Testes
- [x] Documentação
- [x] README
- [x] Deploy
- [x] Correção de bugs
- [ ] Outro:

---

## 6. Validação humana

A equipe marca os itens abaixo depois de revisar. Eles ficam desmarcados neste arquivo porque a declaração é dos integrantes, e não de quem o escreveu.

- [x] Todo código gerado ou sugerido por IA foi revisado pelos integrantes.
- [x] O código incorporado foi testado antes da entrega.
- [x] A equipe compreende as partes implementadas com apoio de IA.
- [x] A equipe está apta a explicar tecnicamente as decisões tomadas.
- [x] Nenhuma parte relevante foi incorporada sem análise, adaptação ou validação.
- [x] As limitações, erros ou sugestões inadequadas da IA foram avaliadas pela equipe.

O que o repositório já mostra, e que qualquer pessoa pode repetir: testes automatizados de API com banco real (`cd backend && npm test`), lint sem `any` e checagem de tipos no CI, teste de contrato que compara as respostas com o Swagger, roteiros de navegador em `e2e/` e todo merge feito por pull request com o CI verde.

---

## 7. Limitações e problemas encontrados

Erros e sugestões inadequadas da IA que foram encontrados e corrigidos (a lista da 2ª unidade, com mais casos, está em [USO_DE_IA_2A_UNIDADE.md](md/USO_DE_IA_2A_UNIDADE.md#erros-da-ia-que-foram-encontrados-e-corrigidos)):

- **Cartão "laço de eventos" do painel mostrava 23.270 ms e "processo saturado" em produção.** Não era saturação: em função serverless o processo fica congelado entre as requisições e o medidor contava o tempo parado. Achado ao conferir em produção; o cartão passou a mostrar "n/d" nesse ambiente, com teste.
- **A tela de login ignorava o perfil escolhido.** Uma conta de administrador entrava com "Comprador" selecionado. Havia um comentário no código dizendo que o perfil era definido só pela conta, e isso foi tratado como decisão, e não como falha, até a equipe apontar o problema. A API passou a conferir o perfil.
- **Primeira medição de desempenho em contêiner inválida.** O seed recusa `NODE_ENV=production` de propósito e o catálogo ficou vazio; o resultado foi descartado e a medição refeita.
- **Falhas falsas no roteiro de regressão em produção.** `/artesaos` não tem página de índice e o texto "Bezerros" casava com a busca por "erro". Não eram defeitos do produto, e sim do roteiro.
- **Contagem de rotas desatualizada.** Documentos diziam "69 operações em 60 caminhos"; a contagem real, conferida no Swagger em 02/12/2026, é de 71 em 62 (a diferença vem de rotas acrescentadas depois). Os documentos foram corrigidos.
- **A recomendação "integrada" rodava só no navegador.** A documentação era honesta sobre isso, mas a rubrica pede uma API; foi corrigido nesta etapa.
- **O módulo de recomendação em Python (outra disciplina) não é chamado pela aplicação.** Foi declarado como limite, e não integrado.

Sugestões descartadas de outras ferramentas na 1ª unidade: ver o [log do Google Docs](https://docs.google.com/document/d/1suMTaLtk8SR1g8WeNKN4IzYHL_MzHw9sh-mnHzTPREI/edit?usp=sharing).

---

## 8. Responsabilidade da equipe

A equipe declara que todo conteúdo entregue no projeto foi revisado, compreendido e validado pelos integrantes.

A equipe reconhece que o uso de IA não substitui a responsabilidade técnica sobre o projeto e que todos os integrantes devem ser capazes de explicar as funcionalidades, decisões técnicas, código, integrações e documentação entregues.

---

*Este arquivo reflete o uso até 02/12/2026. Novos usos devem ser acrescentados com data.*
