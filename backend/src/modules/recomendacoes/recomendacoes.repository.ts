import { prisma } from '../../config/prisma';
import { incluirProduto } from '../../shared/serializers';
import { visivelNaVitrine } from '../produtos/produtos.repository';

/** Acesso ao banco da recomendação (as regras ficam em `recomendacoes.regras.ts`, o fluxo em `recomendacoes.service.ts`). */
export const recomendacoesRepository = {
  /**
   * Catálogo visível na vitrine (mesma regra de visibilidade: peças ATIVAS de artesãos APROVADOS), na ordem "recentes".
   * Limitado a 500 peças para a pontuação em memória ter custo previsível.
   */
  candidatas: (limite = 500) =>
    prisma.produto.findMany({
      where: visivelNaVitrine,
      include: incluirProduto,
      orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }],
      take: limite,
    }),
};

export type PecaCandidata = Awaited<ReturnType<typeof recomendacoesRepository.candidatas>>[number];
