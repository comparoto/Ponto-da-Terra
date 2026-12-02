import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { entrada } from '../../shared/validate';
import { filaQuery, idParam, reprovarBody } from './curadoria.schemas';
import { curadoriaService } from './curadoria.service';

/** Entrada e saída HTTP da curadoria de peças (admin). */
export const curadoriaController = {
  async fila(req: Request, res: Response) {
    const { status, page, limit } = entrada(req, 'query', filaQuery);
    const { itens, meta } = await curadoriaService.fila(status, page, limit);
    res.json(ok(itens, meta));
  },

  async aprovar(req: Request, res: Response) {
    res.json(ok(await curadoriaService.aprovar(entrada(req, 'params', idParam).id, req.user!.id)));
  },

  async reprovar(req: Request, res: Response) {
    res.json(ok(await curadoriaService.reprovar(entrada(req, 'params', idParam).id, req.user!.id, entrada(req, 'body', reprovarBody).justificativa)));
  },
};
