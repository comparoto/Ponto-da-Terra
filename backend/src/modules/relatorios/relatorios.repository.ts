import { Prisma, StatusPedido } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { getRedis } from '../../config/redis';

/** Pedidos que contam como vendidos (já pagos). */
export const PAGOS: StatusPedido[] = [StatusPedido.PAGO, StatusPedido.EM_PRODUCAO, StatusPedido.DESPACHADO, StatusPedido.ENTREGUE];
const pagosSql = Prisma.join(PAGOS.map(s => Prisma.sql`${s}::"StatusPedido"`));

/** Chave do Redis com o ranking de termos buscados na vitrine. */
export const BUSCAS_KEY = 'busca:termos';

/**
 * Consultas dos relatórios do admin (HU9) e do artesão (HU18). Cada método é UMA consulta independente: o service as
 * dispara juntas (modo concorrente) ou uma por vez (modo sequencial, para comparação) — ver `shared/execucao.ts`.
 */
export const relatoriosRepository = {
  // ───────────── Admin ─────────────

  receita: (pagosNoPeriodo: Prisma.PedidoWhereInput) => prisma.pedido.aggregate({ where: pagosNoPeriodo, _sum: { valorTotal: true }, _count: true }),

  contarPedidos: (where: Prisma.PedidoWhereInput) => prisma.pedido.count({ where }),

  contarNovosArtesaos: (de: Date, ate: Date) => prisma.artesao.count({ where: { dataCadastro: { gte: de, lte: ate } } }),

  artesaosMaisAtivos: (pagosNoPeriodo: Prisma.PedidoWhereInput) =>
    prisma.pedido.groupBy({
      by: ['artesaoId'],
      where: pagosNoPeriodo,
      _sum: { valorTotal: true },
      _count: { _all: true },
      orderBy: [{ _sum: { valorTotal: 'desc' } }, { artesaoId: 'asc' }],
      take: 5,
    }),

  pecasMaisVendidas: (pedidosPagos: Prisma.PedidoWhereInput) =>
    prisma.itemPedido.groupBy({
      by: ['produtoId', 'tituloProduto'],
      where: { pedido: pedidosPagos },
      _sum: { quantidade: true },
      orderBy: [{ _sum: { quantidade: 'desc' } }, { produtoId: 'asc' }],
      take: 5,
    }),

  pedidosPorStatus: (where: Prisma.PedidoWhereInput) => prisma.pedido.groupBy({ by: ['status'], where, _count: { _all: true }, orderBy: { status: 'asc' } }),

  receitaPorDia: (de: Date, ate: Date) =>
    prisma.$queryRaw<{ dia: Date; receita: number; pedidos: number }[]>`
      SELECT date_trunc('day', "dataPedido") AS dia, SUM("valorTotal")::float AS receita, COUNT(*)::int AS pedidos
      FROM "Pedido" WHERE "status" IN (${pagosSql}) AND "dataPedido" BETWEEN ${de} AND ${ate}
      GROUP BY 1 ORDER BY 1`,

  /** Candidatos do ranking de termos buscados, do mais ao menos buscado (termo e pontuação alternados). */
  termosMaisBuscados: (quantidade: number) =>
    getRedis()?.zrevrange(BUSCAS_KEY, 0, quantidade - 1, 'WITHSCORES').catch(() => [] as string[]) ?? Promise.resolve([] as string[]),

  /** Soma uma busca ao termo (falha silenciosa: o ranking não pode derrubar a vitrine). */
  registrarBusca(termo: string) {
    const redis = getRedis();
    if (redis) void redis.zincrby(BUSCAS_KEY, 1, termo).catch(() => undefined);
  },

  nomesDosArtesaos: (ids: string[]) => prisma.artesao.findMany({ where: { id: { in: ids } }, select: { id: true, usuario: { select: { nome: true } } } }),

  // ───────────── Artesão ─────────────

  pedidosPorPolo: (artesaoId: string, de: Date, ate: Date) =>
    prisma.$queryRaw<{ polo: string; pedidos: number; receita: number }[]>`
      SELECT pr."poloOrigem" AS polo, COUNT(DISTINCT p."id")::int AS pedidos, SUM(i."precoUnitario" * i."quantidade")::float AS receita
      FROM "ItemPedido" i JOIN "Pedido" p ON p."id" = i."pedidoId" JOIN "Produto" pr ON pr."id" = i."produtoId"
      WHERE p."artesaoId" = ${artesaoId} AND p."status" IN (${pagosSql}) AND p."dataPedido" BETWEEN ${de} AND ${ate}
      GROUP BY pr."poloOrigem" ORDER BY pedidos DESC, polo ASC`,

  faturamentoPorMes: (artesaoId: string, de: Date, ate: Date) =>
    prisma.$queryRaw<{ mes: Date; receita: number; pedidos: number }[]>`
      SELECT date_trunc('month', "dataPedido") AS mes, SUM("valorTotal")::float AS receita, COUNT(*)::int AS pedidos
      FROM "Pedido" WHERE "artesaoId" = ${artesaoId} AND "status" IN (${pagosSql}) AND "dataPedido" BETWEEN ${de} AND ${ate}
      GROUP BY 1 ORDER BY 1`,
};
