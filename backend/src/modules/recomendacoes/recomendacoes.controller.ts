import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { entrada } from '../../shared/validate';
import { idsDoTexto, MAX_EXCLUIR, MAX_FAVORITAS, MAX_VISTAS } from './recomendacoes.regras';
import { recomendacoesQuery } from './recomendacoes.schemas';
import { recomendacoesService } from './recomendacoes.service';

/** Entrada e saída HTTP das recomendações: lê a consulta já validada, chama o service e monta o envelope e os cabeçalhos. */
export const recomendacoesController = {
  async recomendar(req: Request, res: Response) {
    const q = entrada(req, 'query', recomendacoesQuery);
    const { itens, criterio, cacheHit } = await recomendacoesService.recomendar({
      vistas: idsDoTexto(q.vistas, MAX_VISTAS),
      favoritas: idsDoTexto(q.favoritas, MAX_FAVORITAS),
      excluir: idsDoTexto(q.excluir, MAX_EXCLUIR),
      limite: q.limite,
    });
    res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
    res.setHeader('X-Recomendacao-Criterio', criterio);
    res.json(ok(itens));
  },
};
