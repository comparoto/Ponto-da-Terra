import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { checklistResposta, indicadoresArtesaoResposta } from '../../docs/respostas';
import { somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { periodoQuery } from '../relatorios/relatorios.service';
import { painelController } from './painel.controller';
import { checklistBody } from './painel.schemas';

/** Painel do artesão: indicadores (HU18) e checklist de formalização (HU15). */
export const painelArtesaoRoutes = Router();

documentar({
  method: 'get',
  path: '/api/artesao/indicadores',
  tags: ['Artesão · Indicadores'],
  summary: 'Faturamento mensal, peças mais vendidas, taxa de conclusão e pedidos por polo (HU18). Padrão: últimos 6 meses',
  autenticado: true,
  request: { query: periodoQuery },
  sucesso: { status: 200, descricao: 'Indicadores (com zeros e mensagem quando não há vendas)', data: indicadoresArtesaoResposta },
  falhas: [400, 401, 403],
});
painelArtesaoRoutes.get('/artesao/indicadores', ...somente(TipoUsuario.ARTESAO), validate({ query: periodoQuery }), painelController.indicadores);

documentar({
  method: 'get',
  path: '/api/artesao/checklist',
  tags: ['Artesão · Central de orientação'],
  summary: 'Checklist de documentos para a Carteira do Artesão / MEI, com percentual de prontidão (HU15)',
  autenticado: true,
  sucesso: { status: 200, descricao: 'Checklist', data: checklistResposta },
  falhas: [401, 403],
});
painelArtesaoRoutes.get('/artesao/checklist', ...somente(TipoUsuario.ARTESAO), painelController.checklist);

documentar({
  method: 'put',
  path: '/api/artesao/checklist',
  tags: ['Artesão · Central de orientação'],
  summary: 'Salva o progresso do checklist no perfil (HU15)',
  autenticado: true,
  request: { body: { content: { 'application/json': { schema: checklistBody } } } },
  sucesso: { status: 200, descricao: 'Checklist salvo', data: checklistResposta },
  falhas: [400, 401, 403],
});
painelArtesaoRoutes.put('/artesao/checklist', ...somente(TipoUsuario.ARTESAO), validate({ body: checklistBody }), painelController.salvarChecklist);
