import type { Request, Response } from 'express';
import { ok } from '../../shared/api-result';
import { entrada } from '../../shared/validate';
import { alterarSenhaBody, atualizarMeBody, cadastroBody, esqueciSenhaBody, loginBody, redefinirSenhaBody } from './auth.schemas';
import { authService } from './auth.service';

/** Entrada e saída HTTP da autenticação e da conta do usuário logado. */
export const authController = {
  async cadastrar(req: Request, res: Response) {
    res.status(201).json(ok(await authService.cadastrar(entrada(req, 'body', cadastroBody))));
  },

  async login(req: Request, res: Response) {
    res.json(ok(await authService.login(entrada(req, 'body', loginBody))));
  },

  async logout(req: Request, res: Response) {
    await authService.logout(req.user!.id);
    res.json(ok(null));
  },

  async perfil(req: Request, res: Response) {
    res.json(ok(await authService.perfil(req.user!.id)));
  },

  async atualizar(req: Request, res: Response) {
    res.json(ok(await authService.atualizar(req.user!.id, entrada(req, 'body', atualizarMeBody))));
  },

  async alterarSenha(req: Request, res: Response) {
    res.json(ok(await authService.alterarSenha(req.user!.id, entrada(req, 'body', alterarSenhaBody))));
  },

  async esqueciSenha(req: Request, res: Response) {
    await authService.esqueciSenha(entrada(req, 'body', esqueciSenhaBody));
    res.json(ok({ mensagem: 'Se houver uma conta com esse e-mail, enviamos um link para criar uma nova senha.' }));
  },

  async redefinirSenha(req: Request, res: Response) {
    await authService.redefinirSenha(entrada(req, 'body', redefinirSenhaBody));
    res.json(ok(null));
  },

  async excluir(req: Request, res: Response) {
    await authService.excluir(req.user!.id);
    res.json(ok(null));
  },
};
