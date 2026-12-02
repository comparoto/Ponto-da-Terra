import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { produtoGestaoResposta } from '../produtos/produtos.schemas';
import { curadoriaController } from './curadoria.controller';
import { filaQuery, idParam, reprovarBody } from './curadoria.schemas';

/** Todas as rotas /api/admin/* exigem JWT de ADMIN no servidor (TC01). */
export const adminRoutes = Router();
adminRoutes.use('/admin', ...somente(TipoUsuario.ADMIN));

const tags = ['Admin · Curadoria'];

documentar({
  method: 'get',
  path: '/api/admin/curadoria',
  tags,
  summary: 'Fila de curadoria (padrão: peças PENDENTE, mais antigas primeiro)',
  autenticado: true,
  request: { query: filaQuery },
  sucesso: { status: 200, descricao: 'Peças', data: z.array(produtoGestaoResposta), paginado: true },
  falhas: [401, 403],
});
adminRoutes.get('/admin/curadoria', validate({ query: filaQuery }), curadoriaController.fila);

documentar({
  method: 'post',
  path: '/api/admin/produtos/{id}/aprovar',
  tags,
  summary: 'Aprova uma peça PENDENTE → ATIVO (aparece na vitrine e o artesão é notificado)',
  autenticado: true,
  request: { params: idParam },
  sucesso: { status: 200, descricao: 'Peça aprovada', data: produtoGestaoResposta },
  falhas: [400, 401, 403, 404],
});
adminRoutes.post('/admin/produtos/:id/aprovar', validate({ params: idParam }), curadoriaController.aprovar);

documentar({
  method: 'post',
  path: '/api/admin/produtos/{id}/reprovar',
  tags,
  summary: 'Reprova uma peça PENDENTE → REJEITADO com justificativa obrigatória (TC04)',
  description: 'A peça NÃO é apagada: fica com status REJEITADO, invisível na vitrine, e o artesão recebe o motivo.',
  autenticado: true,
  request: { params: idParam, body: { content: { 'application/json': { schema: reprovarBody } } } },
  sucesso: { status: 200, descricao: 'Peça reprovada', data: produtoGestaoResposta },
  falhas: [400, 401, 403, 404],
});
adminRoutes.post('/admin/produtos/:id/reprovar', validate({ params: idParam, body: reprovarBody }), curadoriaController.reprovar);
