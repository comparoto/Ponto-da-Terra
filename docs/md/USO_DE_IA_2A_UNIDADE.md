# Uso de IA na 2ª unidade

> **A declaração no formato exigido pela disciplina está em [`docs/uso-de-ia.md`](../uso-de-ia.md).** Este arquivo é o registro detalhado da 2ª unidade, que ela complementa.

Este documento declara como a IA generativa foi usada no desenvolvimento da 2ª unidade do **Origem: Ponto da Terra** (integração do frontend com o backend, testes e documentação). Complementa o log de uso de IA da 1ª unidade, listado no [README](../../README.md).

## Ferramenta e forma de uso

- **Ferramenta:** Claude Code (Anthropic), usado no terminal e no VS Code, com acesso ao repositório.
- **Quem usou:** a ferramenta foi usada por integrantes da equipe, cada um nas suas tarefas. Quem usou definiu os pedidos, revisou os resultados e decidiu o que entrava no repositório. Pelos commits, o uso aparece nas contribuições de Paulo Marrocos e de Pedro Marrocos. **Este registro não substitui a declaração dos demais integrantes**: quem usou IA em outras partes do projeto deve declarar em [`docs/uso-de-ia.md`](../uso-de-ia.md). O projeto é da equipe de 7 integrantes (ver o README).
- **Rastreabilidade:** os commits recentes feitos com apoio da IA trazem a linha `Co-Authored-By: Claude ... <noreply@anthropic.com>` na mensagem (até 02/12/2026, 77 dos 167 commits da `main`: 73 de Paulo Marrocos e 4 de Pedro Marrocos; os anteriores a 11/11 não têm a marca). Para listar: `git log --grep="Co-Authored-By: Claude"`.

## Onde a IA foi usada

| Área | O que a IA fez | Onde está |
|---|---|---|
| Código do backend e da integração | Escreveu e alterou código a partir de pedidos de quem usava a ferramenta: API Express, banco com Prisma, fila de eventos, e-mails, redefinição de senha, otimização de imagens, integração das telas com a API | `backend/`, `src/` |
| Testes | Escreveu os testes de API (Jest + Supertest), o teste de contrato, o teste de carga (k6) e os roteiros de navegador (Playwright) | `backend/tests/`, `e2e/` |
| Refatoração de code smells | Apontou os smells em `usuarios.routes.ts` e propôs a extração do `usuarios.service.ts`. Os testes de caracterização foram escritos **antes** de mexer no código | [REFATORACAO_MODERACAO_CONTAS.md](../code_smells/REFATORACAO_MODERACAO_CONTAS.md) |
| ADRs | Em ADRs da equipe, a IA ajudou a redigir o de revogação imediata de acesso (JWT + `tokenVersion`), com o teste do cenário e o script de medição de custo, e o ADR-004 de reserva atômica de estoque (conforme os commits). **Cada integrante escreveu o seu próprio ADR**; este registro não cobre os demais, e quem usou IA neles deve declarar em `docs/uso-de-ia.md` | [`docs/adr/`](../adr) |
| Relatório da 2ª rodada de testes | Executou os 16 casos, coletou os resultados e redigiu o relatório | [RELATORIO_2A_RODADA_TESTES.md](RELATORIO_2A_RODADA_TESTES.md) |
| Documentação | Redigiu e atualizou README, documentos de requisitos, deploy e este diagrama de classes (gerado do schema por um script) | raiz e `docs/` |
| Remoção do tipo `any` | Trocou os usos de `any` por tipos, ativou regras de lint (`no-explicit-any` e `no-unsafe-*`) e criou um teste que varre o código em busca do tipo | `backend/tests/sem-any.test.ts`, `eslint.config.mjs` |

## O que não é da IA

- **Escolha do tema, escopo, requisitos e histórias de usuário:** vêm da equipe, na 1ª unidade e nas definições do documento de requisitos.
- **Decisões de produto e de arquitetura:** as decisões estão registradas (conflitos C1 a C11 e decisões D1 a D9 em [REQUISITOS_BACKEND.md](REQUISITOS_BACKEND.md)) e foram tomadas pela equipe. A IA propôs alternativas e implementou a escolhida.
- **Operação em produção:** publicação na Vercel, variáveis de ambiente, credenciais e apagar dados do banco de produção foram feitos pelos integrantes responsáveis. A IA não recebeu acesso a essas credenciais.
- **Trabalho dos outros integrantes:** a IA não alterou o que outros integrantes entregaram em suas atividades individuais.

