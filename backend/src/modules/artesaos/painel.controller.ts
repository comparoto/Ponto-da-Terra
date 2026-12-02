import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { artesaoIdDe } from '../../shared/auth';
import { entrada } from '../../shared/validate';
import { periodoPadrao, periodoQuery, relatoriosService } from '../relatorios/relatorios.service';
import { checklistBody } from './painel.schemas';
import { painelService } from './painel.service';

/** Entrada e saída HTTP do painel do artesão: indicadores (HU18) e checklist de formalização (HU15). */
export const painelController = {
  async indicadores(req: Request, res: Response) {
    const { de, ate } = entrada(req, 'query', periodoQuery);
    res.json(ok(await relatoriosService.indicadoresArtesao(artesaoIdDe(req), periodoPadrao(de, ate, 6))));
  },

  async checklist(req: Request, res: Response) {
    res.json(ok(await painelService.checklist(artesaoIdDe(req))));
  },

  async salvarChecklist(req: Request, res: Response) {
    const { itensConcluidos } = entrada(req, 'body', checklistBody) as { itensConcluidos: string[] };
    res.json(ok(await painelService.salvarChecklist(artesaoIdDe(req), itensConcluidos)));
  },
};
