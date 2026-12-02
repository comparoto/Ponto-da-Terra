import { comCache } from '../../shared/cache';
import { produtoPublico } from '../../shared/serializers';
import { recomendacoesRepository } from './recomendacoes.repository';
import { recomendar, type EntradaDeRecomendacao } from './recomendacoes.regras';

export const recomendacoesService = {
  /**
   * Peças recomendadas para quem viu/favoritou as peças da `entrada`.
   * Cache no Redis pela mesma estratégia do catálogo: a chave inclui a versão do catálogo, então qualquer mudança
   * na vitrine (aprovação, edição, estoque) invalida o resultado sem varrer o Redis.
   */
  async recomendar(entrada: EntradaDeRecomendacao) {
    const { valor, hit } = await comCache('recomendacoes', entrada, async () => {
      const candidatas = await recomendacoesRepository.candidatas();
      const { ids, criterio } = recomendar(
        candidatas.map(p => ({ id: p.id, categoriaId: p.categoria?.id ?? null, tecnica: p.tecnica, poloOrigem: p.poloOrigem, artesaoId: p.artesao.id })),
        entrada,
      );
      const porId = new Map(candidatas.map(p => [p.id, p]));
      const itens = ids.flatMap(id => {
        const peca = porId.get(id);
        return peca ? [produtoPublico(peca)] : [];
      });
      return { itens, criterio };
    });
    return { ...valor, cacheHit: hit };
  },
};
