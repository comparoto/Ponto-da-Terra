import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { artesaoIdDe } from '../../shared/auth';
import { forbidden } from '../../shared/errors';
import { entrada } from '../../shared/validate';
import { avaliacaoBody, mensagemBody, paginacao, produtoParam } from './interacao.schemas';
import { interacaoService } from './interacao.service';

const consumidorIdDe = (req: Request) => {
  if (!req.user?.consumidorId) throw forbidden();
  return req.user.consumidorId;
};

/** Entrada e saída HTTP das avaliações (HU17) e do contato com o produtor (HU14). */
export const interacaoController = {
  async avaliar(req: Request, res: Response) {
    const consumidorId = consumidorIdDe(req);
    const { produtoId, nota, comentario } = entrada(req, 'body', avaliacaoBody);
    res.status(201).json(ok(await interacaoService.avaliar(consumidorId, produtoId, nota, comentario)));
  },

  async avaliacoesDoProduto(req: Request, res: Response) {
    const { id } = entrada(req, 'params', produtoParam);
    const { page, limit } = entrada(req, 'query', paginacao);
    const { dados, meta } = await interacaoService.avaliacoesDoProduto(id, page, limit);
    res.json(ok(dados, meta));
  },

  async enviarMensagem(req: Request, res: Response) {
    const consumidorId = consumidorIdDe(req);
    const texto = entrada(req, 'body', mensagemBody).mensagem as string;
    res.status(201).json(ok(await interacaoService.enviarMensagem(consumidorId, req.user!.nome, entrada(req, 'params', produtoParam).id, texto)));
  },

  async mensagensDoArtesao(req: Request, res: Response) {
    const { page, limit } = entrada(req, 'query', paginacao);
    const { itens, meta } = await interacaoService.mensagensDoArtesao(artesaoIdDe(req), page, limit);
    res.json(ok(itens, meta));
  },
};
