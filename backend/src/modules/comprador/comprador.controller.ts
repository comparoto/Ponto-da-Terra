import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { forbidden } from '../../shared/errors';
import { entrada } from '../../shared/validate';
import { carrinhoBody, produtoParam } from './comprador.schemas';
import { compradorService } from './comprador.service';

const consumidorIdDe = (req: Request) => {
  if (!req.user?.consumidorId) throw forbidden();
  return req.user.consumidorId;
};

/** Entrada e saída HTTP dos favoritos e do carrinho salvo na conta. */
export const compradorController = {
  async favoritos(req: Request, res: Response) {
    res.json(ok(await compradorService.favoritos(consumidorIdDe(req))));
  },

  async favoritar(req: Request, res: Response) {
    res.status(201).json(ok(await compradorService.favoritar(consumidorIdDe(req), entrada(req, 'params', produtoParam).produtoId)));
  },

  async desfavoritar(req: Request, res: Response) {
    await compradorService.desfavoritar(consumidorIdDe(req), entrada(req, 'params', produtoParam).produtoId);
    res.json(ok(null));
  },

  async lerCarrinho(req: Request, res: Response) {
    res.json(ok(await compradorService.lerCarrinho(consumidorIdDe(req))));
  },

  async salvarCarrinho(req: Request, res: Response) {
    const { itens } = entrada(req, 'body', carrinhoBody) as { itens: { produtoId: string; quantidade: number }[] };
    res.json(ok(await compradorService.salvarCarrinho(consumidorIdDe(req), itens)));
  },
};
