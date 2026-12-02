import { type Prisma, StatusProduto, StatusUsuario, type TipoUsuario } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { paginar } from '../../shared/pagination';

const incluirUsuario = {
  artesao: { select: { id: true, statusCadastro: true, _count: { select: { produtos: { where: { status: StatusProduto.ATIVO } } } } } },
} satisfies Prisma.UsuarioInclude;

export type UsuarioComArtesao = Prisma.UsuarioGetPayload<{ include: typeof incluirUsuario }>;

export type FiltroUsuarios = { tipo?: TipoUsuario; status?: StatusUsuario; busca?: string };

/** Acesso ao banco da moderação de contas (HU16). */
export const usuariosRepository = {
  async listar({ tipo, status, busca }: FiltroUsuarios, page: number, limit: number) {
    const where: Prisma.UsuarioWhereInput = {
      ...(tipo ? { tipo } : {}),
      ...(status ? { status } : {}),
      ...(busca ? { OR: [{ nome: { contains: busca, mode: 'insensitive' } }, { email: { contains: busca, mode: 'insensitive' } }] } : {}),
    };
    const [total, itens] = await prisma.$transaction([
      prisma.usuario.count({ where }),
      prisma.usuario.findMany({ where, include: incluirUsuario, orderBy: { dataCadastro: 'desc' }, ...paginar(page, limit) }),
    ]);
    return { total, itens };
  },

  /** Tipo e situação atual da conta (para decidir se a moderação é permitida). */
  buscarSituacao: (id: string) => prisma.usuario.findUnique({ where: { id }, select: { tipo: true, status: true } }),

  /** Bloqueia a conta. tokenVersion++ invalida de imediato todos os tokens já emitidos. */
  restringir: (id: string, status: StatusUsuario, motivo: string | null) =>
    prisma.usuario.update({ where: { id }, data: { status, motivoSuspensao: motivo, tokenVersion: { increment: 1 } }, include: incluirUsuario }),

  reativar: (id: string) => prisma.usuario.update({ where: { id }, data: { status: StatusUsuario.ATIVO, motivoSuspensao: null }, include: incluirUsuario }),
};
