import type { StatusProduto } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { Db } from '../../shared/db';
import { paginar } from '../../shared/pagination';
import { incluirProduto } from '../../shared/serializers';

/** Acesso ao banco da curadoria de catálogo (HU8 / TC04). */
export const curadoriaRepository = {
  /** Fila de peças por status, das mais antigas para as mais novas, com o total (mesma transação). */
  async fila(status: StatusProduto, page: number, limit: number) {
    const where = { status };
    const [total, itens] = await prisma.$transaction([
      prisma.produto.count({ where }),
      prisma.produto.findMany({ where, include: incluirProduto, orderBy: { atualizadoEm: 'asc' }, ...paginar(page, limit) }),
    ]);
    return { total, itens };
  },

  /** Trava a linha da peça (FOR UPDATE): impede que dois admins decidam a mesma peça ao mesmo tempo. */
  async travarProduto(db: Db, produtoId: string) {
    const [linha] = await db.$queryRaw<{ status: StatusProduto; imagensUrls: string[] }[]>`
      SELECT "status", "imagensUrls" FROM "Produto" WHERE "id" = ${produtoId} FOR UPDATE`;
    return linha;
  },

  atualizarDecisao: (db: Db, produtoId: string, data: { status: StatusProduto; justificativaCuradoria: string | null }) =>
    db.produto.update({ where: { id: produtoId }, data, include: incluirProduto }),
};
