import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { entrada } from '../../shared/validate';
import { query } from './monitoramento.schemas';
import { monitoramentoService } from './monitoramento.service';

/** Entrada e saída HTTP do painel de monitoramento (somente administrador). */
export const monitoramentoController = {
  async coletar(req: Request, res: Response) {
    const { janela } = entrada(req, 'query', query);
    res.json(ok(await monitoramentoService.coletar(janela)));
  },
};
