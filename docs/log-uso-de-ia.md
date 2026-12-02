# Log de Uso de IA

Projeto Integrador **Origem: Ponto da Terra**. Um exemplo de uso de cada ferramenta de IA que a equipe utilizou. A declaração completa, no formato da disciplina, está em [uso-de-ia.md](uso-de-ia.md) e o registro detalhado da 2ª unidade em [md/USO_DE_IA_2A_UNIDADE.md](md/USO_DE_IA_2A_UNIDADE.md).

---

**IA utilizada:** Google Gemini

**Momento:** Trecho de código, Revisão de código, Verificação do cumprimento de requisitos

**O que foi pedido:** Ajuda para realização dessa de criar um ID aleatório para o pedido e no uso da lambda por exemplo.

![Trecho em Java gerado com apoio do Gemini: ID aleatório do pedido e envio para a fila assíncrona](img/log-ia/gemini-java.png)

Também foi pedido ajuda para o uso das classes nativas do java, tipo o CountDownLatch e para ela olhar se faltava algo no código e realizar ajustes.

**Validação:** Feita através do terminal (javac e java), confirmando nos logs que o sistema bloqueava as 15 compras além do que se esperava e esgotava o stock para zero sem falhas. Além disso as explicações teóricas dadas pela IA foram comparadas com o material da aula para ter certeza de que estava tudo dentro dos conformes.

---

**IA utilizada:** Claude (Claude Code, da Anthropic)

**Momento:** Trecho de código, Correção de bug, Testes e Documentação

**O que foi pedido:** Ajuda para corrigir o login: uma conta de administrador conseguia entrar com a opção "Comprador" selecionada na tela. A IA achou a causa (a tela não enviava o perfil escolhido e a API só conferia e-mail e senha) e propôs conferir o perfil no servidor, depois da senha, para não revelar o tipo de uma conta a quem não a conhece.

![Trecho de backend/src/modules/auth/auth.service.ts que confere o perfil escolhido](img/log-ia/claude-login-perfil.png)

Também foi pedido ajuda para escrever os testes desse caso e o texto da falha para registrar nas Issues.

**Validação:** Feita com testes automatizados da API (`npm test`, com banco real), teste de tela no navegador e conferência no ambiente publicado. Os testes passaram e a conta de administrador passou a receber o erro "Esta conta não é de Comprador" ao escolher o perfil errado.

---

**IA utilizada:** ChatGPT (OpenAI)

**Momento:** Documentação, Organização de ideias e Verificação do cumprimento de requisitos (FCCPD, 2ª unidade)

**O que foi pedido:** Ajuda para montar o guia de apresentação de FCCPD ([`docs/fccpd/FCCPD_Guia_Completo_Linguagens_e_Logs.pdf`](fccpd/FCCPD_Guia_Completo_Linguagens_e_Logs.pdf)), com o roteiro de fala sobre a arquitetura distribuída do projeto (frontend Next.js, API Express, PostgreSQL com Prisma, Redis, fila BullMQ e Docker) e sobre o paralelismo dos relatórios, em que as consultas independentes passaram a rodar juntas com `Promise.all` (8 consultas no painel do administrador e 5 nos indicadores do artesão). O guia aponta onde mostrar isso no código: `backend/src/shared/execucao.ts`, `backend/src/modules/relatorios/relatorios.service.ts` e `backend/src/config/prisma.ts`.

O ChatGPT também foi usado pela equipe como apoio para tirar dúvidas e organizar ideias ao longo do projeto.

**Validação:** O texto do guia foi conferido com o código do repositório: os arquivos citados existem e as quantidades de consultas em paralelo (8 e 5) batem com o serviço de relatórios. As explicações foram comparadas com o relatório de FCCPD e com o benchmark de paralelismo do projeto.

---

Todo o projeto foi desenvolvido pelo time todo (Iza Malafaia, Juliana Comparoto, Joanna Farias, Lucas Vinícius, Maria Luiza, Paulo Marrocos e Pedro Marrocos), em conjunto, com o auxílio dessas ferramentas de IA. A equipe revisou, testou e responde por todo o conteúdo entregue.
