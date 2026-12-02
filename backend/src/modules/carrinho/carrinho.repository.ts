import { prisma } from '../../config/prisma';
import { visivelNaVitrine } from '../produtos/produtos.repository';

/** Acesso ao banco do cálculo do carrinho. */
export const carrinhoRepository = {
  /** Peças da vitrine (entre as informadas) com o necessário para preço, estoque e frete. */
  produtosParaCalculo: (ids: string[]) =>
    prisma.produto.findMany({
      where: { id: { in: ids }, ...visivelNaVitrine },
      select: { id: true, titulo: true, preco: true, imagensUrls: true, artesaoId: true, estoque: { select: { quantidadeDisponivel: true } } },
    }),
};
