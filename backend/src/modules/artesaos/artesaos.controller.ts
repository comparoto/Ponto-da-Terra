import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { artesaoIdDe } from '../../shared/auth';
import { salvarImagem } from '../../shared/upload';
import { entrada } from '../../shared/validate';
import { fotoQuery, idParam, listaQuery, perfilBody } from './artesaos.schemas';
import { artesaosService } from './artesaos.service';

/** Entrada e saída HTTP dos artesãos (lista e perfil público, perfil do ateliê logado e fotos). */
export const artesaosController = {
  async listar(req: Request, res: Response) {
    const { itens, meta, cacheHit } = await artesaosService.listar(entrada(req, 'query', listaQuery));
    res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
    res.json(ok(itens, meta));
  },

  async perfilPublico(req: Request, res: Response) {
    const { perfil, cacheHit } = await artesaosService.perfilPublico(entrada(req, 'params', idParam).id);
    res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');
    res.json(ok(perfil));
  },

  async meuPerfil(req: Request, res: Response) {
    res.json(ok(await artesaosService.meuPerfil(artesaoIdDe(req))));
  },

  async atualizarPerfil(req: Request, res: Response) {
    res.json(ok(await artesaosService.atualizarPerfil(artesaoIdDe(req), entrada(req, 'body', perfilBody))));
  },

  async enviarFoto(req: Request, res: Response) {
    const artesaoId = artesaoIdDe(req);
    const url = await salvarImagem(req.file, 'foto', 'artesaos');
    res.status(201).json(ok(await artesaosService.salvarFoto(artesaoId, url, entrada(req, 'query', fotoQuery).tipo)));
  },
};
