import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { artesaoIdDe } from '../../shared/auth';
import { forbidden } from '../../shared/errors';
import { entrada } from '../../shared/validate';
import { adminQuery, artesaoQuery, idParam, intervencaoBody, listaQuery, statusBody } from './pedidos.schemas';
import { pedidosService } from './pedidos.service';

const consumidorIdDe = (req: Request) => {
  if (!req.user?.consumidorId) throw forbidden();
  return req.user.consumidorId;
};

/** Entrada e saída HTTP dos pedidos (comprador, artesão e admin). */
export const pedidosController = {
  async doComprador(req: Request, res: Response) {
    const { page, limit } = entrada(req, 'query', listaQuery);
    const { itens, meta } = await pedidosService.doComprador(consumidorIdDe(req), page, limit);
    res.json(ok(itens, meta));
  },

  async detalhe(req: Request, res: Response) {
    res.json(ok(await pedidosService.detalhe(req.user!, entrada(req, 'params', idParam).id)));
  },

  async confirmarRecebimento(req: Request, res: Response) {
    res.json(ok(await pedidosService.confirmarRecebimento(consumidorIdDe(req), entrada(req, 'params', idParam).id)));
  },

  async doArtesao(req: Request, res: Response) {
    const { status, page, limit } = entrada(req, 'query', artesaoQuery);
    const { itens, meta } = await pedidosService.doArtesao(artesaoIdDe(req), status, page, limit);
    res.json(ok(itens, meta));
  },

  async atualizarStatus(req: Request, res: Response) {
    const { status, codigoRastreio } = entrada(req, 'body', statusBody);
    res.json(ok(await pedidosService.atualizarStatusArtesao(artesaoIdDe(req), entrada(req, 'params', idParam).id, status, codigoRastreio)));
  },

  async todos(req: Request, res: Response) {
    const { filtro, page, limit } = entrada(req, 'query', adminQuery);
    const { itens, meta } = await pedidosService.todos(filtro, page, limit);
    res.json(ok(itens, meta));
  },

  async registrarIntervencao(req: Request, res: Response) {
    res.status(201).json(ok(await pedidosService.registrarIntervencao(req.user!.id, entrada(req, 'params', idParam).id, entrada(req, 'body', intervencaoBody).nota)));
  },
};