## Como o resultado foi verificado

Nada foi aceito só porque a IA disse que estava certo. A verificação é feita por meios que qualquer pessoa pode repetir:

- **250 testes automatizados em 27 suítes** (`cd backend && npm test`; eram 143 em 22/11), incluindo testes de caracterização e um teste de contrato que compara as respostas reais com a documentação Swagger.
- **Lint e checagem de tipos** (`npm run lint`, `npm run typecheck`), executados também na integração contínua do GitHub.
- **Roteiros de navegador, segurança e carga** (`e2e/` e `backend/tests/carga/`), executados à mão.
- **Revisão de quem fez o commit** antes de enviá-lo, e pull request com o CI verde antes do merge.

## Erros da IA que foram encontrados e corrigidos

Registrar os erros faz parte da declaração. Exemplos reais desta unidade:

| O que a IA afirmou ou fez | O que estava errado | Como foi achado e corrigido |
|---|---|---|
| "O frontend não tem nenhum `any`" | Havia 6 `any` inferidos, que a busca por texto não encontra | O lint com regras que usam o sistema de tipos achou; os 6 foram corrigidos |
| "O CI roda na branch do ADR" | O CI só roda em `main`, `integracao-backend` e pull requests | Conferido no arquivo do workflow; a afirmação foi retirada |
| "A 1ª rodada de testes foi manual" | A 1ª rodada combinou execução manual e automatizada | Corrigido no relatório da 2ª rodada |
| Custo da verificação do token: "6 a 8 ms" | Valor sem medição repetível | Foi criado um script de medição; o valor correto medido foi de 2 a 5 ms (mediana local), e o ADR foi corrigido |
| "60 rotas documentadas" | São 60 caminhos e 69 operações | Corrigido no README do backend e nos documentos |
| Teste de contrato passando só localmente | A URL do boleto saía relativa quando `PUBLIC_URL` não estava definida, e o CI falhou | Corrigido o teste para comparar só o caminho da URL |
| Teste do ADR com dois tokens iguais | Dois tokens emitidos no mesmo segundo são idênticos, e o teste não provava a revogação | O teste passou a esperar 1,1 s entre as emissões |
| "Ajustamos o diagrama de classes e o TC02" | Os documentos externos não tinham sido alterados | A frase foi trocada por uma pendência explícita (D9) |

## Atualização: de 23/11 a 02/12/2026

O que a IA fez depois do primeiro registro, em ordem de data. A declaração no formato da disciplina ([`docs/uso-de-ia.md`](../uso-de-ia.md)) tem a mesma linha do tempo com a coluna de revisão. Quem fez cada pedido definiu o que entrava e revisou o resultado; o apoio de IA é o dos commits com a marca `Co-Authored-By: Claude`.

| Data | Área | O que a IA fez | Como foi verificado |
|---|---|---|---|
| 23/11 | Frontend e documentação | Corrigiu a página inicial (histórico de visualização lido como store externo, sem erro de hidratação); gerou os diagramas de classes e de casos de uso a partir dos arquivos-fonte | Testes de tela (Playwright); diagramas regerados do schema |
| 24/11 | Backend (relatórios) e FCCPD | Relatórios do admin com consultas independentes em paralelo (modo sequencial ou concorrente), benchmark de paralelismo e relatório de FCCPD | Testes de equivalência entre os dois modos; medições repetidas |
| 25/11 | AED, SO e infraestrutura | Módulo independente de estruturas de dados; módulo de threads com condição de corrida; painel de monitoramento de rede (só admin); Dockerfile, compose e job de imagens no CI | Testes (32 de AED, 6 de threads e 15 do painel); build das imagens e pilha completa em contêiner |
| 25 e 26/11 | Documentação | Relatórios de AED e de SO, diagramas de topologia, benchmarks, dados de produção; organização dos documentos de ADR e de code smell | Medições reproduzíveis por script; leitura de quem fez o commit |
| 26/11 | ADRs e code smell | ADR-004 (reserva atômica de estoque) e reorganização da refatoração do checkout em `docs/code_smells`, por Pedro Marrocos (conforme as mensagens de commit) | Revisão de quem fez o commit |
| 26/11 | Painel de monitoramento | Correção do cartão "laço de eventos" em função serverless | Teste automatizado e captura em produção |
| 30/11 | Autenticação | O login passa a conferir o perfil escolhido na tela (403 sem emitir token se for de outro tipo) | Testes automatizados, teste de tela e verificação em produção |
| 01/12 | CI/CD e backend | Pipeline de CD (imagens no GitHub Container Registry e deploy na Vercel, com testes de fumaça); filtro dos termos do ranking "mais buscados" | Execução real do pipeline no GitHub; testes automatizados |
| 02/12 | Backend, frontend e documentação | API de recomendação (`GET /api/recomendacoes`) com cache, consumida pela home; separação dos 11 módulos do backend em rota, controlador, service e repositório; `docs/api.md` e `docs/arquitetura.md` | 250 testes, lint, tipos e build; comparação antes e depois da refatoração; verificação em produção |

