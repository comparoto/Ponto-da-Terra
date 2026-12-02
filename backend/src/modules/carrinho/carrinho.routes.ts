import { Router } from 'express';
import { documentar } from '../../docs/registry';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { carrinhoController } from './carrinho.controller';
import { calcularBody, calculoResposta, freteQuery } from './carrinho.schemas';

export const carrinhoRoutes = Router();
const tags = ['Carrinho e Frete'];


documentar({
  method: 'post',
  path: '/api/carrinho/calcular',
  tags,
  summary: 'Calcula subtotal, frete e total com preços do banco (ignora valores enviados pelo frontend)',
  description: 'TC08 / TC14. Quantidade acima do estoque → 400 "Limite de estoque atingido para esta peça".',
  request: { body: { content: { 'application/json': { schema: calcularBody } } } },
  sucesso: { status: 200, descricao: 'Cálculo do carrinho', data: calculoResposta },
  falhas: [400],
});
carrinhoRoutes.post('/carrinho/calcular', validate({ body: calcularBody }), carrinhoController.calcular);

documentar({
  method: 'get',
  path: '/api/frete',
  tags,
  summary: 'Cota o frete (simulado) por CEP de destino',
  request: { query: freteQuery },
  sucesso: {
    status: 200,
    descricao: 'Valor e prazo',
    data: z.object({ cep: z.string(), valor: z.number(), prazoDias: z.number(), regiao: z.string(), simulado: z.boolean() }),
  },
  falhas: [400],
});
carrinhoRoutes.get('/frete', validate({ query: freteQuery }), carrinhoController.frete);
