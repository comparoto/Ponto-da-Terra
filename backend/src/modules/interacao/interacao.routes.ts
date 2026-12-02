import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { avaliacaoCriadaResposta, avaliacoesProdutoResposta, mensagemEnviadaResposta, mensagemRecebidaResposta } from '../../docs/respostas';
import { somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { interacaoController } from './interacao.controller';
import { avaliacaoBody, mensagemBody, paginacao, produtoParam } from './interacao.schemas';

/** Avaliações (HU17) e contato com o produtor (HU14). */
export const interacaoRoutes = Router();

// ───────────── HU17 · Avaliações ─────────────

documentar({
  method: 'post',
  path: '/api/avaliacoes',
  tags: ['Avaliações'],
  summary: 'Avalia uma peça recebida (nota 1–5). Só para quem tem pedido ENTREGUE dessa peça (HU17)',
  autenticado: true,
  request: { body: { content: { 'application/json': { schema: avaliacaoBody } } } },
  sucesso: { status: 201, descricao: 'Avaliação registrada; médias do produto e do artesão recalculadas', data: avaliacaoCriadaResposta },
  falhas: [400, 401, 403, 409],
});
interacaoRoutes.post('/avaliacoes', ...somente(TipoUsuario.CONSUMIDOR), validate({ body: avaliacaoBody }), interacaoController.avaliar);

documentar({
  method: 'get',
  path: '/api/produtos/{id}/avaliacoes',
  tags: ['Avaliações'],
  summary: 'Avaliações públicas de uma peça',
  request: { params: produtoParam, query: paginacao },
  sucesso: { status: 200, descricao: 'Avaliações e média', data: avaliacoesProdutoResposta, paginado: true },
  falhas: [400],
});
interacaoRoutes.get('/produtos/:id/avaliacoes', validate({ params: produtoParam, query: paginacao }), interacaoController.avaliacoesDoProduto);

// ───────────── HU14 · Contatar produtor ─────────────

documentar({
  method: 'post',
  path: '/api/produtos/{id}/mensagens',
  tags: ['Contato com o produtor'],
  summary: 'Envia uma dúvida ao artesão sobre a peça; gera notificação no painel dele (HU14)',
  autenticado: true,
  request: { params: produtoParam, body: { content: { 'application/json': { schema: mensagemBody } } } },
  sucesso: { status: 201, descricao: 'Mensagem enviada', data: mensagemEnviadaResposta },
  falhas: [400, 401, 403, 404],
});
interacaoRoutes.post('/produtos/:id/mensagens', ...somente(TipoUsuario.CONSUMIDOR), validate({ params: produtoParam, body: mensagemBody }), interacaoController.enviarMensagem);

documentar({
  method: 'get',
  path: '/api/artesao/mensagens',
  tags: ['Contato com o produtor'],
  summary: 'Dúvidas recebidas pelo artesão (HU14)',
  autenticado: true,
  request: { query: paginacao },
  sucesso: { status: 200, descricao: 'Mensagens', data: z.array(mensagemRecebidaResposta), paginado: true },
  falhas: [401, 403],
});
interacaoRoutes.get('/artesao/mensagens', ...somente(TipoUsuario.ARTESAO), validate({ query: paginacao }), interacaoController.mensagensDoArtesao);
