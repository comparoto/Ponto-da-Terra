import { Router } from 'express';
import { documentar } from '../../docs/registry';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { produtoResposta } from '../produtos/produtos.schemas';
import { recomendacoesController } from './recomendacoes.controller';
import { recomendacoesQuery } from './recomendacoes.schemas';

export const recomendacoesRoutes = Router();

documentar({
  method: 'get',
  path: '/api/recomendacoes',
  tags: ['Recomendações'],
  summary: 'Peças recomendadas por similaridade com o que a pessoa viu e favoritou',
  description:
    'Pontua as peças da vitrine pela afinidade com as peças vistas e favoritas (categoria 4, técnica 3, polo de origem 2, ' +
    'mesmo artesão 1; as vistas mais recentes pesam mais e as favoritas pesam 1,5) e devolve as melhores. Sem afinidade, ' +
    'devolve o catálogo na ordem da vitrine. É pública (visitantes também recebem). Cabeçalhos da resposta: `X-Cache: HIT|MISS` ' +
    '(cache no Redis, invalidado quando o catálogo muda) e `X-Recomendacao-Criterio: afinidade|padrao`.',
  request: { query: recomendacoesQuery },
  sucesso: { status: 200, descricao: 'Até `limite` peças recomendadas', data: z.array(produtoResposta) },
  falhas: [400],
});
recomendacoesRoutes.get('/recomendacoes', validate({ query: recomendacoesQuery }), recomendacoesController.recomendar);
