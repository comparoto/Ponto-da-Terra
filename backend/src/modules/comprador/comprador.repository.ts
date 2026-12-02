import { prisma } from '../../config/prisma';
import { incluirProduto } from '../../shared/serializers';
import { visivelNaVitrine } from '../produtos/produtos.repository';

export type ItemParaSalvar = { produtoId: string; quantidade: number; posicao: number };

/** Acesso ao banco dos favoritos e do carrinho salvo na conta do comprador. */
export const compradorRepository = {
  // ───────────── Favoritos ─────────────

  /** Favoritos do comprador, só das peças que continuam na vitrine, do mais recente para o mais antigo. */
  listarFavoritos: (consumidorId: string) =>
    prisma.favorito.findMany({
      where: { consumidorId, produto: visivelNaVitrine },
      include: { produto: { include: incluirProduto } },
      orderBy: { id: 'desc' },
    }),

  produtoVisivel: (produtoId: string) => prisma.produto.findFirst({ where: { id: produtoId, ...visivelNaVitrine }, select: { id: true } }),

  favoritar: (consumidorId: string, produtoId: string) =>
    prisma.favorito.upsert({ where: { consumidorId_produtoId: { consumidorId, produtoId } }, create: { consumidorId, produtoId }, update: {} }),

  desfavoritar: (consumidorId: string, produtoId: string) => prisma.favorito.deleteMany({ where: { consumidorId, produtoId } }),

  // ───────────── Carrinho ─────────────

  buscarCarrinho: (consumidorId: string) =>
    prisma.carrinho.findUnique({
      where: { consumidorId },
      include: { itens: { include: { produto: { include: incluirProduto } }, orderBy: { posicao: 'asc' } } },
    }),

  /** Ids (entre os informados) das peças que ainda estão na vitrine. */
  idsVisiveis: async (ids: string[]) => (await prisma.produto.findMany({ where: { id: { in: ids }, ...visivelNaVitrine }, select: { id: true } })).map(p => p.id),

  /** Peças da vitrine (entre as informadas) com o estoque atual, para limitar as quantidades do carrinho. */
  produtosVisiveisComEstoque: (ids: string[]) =>
    prisma.produto.findMany({ where: { id: { in: ids }, ...visivelNaVitrine }, select: { id: true, estoque: { select: { quantidadeDisponivel: true } } } }),

  /** Substitui o carrinho salvo por `itens`, tudo em uma transação. */
  salvarCarrinho: (consumidorId: string, itens: ItemParaSalvar[]) =>
    prisma.$transaction(async tx => {
      const carrinho = await tx.carrinho.upsert({ where: { consumidorId }, create: { consumidorId }, update: {} });
      await tx.itemCarrinho.deleteMany({ where: { carrinhoId: carrinho.id } });
      if (itens.length) await tx.itemCarrinho.createMany({ data: itens.map(i => ({ ...i, carrinhoId: carrinho.id })) });
      await tx.carrinho.update({ where: { id: carrinho.id }, data: { atualizadoEm: new Date() } });
    }),
};
