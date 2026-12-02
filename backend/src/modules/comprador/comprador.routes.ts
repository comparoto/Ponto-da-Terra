import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { produtoResposta } from '../produtos/produtos.schemas';
import { compradorController } from './comprador.controller';
import { carrinhoBody, carrinhoResposta, produtoParam } from './comprador.schemas';

/** Favoritos e carrinho guardados no servidor (acompanham o comprador entre aparelhos). */
export const compradorRoutes = Router();

// ───────────── Favoritos (diagrama de classes: Consumidor "salva" Favorito) ─────────────

documentar({
  method: 'get',
  path: '/api/comprador/favoritos',
  tags: ['Favoritos'],
  summary: 'Peças favoritas do comprador (somente as que continuam na vitrine)',
  autenticado: true,
  sucesso: { status: 200, descricao: 'Favoritos', data: z.array(produtoResposta) },
  falhas: [401, 403],
});
compradorRoutes.get('/comprador/favoritos', ...somente(TipoUsuario.CONSUMIDOR), compradorController.favoritos);

documentar({
  method: 'post',
  path: '/api/favoritos/{produtoId}',
  tags: ['Favoritos'],
  summary: 'Adiciona a peça aos favoritos (idempotente)',
  autenticado: true,
  request: { params: produtoParam },
  sucesso: { status: 201, descricao: 'Favoritada', data: z.object({ produtoId: z.string() }) },
  falhas: [401, 403, 404],
});
compradorRoutes.post('/favoritos/:produtoId', ...somente(TipoUsuario.CONSUMIDOR), validate({ params: produtoParam }), compradorController.favoritar);

documentar({
  method: 'delete',
  path: '/api/favoritos/{produtoId}',
  tags: ['Favoritos'],
  summary: 'Remove a peça dos favoritos (idempotente)',
  autenticado: true,
  request: { params: produtoParam },
  sucesso: { status: 200, descricao: 'Removida', data: z.null() },
  falhas: [401, 403],
});
compradorRoutes.delete('/favoritos/:produtoId', ...somente(TipoUsuario.CONSUMIDOR), validate({ params: produtoParam }), compradorController.desfavoritar);

// ───────────── Carrinho no servidor ─────────────

documentar({
  method: 'get',
  path: '/api/carrinho',
  tags: ['Carrinho e Frete'],
  summary: 'Carrinho salvo do comprador (acompanha a conta entre aparelhos)',
  autenticado: true,
  sucesso: { status: 200, descricao: 'Carrinho', data: carrinhoResposta },
  falhas: [401, 403],
});
compradorRoutes.get('/carrinho', ...somente(TipoUsuario.CONSUMIDOR), compradorController.lerCarrinho);

documentar({
  method: 'put',
  path: '/api/carrinho',
  tags: ['Carrinho e Frete'],
  summary: 'Substitui o carrinho salvo. Peças indisponíveis são descartadas e quantidades acima do estoque são limitadas',
  autenticado: true,
  request: { body: { content: { 'application/json': { schema: carrinhoBody } } } },
  sucesso: { status: 200, descricao: 'Carrinho salvo', data: carrinhoResposta },
  falhas: [400, 401, 403],
});
compradorRoutes.put('/carrinho', ...somente(TipoUsuario.CONSUMIDOR), validate({ body: carrinhoBody }), compradorController.salvarCarrinho);
