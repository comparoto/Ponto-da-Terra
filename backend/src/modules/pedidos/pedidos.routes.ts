import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { pedidoResposta } from '../../docs/respostas';
import { autenticar, somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { pedidosController } from './pedidos.controller';
import { adminQuery, artesaoQuery, idParam, intervencaoBody, listaQuery, statusBody } from './pedidos.schemas';

export const pedidosRoutes = Router();
const tags = ['Pedidos'];

// ───── Comprador ─────

documentar({
  method: 'get',
  path: '/api/comprador/pedidos',
  tags,
  summary: 'Meus pedidos (somente os do comprador logado — TC13)',
  autenticado: true,
  request: { query: listaQuery },
  sucesso: { status: 200, descricao: 'Pedidos', data: z.array(pedidoResposta), paginado: true },
  falhas: [401, 403],
});
pedidosRoutes.get('/comprador/pedidos', ...somente(TipoUsuario.CONSUMIDOR), validate({ query: listaQuery }), pedidosController.doComprador);

documentar({
  method: 'get',
  path: '/api/pedidos/{id}',
  tags,
  summary: 'Detalhe do pedido com linha do tempo e rastreio (HU6 / TC12). Pedido de outra pessoa → 404 (TC13)',
  autenticado: true,
  request: { params: idParam },
  sucesso: { status: 200, descricao: 'Pedido', data: pedidoResposta },
  falhas: [401, 404],
});
pedidosRoutes.get('/pedidos/:id', autenticar, validate({ params: idParam }), pedidosController.detalhe);

documentar({
  method: 'post',
  path: '/api/pedidos/{id}/confirmar-recebimento',
  tags,
  summary: 'Comprador confirma o recebimento (DESPACHADO → ENTREGUE)',
  autenticado: true,
  request: { params: idParam },
  sucesso: { status: 200, descricao: 'Pedido entregue', data: pedidoResposta },
  falhas: [400, 401, 403, 404],
});
pedidosRoutes.post('/pedidos/:id/confirmar-recebimento', ...somente(TipoUsuario.CONSUMIDOR), validate({ params: idParam }), pedidosController.confirmarRecebimento);

// ───── Artesão ─────

documentar({
  method: 'get',
  path: '/api/artesao/pedidos',
  tags,
  summary: 'Pedidos recebidos pelo artesão (HU13)',
  autenticado: true,
  request: { query: artesaoQuery },
  sucesso: { status: 200, descricao: 'Pedidos', data: z.array(pedidoResposta), paginado: true },
  falhas: [401, 403],
});
pedidosRoutes.get('/artesao/pedidos', ...somente(TipoUsuario.ARTESAO), validate({ query: artesaoQuery }), pedidosController.doArtesao);

documentar({
  method: 'patch',
  path: '/api/artesao/pedidos/{id}/status',
  tags,
  summary: 'Atualiza o status de envio. DESPACHADO ("Postado") exige código de rastreio (HU13)',
  autenticado: true,
  request: { params: idParam, body: { content: { 'application/json': { schema: statusBody } } } },
  sucesso: { status: 200, descricao: 'Pedido atualizado (comprador notificado)', data: pedidoResposta },
  falhas: [400, 401, 403, 404],
});
pedidosRoutes.patch('/artesao/pedidos/:id/status', ...somente(TipoUsuario.ARTESAO), validate({ params: idParam, body: statusBody }), pedidosController.atualizarStatus);

// ───── Admin (HU10) — a proteção de /api/admin/* está em admin.routes ─────

documentar({
  method: 'get',
  path: '/api/admin/pedidos',
  tags: ['Admin · Pedidos'],
  summary: 'Todos os pedidos, com filtro (aguardando envio, atrasados, ...) — HU10',
  autenticado: true,
  request: { query: adminQuery },
  sucesso: { status: 200, descricao: 'Pedidos', data: z.array(pedidoResposta), paginado: true },
  falhas: [401, 403],
});
pedidosRoutes.get('/admin/pedidos', ...somente(TipoUsuario.ADMIN), validate({ query: adminQuery }), pedidosController.todos);

documentar({
  method: 'post',
  path: '/api/admin/pedidos/{id}/intervencoes',
  tags: ['Admin · Pedidos'],
  summary: 'Registra nota de intervenção interna no log do pedido (HU10)',
  autenticado: true,
  request: { params: idParam, body: { content: { 'application/json': { schema: intervencaoBody } } } },
  sucesso: { status: 201, descricao: 'Nota registrada', data: pedidoResposta },
  falhas: [400, 401, 403, 404],
});
pedidosRoutes.post('/admin/pedidos/:id/intervencoes', ...somente(TipoUsuario.ADMIN), validate({ params: idParam, body: intervencaoBody }), pedidosController.registrarIntervencao);
