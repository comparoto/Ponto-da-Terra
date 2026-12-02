import { type Prisma, StatusPedido } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { Db } from '../../shared/db';
import { paginar } from '../../shared/pagination';

export const incluirPedido = {
  itens: { include: { produto: { select: { imagensUrls: true } } } },
  entrega: { include: { endereco: true } },
  historico: { orderBy: { criadoEm: 'asc' } },
  compra: { select: { codigo: true, pagamento: { select: { metodo: true, status: true, parcelas: true } } } },
  artesao: { select: { id: true, cidade: true, estado: true, usuario: { select: { nome: true, email: true } } } },
  consumidor: { select: { id: true, usuario: { select: { nome: true, email: true } } } },
  intervencoes: { orderBy: { criadoEm: 'asc' } },
} satisfies Prisma.PedidoInclude;

export type PedidoCompleto = Prisma.PedidoGetPayload<{ include: typeof incluirPedido }>;

/** Acesso ao banco dos pedidos (HU6, HU10, HU13). A mudança de status trava a linha do pedido (FOR UPDATE) dentro da transação do service. */
export const pedidosRepository = {
  /** Pedidos que casam com `where`, do mais recente para o mais antigo, com o total (mesma transação). */
  async listar(where: Prisma.PedidoWhereInput, page: number, limit: number) {
    const [total, itens] = await prisma.$transaction([
      prisma.pedido.count({ where }),
      prisma.pedido.findMany({ where, include: incluirPedido, orderBy: { dataPedido: 'desc' }, ...paginar(page, limit) }),
    ]);
    return { total, itens };
  },

  buscarCompleto: (id: string) => prisma.pedido.findUnique({ where: { id }, include: incluirPedido }),

  buscarCompletoOuErro: (id: string) => prisma.pedido.findUniqueOrThrow({ where: { id }, include: incluirPedido }),

  /** Ids (entre os informados) das peças que o comprador já avaliou. */
  produtosAvaliados: async (consumidorId: string, produtoIds: string[]) =>
    (await prisma.avaliacao.findMany({ where: { consumidorId, produtoId: { in: produtoIds } }, select: { produtoId: true } })).map(a => a.produtoId),

  /** Trava a linha do pedido e devolve o necessário para a transição do ARTESÃO. */
  async travarParaArtesao(db: Db, id: string) {
    const [linha] = await db.$queryRaw<{ artesaoId: string; status: StatusPedido; consumidorId: string }[]>`
      SELECT "artesaoId", "status", "consumidorId" FROM "Pedido" WHERE "id" = ${id} FOR UPDATE`;
    return linha;
  },

  /** Trava a linha do pedido e devolve o necessário para a confirmação de recebimento do COMPRADOR. */
  async travarParaComprador(db: Db, id: string) {
    const [linha] = await db.$queryRaw<{ consumidorId: string; status: StatusPedido; artesaoId: string }[]>`
      SELECT "consumidorId", "status", "artesaoId" FROM "Pedido" WHERE "id" = ${id} FOR UPDATE`;
    return linha;
  },

  /** Muda o status e registra a etapa no histórico (autor opcional). */
  mudarStatus: (db: Db, id: string, status: StatusPedido, autorId?: string) =>
    db.pedido.update({ where: { id }, data: { status, historico: { create: autorId ? { status, autorId } : { status } } } }),

  registrarPostagem: (db: Db, pedidoId: string, codigoRastreio: string) =>
    db.entrega.update({ where: { pedidoId }, data: { codigoRastreio, dataPostagem: new Date() } }),

  /** Usuário (login) dono do comprador, para endereçar a notificação. */
  usuarioDoConsumidor: (db: Db, consumidorId: string) => db.consumidor.findUniqueOrThrow({ where: { id: consumidorId }, select: { usuarioId: true } }),

  existe: async (id: string) => Boolean(await prisma.pedido.findUnique({ where: { id }, select: { id: true } })),

  criarIntervencao: (pedidoId: string, adminId: string, nota: string) => prisma.intervencaoPedido.create({ data: { pedidoId, adminId, nota } }),
};
