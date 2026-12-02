import { type Prisma, StatusCompra, StatusPagamento, StatusPedido } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { Db } from '../../shared/db';
import { visivelNaVitrine } from '../produtos/produtos.repository';

export const incluirCompra = {
  pagamento: true,
  endereco: true,
  pedidos: {
    include: {
      artesao: { select: { id: true, usuario: { select: { nome: true } } } },
      itens: true,
    },
    orderBy: { dataPedido: 'asc' },
  },
} satisfies Prisma.CompraInclude;

export type CompraCompleta = Prisma.CompraGetPayload<{ include: typeof incluirCompra }>;

/**
 * Acesso ao banco do checkout e dos pagamentos.
 *
 * Os métodos com `db` rodam dentro da transação aberta pelo service (`prisma.$transaction`). A ordem das travas
 * (compra primeiro, depois estoque por id) e as instruções SQL são as mesmas de antes da separação em camadas:
 * mexer nelas afeta a segurança do estoque (ver ADR-002 e ADR-004).
 */
export const comprasRepository = {
  // ───────────── Checkout ─────────────

  /** Peças visíveis na vitrine entre os `ids`, com o necessário para preço e pedido. */
  buscarProdutosVendaveis: (db: Db, ids: string[]) =>
    db.produto.findMany({ where: { id: { in: ids }, ...visivelNaVitrine }, select: { id: true, titulo: true, preco: true, artesaoId: true } }),

  /**
   * Reserva ATÔMICA: só abate se ainda houver a quantidade pedida. Devolve quantas linhas foram afetadas (0 = esgotou).
   * O banco serializa os UPDATEs na mesma linha; o CHECK (quantidadeDisponivel >= 0) é a segunda barreira.
   */
  reservarEstoque: (db: Db, produtoId: string, quantidade: number) =>
    db.$executeRaw`
      UPDATE "Estoque" SET "quantidadeDisponivel" = "quantidadeDisponivel" - ${quantidade}, "versao" = "versao" + 1
      WHERE "produtoId" = ${produtoId} AND "quantidadeDisponivel" >= ${quantidade}`,

  devolverEstoque: (db: Db, produtoId: string, quantidade: number) =>
    db.$executeRaw`UPDATE "Estoque" SET "quantidadeDisponivel" = "quantidadeDisponivel" + ${quantidade}, "versao" = "versao" + 1 WHERE "produtoId" = ${produtoId}`,

  criarEndereco: (db: Db, data: Prisma.EnderecoUncheckedCreateInput) => db.endereco.create({ data }),

  criarCompra: (db: Db, data: Prisma.CompraCreateInput) => db.compra.create({ data, include: incluirCompra }),

  // ───────────── Consultas ─────────────

  buscarPorCodigo: (codigo: string) => prisma.compra.findUnique({ where: { codigo }, include: incluirCompra }),

  buscarComPagamento: (codigo: string) => prisma.compra.findUnique({ where: { codigo }, include: { pagamento: true } }),

  buscarPagamentoPorCodigo: (codigoTransacao: string) => prisma.pagamento.findUnique({ where: { codigoTransacao }, select: { compraId: true } }),

  buscarBoleto: (codigoTransacao: string) =>
    prisma.pagamento.findUnique({
      where: { codigoTransacao },
      include: { compra: { select: { codigo: true, valorTotal: true, consumidor: { select: { usuario: { select: { nome: true } } } } } } },
    }),

  // ───────────── Travas ─────────────

  /** Trava a compra (FOR UPDATE) e devolve a situação. Todas as operações de pagamento travam a compra primeiro. */
  async travarCompra(db: Db, compraId: string) {
    const [linha] = await db.$queryRaw<{ status: StatusCompra }[]>`SELECT "status" FROM "Compra" WHERE "id" = ${compraId} FOR UPDATE`;
    return linha;
  },

  /** Compras com reserva vencida, mais antigas primeiro. */
  compraIdsVencidas: (lote: number) =>
    prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Compra"
      WHERE "status" = 'AGUARDANDO_PAGAMENTO' AND "reservaExpiraEm" < NOW()
      ORDER BY "reservaExpiraEm" LIMIT ${lote}`,

  /** Trava a compra sem esperar (SKIP LOCKED): vários workers em paralelo não processam a mesma compra duas vezes. */
  async travarCompraSemEsperar(db: Db, compraId: string) {
    const [livre] = await db.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Compra" WHERE "id" = ${compraId} FOR UPDATE SKIP LOCKED`;
    return livre;
  },

  // ───────────── Pagamento ─────────────

  criarPagamento: (db: Db, data: Prisma.PagamentoUncheckedCreateInput) => db.pagamento.create({ data }),

  /** A reserva do estoque passa a durar até o vencimento do PIX/boleto. */
  atualizarReservaDaCompra: (db: Db, compraId: string, reservaExpiraEm: Date) => db.compra.update({ where: { id: compraId }, data: { reservaExpiraEm } }),

  /** Aprova o pagamento só se ainda estiver PENDENTE e dentro do prazo (idempotência do webhook). Devolve quantos foram afetados. */
  aprovarPagamentoPendente: (db: Db, codigoTransacao: string) =>
    db.pagamento.updateMany({
      where: { codigoTransacao, status: StatusPagamento.PENDENTE, expiraEm: { gt: new Date() } },
      data: { status: StatusPagamento.APROVADO, dataProcessamento: new Date() },
    }),

  statusDoPagamento: (db: Db, codigoTransacao: string) => db.pagamento.findUniqueOrThrow({ where: { codigoTransacao }, select: { status: true } }),

  expirarPagamentosPendentes: (db: Db, compraId: string) =>
    db.pagamento.updateMany({ where: { compraId, status: StatusPagamento.PENDENTE }, data: { status: StatusPagamento.EXPIRADO, dataProcessamento: new Date() } }),

  // ───────────── Confirmar e cancelar a compra ─────────────

  /** Condicional: só age se a compra ainda estiver aguardando pagamento. Devolve quantas foram afetadas. */
  marcarCompraPaga: (db: Db, compraId: string) =>
    db.compra.updateMany({ where: { id: compraId, status: StatusCompra.AGUARDANDO_PAGAMENTO }, data: { status: StatusCompra.PAGA } }),

  marcarCompraCancelada: (db: Db, compraId: string) =>
    db.compra.updateMany({ where: { id: compraId, status: StatusCompra.AGUARDANDO_PAGAMENTO }, data: { status: StatusCompra.CANCELADA } }),

  compraParaConfirmar: (db: Db, compraId: string) =>
    db.compra.findUniqueOrThrow({
      where: { id: compraId },
      select: { codigo: true, consumidor: { select: { usuarioId: true } }, pedidos: { select: { id: true, artesaoId: true, valorTotal: true } } },
    }),

  compraParaCancelar: (db: Db, compraId: string) =>
    db.compra.findUniqueOrThrow({
      where: { id: compraId },
      select: { codigo: true, consumidor: { select: { usuarioId: true } }, pedidos: { select: { id: true, itens: { select: { produtoId: true, quantidade: true } } } } },
    }),

  marcarPedidoPago: (db: Db, pedidoId: string) =>
    db.pedido.update({ where: { id: pedidoId }, data: { status: StatusPedido.PAGO, historico: { create: { status: StatusPedido.PAGO } } } }),

  marcarPedidoCancelado: (db: Db, pedidoId: string) =>
    db.pedido.update({ where: { id: pedidoId }, data: { status: StatusPedido.CANCELADO, historico: { create: { status: StatusPedido.CANCELADO } } } }),
};