**Erros e sugestões inadequadas da IA nesta fase, encontrados e corrigidos:**

| O que a IA afirmou ou fez | O que estava errado | Como foi achado e corrigido |
|---|---|---|
| Cartão "laço de eventos" do painel | Mostrava 23.270 ms e "processo saturado" em produção, mas a função serverless fica congelada entre requisições e o medidor contava o tempo parado | Achado ao conferir em produção; o cartão passou a mostrar "n/d" nesse ambiente, com teste |
| Login que ignorava o perfil escolhido | Uma conta de administrador entrava com "Comprador" selecionado; um comentário no código dizia que o perfil era definido só pela conta e foi tratado como decisão | A equipe apontou o problema; a API passou a conferir o perfil |
| Primeira medição de desempenho em contêiner | Inválida: o seed recusa `NODE_ENV=production` e o catálogo ficou vazio | Resultado descartado e medição refeita |
| Roteiro de regressão em produção | Falhas falsas: `/artesaos` não tem página de índice e o texto "Bezerros" casava com a busca por "erro" | Roteiro corrigido; não eram defeitos do produto |
| "Faltam o `deploy.yml` e o `.env.example` na `main`" | Existiam: o comando `git cat-file` dá resposta falsa para caminhos que começam com ponto | Conferido com `git ls-tree` e a afirmação foi retirada |
| "69 operações em 60 caminhos" | A contagem real no Swagger é de 71 em 62 (rotas acrescentadas depois) | Contagem conferida no Swagger e documentos corrigidos |
| Recomendação "integrada" | Rodava só no navegador, e o módulo em Python de outra disciplina não é chamado pela aplicação | Virou uma API (`/api/recomendacoes`); o módulo em Python ficou declarado como limite |
| Itens marcados na declaração sem evidência | "Estruturação do frontend" e "Componentização" estavam marcados sem prova no repositório | Desmarcados, à espera de quem souber |

Sobre as falhas intermitentes dos testes locais (1 a 3 testes diferentes por rodada, que passam isolados): na refatoração de 02/12 foram feitas quatro rodadas completas alternando o código antes e depois da mudança. A mesma falha apareceu no código sem a refatoração, então a instabilidade é do ambiente local e não da mudança. O CI do GitHub, em ambiente limpo, é a verificação final.

## Limites e cuidados

- **A IA pode errar com segurança.** Por isso o que importa é o que os testes e a revisão confirmam, não o texto da resposta.
- **Dados pessoais e segredos:** nenhuma senha, token ou chave é guardada no repositório (os valores ficam em variáveis de ambiente e nos arquivos `.env`, que estão no `.gitignore`).
- **Pagamentos, frete e e-mail real são simulados ou adiados**, conforme o escopo do projeto. O envio real de e-mail (Brevo) ficou para uma etapa futura; em produção, o envio usa a caixa de testes do Mailtrap.
- **Funcionalidade de IA no produto:** a decisão D6, que previa recursos de IA dentro da plataforma, **não foi implementada**. A IA descrita aqui é só ferramenta de desenvolvimento.
- **Este arquivo reflete o uso até 02/12/2026:** até 22/11 nas seções acima e de 23/11 a 02/12 na seção "Atualização". Novos usos devem ser acrescentados com data.
