import { z } from '../../shared/zod';
import { produtoResposta } from '../produtos/produtos.schemas';

export const produtoParam = z.object({ produtoId: z.string().uuid('Identificador inválido') });

export const carrinhoBody = z
  .object({
    itens: z
      .array(z.object({ produtoId: z.string().uuid('Identificador de produto inválido'), quantidade: z.number().int().min(1).max(100) }))
      .max(50),
  })
  .openapi('Carrinho');

export const carrinhoResposta = z.object({ itens: z.array(z.object({ produto: produtoResposta, quantidade: z.number() })) }).openapi('CarrinhoSalvo');
