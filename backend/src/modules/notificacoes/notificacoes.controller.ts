import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { entrada } from '../../shared/validate';
import { idParam, listaQuery } from './notificacoes.schemas';
import { notificacoesService } from './notificacoes.service';

/** Entrada e saída HTTP das notificações do usuário logado. */
export const notificacoesController = {
  async listar(req: Request, res: Response) {
    const q = entrada(req, 'query', listaQuery);
    const { itens, meta } = await notificacoesService.listar(req.user!, q.naoLidas === 'true', q.page, q.limit);
    res.json(ok(itens, meta));
  },

  async marcarTodasComoLidas(req: Request, res: Response) {
    res.json(ok(await notificacoesService.marcarTodasComoLidas(req.user!)));
  },

  async marcarComoLida(req: Request, res: Response) {
    res.json(ok(await notificacoesService.marcarComoLida(req.user!, entrada(req, 'params', idParam).id)));
  },
};
