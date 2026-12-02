import type { Prisma, StatusCadastroArtesao } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { Db } from '../../shared/db';
import { paginar } from '../../shared/pagination';

const incluirCadastro = {
  usuario: { select: { id: true, nome: true, email: true, status: true } },
  _count: { select: { produtos: true } },
} satisfies Prisma.ArtesaoInclude;

export type CadastroComUsuario = Prisma.ArtesaoGetPayload<{ include: typeof incluirCadastro }>;

/** Acesso ao banco da aprovação de cadastro de novos artesãos (HU8). */
export const cadastrosRepository = {
  /** Fila de cadastros por situação, do mais antigo para o mais novo, com o total (mesma transação). */
  async fila(status: StatusCadastroArtesao, page: number, limit: number) {
    const where = { statusCadastro: status };
    const [total, itens] = await prisma.$transaction([
      prisma.artesao.count({ where }),
      prisma.artesao.findMany({ where, include: incluirCadastro, orderBy: { dataCadastro: 'asc' }, ...paginar(page, limit) }),
    ]);
    return { total, itens };
  },

  /** Trava a linha do artesão (FOR UPDATE): evita decisões simultâneas sobre o mesmo cadastro. */
  async travar(db: Db, artesaoId: string) {
    const [linha] = await db.$queryRaw<{ statusCadastro: StatusCadastroArtesao }[]>`
      SELECT "statusCadastro" FROM "Artesao" WHERE "id" = ${artesaoId} FOR UPDATE`;
    return linha;
  },

  decidir: (db: Db, artesaoId: string, data: { statusCadastro: StatusCadastroArtesao; motivoCadastro: string | null }) =>
    db.artesao.update({ where: { id: artesaoId }, data, include: incluirCadastro }),
};
