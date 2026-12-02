import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { entrada } from '../../shared/validate';
import { calcularBody, freteQuery } from './carrinho.schemas';
import { calcularCarrinho } from './carrinho.service';
import { calculadoraFrete } from './frete';

/** Entrada e saída HTTP do cálculo do carrinho e da cotação de frete. */
export const carrinhoController = {
  async calcular(req: Request, res: Response) {
    const { itens, cep } = entrada(req, 'body', calcularBody);
    res.json(ok(await calcularCarrinho(itens, cep)));
  },

  frete(req: Request, res: Response) {
    const { cep, quantidade } = entrada(req, 'query', freteQuery);
    res.json(ok(calculadoraFrete.calcular(cep, quantidade)));
  },
};
