import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { entrada } from '../../shared/validate';
import { periodoPadrao, periodoQuery, relatoriosService } from '../relatorios/relatorios.service';
import { cadastrosService } from './cadastros.service';
import { cadastrosQuery, idParam, inativarBody, reprovarCadastroBody, suspenderBody, usuariosQuery } from './usuarios.schemas';
import { usuariosAdminService } from './usuarios.service';

/** Entrada e saída HTTP do admin: moderação de contas (HU16), cadastros de artesãos (HU8) e dashboard (HU9). */
export const adminExtrasController = {
  async listarUsuarios(req: Request, res: Response) {
    const { itens, meta } = await usuariosAdminService.listar(entrada(req, 'query', usuariosQuery));
    res.json(ok(itens, meta));
  },

  async suspender(req: Request, res: Response) {
    res.json(ok(await usuariosAdminService.suspender(entrada(req, 'params', idParam).id, entrada(req, 'body', suspenderBody).motivo)));
  },

  async reativar(req: Request, res: Response) {
    res.json(ok(await usuariosAdminService.reativar(entrada(req, 'params', idParam).id)));
  },

  async inativar(req: Request, res: Response) {
    res.json(ok(await usuariosAdminService.inativar(entrada(req, 'params', idParam).id, entrada(req, 'body', inativarBody).motivo)));
  },

  async metricas(req: Request, res: Response) {
    const { de, ate } = entrada(req, 'query', periodoQuery);
    res.json(ok(await relatoriosService.dashboardAdmin(periodoPadrao(de, ate))));
  },

  async cadastros(req: Request, res: Response) {
    const { status, page, limit } = entrada(req, 'query', cadastrosQuery);
    const { itens, meta } = await cadastrosService.fila(status, page, limit);
    res.json(ok(itens, meta));
  },

  async aprovarCadastro(req: Request, res: Response) {
    res.json(ok(await cadastrosService.decidir(entrada(req, 'params', idParam).id, true)));
  },

  async reprovarCadastro(req: Request, res: Response) {
    res.json(ok(await cadastrosService.decidir(entrada(req, 'params', idParam).id, false, entrada(req, 'body', reprovarCadastroBody).motivo)));
  },
};
