import { Router } from 'express';
import { documentar } from '../../docs/registry';
import { autenticar } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { notificacoesController } from './notificacoes.controller';
import { idParam, listaQuery, notificacaoResposta } from './notificacoes.schemas';

/** Notificações in-app do usuário (ex.: peça aprovada/reprovada — HU8; novo pedido — HU12). */
export const notificacoesRoutes = Router();
const tags = ['Notificações'];

documentar({
  method: 'get',
  path: '/api/notificacoes',
  tags,
  summary: 'Notificações do usuário logado (mais recentes primeiro)',
  autenticado: true,
  request: { query: listaQuery },
  sucesso: { status: 200, descricao: 'Notificações', data: z.array(notificacaoResposta), paginado: true },
  falhas: [401],
});
notificacoesRoutes.get('/notificacoes', autenticar, validate({ query: listaQuery }), notificacoesController.listar);

documentar({
  method: 'post',
  path: '/api/notificacoes/marcar-todas-lidas',
  tags,
  summary: 'Marca todas as notificações do usuário como lidas',
  autenticado: true,
  sucesso: { status: 200, descricao: 'Quantidade marcada', data: z.object({ marcadas: z.number() }) },
  falhas: [401],
});
notificacoesRoutes.post('/notificacoes/marcar-todas-lidas', autenticar, notificacoesController.marcarTodasComoLidas);

documentar({
  method: 'patch',
  path: '/api/notificacoes/{id}/lida',
  tags,
  summary: 'Marca uma notificação como lida',
  autenticado: true,
  request: { params: idParam },
  sucesso: { status: 200, descricao: 'Notificação atualizada', data: notificacaoResposta },
  falhas: [401, 404],
});
notificacoesRoutes.patch('/notificacoes/:id/lida', autenticar, validate({ params: idParam }), notificacoesController.marcarComoLida);
