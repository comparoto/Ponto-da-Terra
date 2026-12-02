import { notFound } from '../../shared/errors';
import { produtoPublico } from '../../shared/serializers';
import { compradorRepository } from './comprador.repository';

type ItemDoCarrinho = { produtoId: string; quantidade: number };

export const compradorService = {
  async favoritos(consumidorId: string) {
    const favoritos = await compradorRepository.listarFavoritos(consumidorId);
    return favoritos.map(f => produtoPublico(f.produto));
  },

  /** Idempotente: favoritar de novo não duplica. */
  async favoritar(consumidorId: string, produtoId: string) {
    if (!(await compradorRepository.produtoVisivel(produtoId))) throw notFound('Produto não encontrado');
    await compradorRepository.favoritar(consumidorId, produtoId);
    return { produtoId };
  },

  async desfavoritar(consumidorId: string, produtoId: string) {
    await compradorRepository.desfavoritar(consumidorId, produtoId);
  },

  /** Lê o carrinho: descarta peças que saíram da vitrine e limita cada quantidade ao estoque atual. */
  async lerCarrinho(consumidorId: string) {
    const carrinho = await compradorRepository.buscarCarrinho(consumidorId);
    const visiveis = new Set(await compradorRepository.idsVisiveis(carrinho?.itens.map(i => i.produtoId) ?? []));
    return {
      itens: (carrinho?.itens ?? [])
        .filter(i => visiveis.has(i.produtoId) && (i.produto.estoque?.quantidadeDisponivel ?? 0) > 0)
        .map(i => ({ produto: produtoPublico(i.produto), quantidade: Math.min(i.quantidade, i.produto.estoque?.quantidadeDisponivel ?? 0) })),
    };
  },

  /** Substitui o carrinho salvo. Peças fora da vitrine são descartadas e as quantidades são limitadas ao estoque. */
  async salvarCarrinho(consumidorId: string, itensDoPedido: ItemDoCarrinho[]) {
    // Agrupa repetidos e mantém só peças que estão na vitrine
    const quantidades = new Map<string, number>();
    for (const { produtoId, quantidade } of itensDoPedido) {
      quantidades.set(produtoId, Math.min(100, (quantidades.get(produtoId) ?? 0) + quantidade));
    }
    const ordem = [...quantidades.keys()];
    const validos = await compradorRepository.produtosVisiveisComEstoque(ordem);
    // Mantém a ordem enviada pelo comprador (a consulta ao banco devolve em qualquer ordem)
    const itens = validos
      .map(p => ({ produtoId: p.id, quantidade: Math.min(quantidades.get(p.id) ?? 0, p.estoque?.quantidadeDisponivel ?? 0), posicao: ordem.indexOf(p.id) }))
      .filter(i => i.quantidade > 0);
    await compradorRepository.salvarCarrinho(consumidorId, itens);
    return this.lerCarrinho(consumidorId);
  },
};
