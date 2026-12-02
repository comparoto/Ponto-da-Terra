import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { artesaoIdDe } from '../../shared/auth';
import { salvarImagem } from '../../shared/upload';
import { entrada } from '../../shared/validate';
import {
  atualizarProdutoBody,
  criarProdutoBody,
  estoqueBody,
  idParam,
  imagemQuery,
  meusProdutosQuery,
  vitrineQuery,
} from './produtos.schemas';
import { produtosService } from './produtos.service';

/** Entrada e saída HTTP dos produtos: lê a requisição já validada, chama o service e monta o envelope da resposta. */
export const produtosController = {
  async vitrine(req: Request, res: Response) {
    const { itens, meta, cacheHit } = await produtosService.vitrine(entrada(req, 'query', vitrineQuery));
    res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
    res.json(ok(itens, meta));
  },

  async detalhe(req: Request, res: Response) {
    res.json(ok(await produtosService.detalhePublico(entrada(req, 'params', idParam).id)));
  },

  async categorias(_req: Request, res: Response) {
    res.json(ok(await produtosService.categorias()));
  },

  async doArtesao(req: Request, res: Response) {
    const { itens, meta } = await produtosService.doArtesao(artesaoIdDe(req), entrada(req, 'query', meusProdutosQuery));
    res.json(ok(itens, meta));
  },

  async detalheGestao(req: Request, res: Response) {
    res.json(ok(await produtosService.detalheGestao(req.user!, entrada(req, 'params', idParam).id)));
  },

  async criar(req: Request, res: Response) {
    res.status(201).json(ok(await produtosService.criar(artesaoIdDe(req), entrada(req, 'body', criarProdutoBody))));
  },

  async atualizar(req: Request, res: Response) {
    res.json(ok(await produtosService.atualizar(artesaoIdDe(req), entrada(req, 'params', idParam).id, entrada(req, 'body', atualizarProdutoBody))));
  },

  async ajustarEstoque(req: Request, res: Response) {
    res.json(ok(await produtosService.ajustarEstoque(artesaoIdDe(req), entrada(req, 'params', idParam).id, entrada(req, 'body', estoqueBody).quantidade)));
  },

  async adicionarImagem(req: Request, res: Response) {
    const artesaoId = artesaoIdDe(req);
    const url = await salvarImagem(req.file, 'imagem', 'produtos');
    const substituir = entrada(req, 'query', imagemQuery).substituir === 'true';
    res.status(201).json(ok(await produtosService.adicionarImagem(artesaoId, entrada(req, 'params', idParam).id, url, substituir)));
  },

  async remover(req: Request, res: Response) {
    await produtosService.remover(req.user!, entrada(req, 'params', idParam).id);
    res.json(ok(null));
  },
};
