import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { paginar } from '../../shared/pagination';
import type { UsuarioAutenticado } from '../../types/express';

/** Notificações que pertencem ao usuário: dirigidas a ele ou, se for artesão, ao seu ateliê. */
const doUsuario = (u: UsuarioAutenticado): Prisma.NotificacaoLogWhereInput => ({
  OR: [{ usuarioId: u.id }, ...(u.artesaoId ? [{ artesaoId: u.artesaoId }] : [])],
});
const selecao = { id: true, tipoEvento: true, payload: true, lida: true, dataEnvio: true } as const;

/** Acesso ao banco das notificações in-app. */
export const notificacoesRepository = {
  /** Notificações do usuário, mais recentes primeiro, com o total (mesma transação). */
  async listar(usuario: UsuarioAutenticado, somenteNaoLidas: boolean, page: number, limit: number) {
    const where = { ...doUsuario(usuario), ...(somenteNaoLidas ? { lida: false } : {}) };
    const [total, itens] = await prisma.$transaction([
      prisma.notificacaoLog.count({ where }),
      prisma.notificacaoLog.findMany({ where, select: selecao, orderBy: { dataEnvio: 'desc' }, ...paginar(page, limit) }),
    ]);
    return { total, itens };
  },

  marcarTodasComoLidas: (usuario: UsuarioAutenticado) =>
    prisma.notificacaoLog.updateMany({ where: { ...doUsuario(usuario), lida: false }, data: { lida: true } }),

  /** Marca uma notificação do usuário como lida; devolve quantas foram atualizadas (0 se não for dele). */
  marcarComoLida: (usuario: UsuarioAutenticado, id: string) => prisma.notificacaoLog.updateMany({ where: { id, ...doUsuario(usuario) }, data: { lida: true } }),

  buscarOuErro: (id: string) => prisma.notificacaoLog.findUniqueOrThrow({ where: { id }, select: selecao }),
};
