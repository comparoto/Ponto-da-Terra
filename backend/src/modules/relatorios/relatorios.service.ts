import { Prisma, StatusPedido } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { getRedis } from '../../config/redis';
import { executarGrupo, type OpcoesExecucao } from '../../shared/execucao';
import { z } from '../../shared/zod';

/**
 * Relatórios do admin (HU9) e do artesão (HU18).
 *
 * FCCPD — "processamento paralelo em relatórios": cada relatório dispara suas agregações
 * independentes AO MESMO TEMPO (modo "concorrente", o padrão), em vez de uma depois da outra.
 * O tempo total tende ao da consulta mais lenta, e não à soma de todas.
 *
 * O modo "sequencial" existe para comparação (benchmark e testes de equivalência): executa
 * exatamente as mesmas consultas, uma por vez. Veja `shared/execucao.ts` e `docs/md/RELATORIO_FCCPD_U2.md`.
 * As rotas da API usam sempre o padrão (concorrente), então o contrato HTTP não muda.
 */
const PAGOS: StatusPedido[] = [StatusPedido.PAGO, StatusPedido.EM_PRODUCAO, StatusPedido.DESPACHADO, StatusPedido.ENTREGUE];
const pagosSql = Prisma.join(PAGOS.map(s => Prisma.sql`${s}::"StatusPedido"`));
const dinheiro = (v: Prisma.Decimal | number | null | undefined) => Math.round(Number(v ?? 0) * 100) / 100;

export const BUSCAS_KEY = 'busca:termos';

const TERMO_DE_BUSCA = /^[\p{L}\p{N}][\p{L}\p{N}' -]*$/u;

/**
 * Um termo só entra no ranking de "mais buscados" se parecer uma busca de verdade: começa com letra ou número e tem só
 * letras (com acento), números, espaço, hífen e apóstrofo, de 2 a 60 caracteres e até 6 palavras. Isso barra o que não é
 * busca (trechos de SQL ou HTML, símbolos, textos enormes), para que um visitante não consiga encher de lixo o painel do
 * administrador. A busca em si continua funcionando para qualquer texto: o filtro vale só para o ranking.
 */
export function termoDeBuscaValido(termo: string): boolean {
  const t = termo.trim();
  return t.length >= 2 && t.length <= 60 && t.split(/\s+/).length <= 6 && TERMO_DE_BUSCA.test(t);
}

/** Registra o termo buscado na vitrine (para "peças mais buscadas" — HU9), se for um termo válido. Falha silenciosa. */
export function registrarBusca(termo: string) {
  const redis = getRedis();
  const normalizado = termo.trim().toLowerCase().replace(/\s+/g, ' ');
  if (redis && termoDeBuscaValido(normalizado)) void redis.zincrby(BUSCAS_KEY, 1, normalizado).catch(() => undefined);
}

export type Periodo = { de: Date; ate: Date };

/** Datas "AAAA-MM-DD" são interpretadas em UTC; a data final vale até 23:59:59.999 do dia. */
const data = (fimDoDia: boolean) =>
  z.preprocess(
    v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T${fimDoDia ? '23:59:59.999' : '00:00:00.000'}Z` : v),
    z.coerce.date({ error: fimDoDia ? 'Data final inválida' : 'Data inicial inválida' }),
  );

export const periodoQuery = z
  .object({ de: data(false).optional(), ate: data(true).optional() })
  .refine(p => !p.de || !p.ate || p.de <= p.ate, { message: 'A data inicial deve ser anterior à final', path: ['de'] });

/** Período padrão (em UTC): mês atual, ou os últimos N meses incluindo o atual. */
export function periodoPadrao(de?: Date, ate?: Date, mesesAtras?: number): Periodo {
  const fim = ate ?? new Date();
  const inicio = de ?? new Date(Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth() - (mesesAtras ? mesesAtras - 1 : 0), 1));
  return { de: inicio, ate: fim };
}

export const relatoriosService = {
  /** HU9: indicadores consolidados da plataforma no período. */
  async dashboardAdmin({ de, ate }: Periodo, opcoes: OpcoesExecucao = {}) {
    const noPeriodo = { dataPedido: { gte: de, lte: ate } };
    const pagosNoPeriodo: Prisma.PedidoWhereInput = { ...noPeriodo, status: { in: PAGOS } };
    const inicio = performance.now();

    // Oito consultas independentes entre si (7 no PostgreSQL e 1 no Redis). A consulta dos nomes dos
    // artesãos DEPENDE do resultado de `porArtesao`, por isso vem depois, fora do grupo.
    const { receita, concluidos, novosArtesaos, porArtesao, maisVendidas, porStatus, serie, termos } = await executarGrupo(
      {
        receita: () => prisma.pedido.aggregate({ where: pagosNoPeriodo, _sum: { valorTotal: true }, _count: true }),
        concluidos: () => prisma.pedido.count({ where: { ...noPeriodo, status: StatusPedido.ENTREGUE } }),
        novosArtesaos: () => prisma.artesao.count({ where: { dataCadastro: { gte: de, lte: ate } } }),
        porArtesao: () =>
          prisma.pedido.groupBy({ by: ['artesaoId'], where: pagosNoPeriodo, _sum: { valorTotal: true }, _count: { _all: true }, orderBy: [{ _sum: { valorTotal: 'desc' } }, { artesaoId: 'asc' }], take: 5 }),
        maisVendidas: () =>
          prisma.itemPedido.groupBy({ by: ['produtoId', 'tituloProduto'], where: { pedido: pagosNoPeriodo }, _sum: { quantidade: true }, orderBy: [{ _sum: { quantidade: 'desc' } }, { produtoId: 'asc' }], take: 5 }),
        porStatus: () => prisma.pedido.groupBy({ by: ['status'], where: noPeriodo, _count: { _all: true }, orderBy: { status: 'asc' } }),
        serie: () => prisma.$queryRaw<{ dia: Date; receita: number; pedidos: number }[]>`
          SELECT date_trunc('day', "dataPedido") AS dia, SUM("valorTotal")::float AS receita, COUNT(*)::int AS pedidos
          FROM "Pedido" WHERE "status" IN (${pagosSql}) AND "dataPedido" BETWEEN ${de} AND ${ate}
          GROUP BY 1 ORDER BY 1`,
        termos: () => getRedis()?.zrevrange(BUSCAS_KEY, 0, 39, 'WITHSCORES').catch(() => [] as string[]) ?? Promise.resolve([] as string[]),
      },
      opcoes,
    );

    const nomes = await prisma.artesao.findMany({ where: { id: { in: porArtesao.map(a => a.artesaoId) } }, select: { id: true, usuario: { select: { nome: true } } } });
    const nomePorId = new Map(nomes.map(n => [n.id, n.usuario.nome]));
    const termosLista: { termo: string; buscas: number }[] = [];
    // Lê mais candidatos do que mostra (40) e descarta os inválidos: assim o que já estava gravado antes do filtro
    // existir também deixa de aparecer, sem mexer nos dados.
    for (let i = 0; i < termos.length && termosLista.length < 10; i += 2) {
      if (termoDeBuscaValido(termos[i])) termosLista.push({ termo: termos[i], buscas: Number(termos[i + 1]) });
    }

    return {
      periodo: { de, ate },
      receitaBruta: dinheiro(receita._sum.valorTotal),
      pedidosPagos: receita._count,
      pedidosConcluidos: concluidos,
      novosArtesaos,
      ticketMedio: receita._count ? dinheiro(Number(receita._sum.valorTotal) / receita._count) : 0,
      artesaosMaisAtivos: porArtesao.map(a => ({ artesaoId: a.artesaoId, nome: nomePorId.get(a.artesaoId) ?? '-', receita: dinheiro(a._sum.valorTotal), pedidos: a._count._all })),
      pecasMaisVendidas: maisVendidas.map(p => ({ produtoId: p.produtoId, titulo: p.tituloProduto, quantidade: p._sum.quantidade ?? 0 })),
      termosMaisBuscados: termosLista,
      pedidosPorStatus: Object.fromEntries(porStatus.map(s => [s.status, s._count._all])),
      receitaPorDia: serie.map(s => ({ dia: s.dia, receita: dinheiro(s.receita), pedidos: s.pedidos })),
      geradoEmMs: Math.round(performance.now() - inicio),
    };
  },

  /** HU18: indicadores do artesão (faturamento mensal, mais vendidas, taxa de conclusão, pedidos por polo). */
  async indicadoresArtesao(artesaoId: string, { de, ate }: Periodo, opcoes: OpcoesExecucao = {}) {
    const noPeriodo = { artesaoId, dataPedido: { gte: de, lte: ate } };
    const pagos: Prisma.PedidoWhereInput = { ...noPeriodo, status: { in: PAGOS } };

    // Cinco consultas independentes entre si
    const { faturamento, maisVendidas, porStatus, porPolo, porMes } = await executarGrupo(
      {
        faturamento: () => prisma.pedido.aggregate({ where: pagos, _sum: { valorTotal: true }, _count: true }),
        maisVendidas: () =>
          prisma.itemPedido.groupBy({ by: ['produtoId', 'tituloProduto'], where: { pedido: pagos }, _sum: { quantidade: true }, orderBy: [{ _sum: { quantidade: 'desc' } }, { produtoId: 'asc' }], take: 5 }),
        porStatus: () => prisma.pedido.groupBy({ by: ['status'], where: noPeriodo, _count: { _all: true }, orderBy: { status: 'asc' } }),
        porPolo: () => prisma.$queryRaw<{ polo: string; pedidos: number; receita: number }[]>`
          SELECT pr."poloOrigem" AS polo, COUNT(DISTINCT p."id")::int AS pedidos, SUM(i."precoUnitario" * i."quantidade")::float AS receita
          FROM "ItemPedido" i JOIN "Pedido" p ON p."id" = i."pedidoId" JOIN "Produto" pr ON pr."id" = i."produtoId"
          WHERE p."artesaoId" = ${artesaoId} AND p."status" IN (${pagosSql}) AND p."dataPedido" BETWEEN ${de} AND ${ate}
          GROUP BY pr."poloOrigem" ORDER BY pedidos DESC, polo ASC`,
        porMes: () => prisma.$queryRaw<{ mes: Date; receita: number; pedidos: number }[]>`
          SELECT date_trunc('month', "dataPedido") AS mes, SUM("valorTotal")::float AS receita, COUNT(*)::int AS pedidos
          FROM "Pedido" WHERE "artesaoId" = ${artesaoId} AND "status" IN (${pagosSql}) AND "dataPedido" BETWEEN ${de} AND ${ate}
          GROUP BY 1 ORDER BY 1`,
      },
      opcoes,
    );

    // Série mensal com zeros nos meses sem venda (HU18 cenário 2)
    const meses: { mes: string; receita: number; pedidos: number }[] = [];
    const dadosPorMes = new Map(
      porMes.map(({ mes, receita, pedidos }) => {
        const dataMes = new Date(mes);
        const chave = `${dataMes.getUTCFullYear()}-${String(dataMes.getUTCMonth() + 1).padStart(2, '0')}`;
        return [chave, { receita, pedidos }] as const;
      }),
    );
    const cursor = new Date(Date.UTC(de.getUTCFullYear(), de.getUTCMonth(), 1));
    while (cursor <= ate) {
      const chave = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`;
      const dados = dadosPorMes.get(chave);
      meses.push({ mes: chave, receita: dinheiro(dados?.receita), pedidos: dados?.pedidos ?? 0 });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    const contagem = Object.fromEntries(porStatus.map(s => [s.status, s._count._all])) as Partial<Record<StatusPedido, number>>;
    const concluidos = contagem.ENTREGUE ?? 0;
    const validos = PAGOS.reduce((s, st) => s + (contagem[st] ?? 0), 0);
    const semVendas = faturamento._count === 0;

    return {
      periodo: { de, ate },
      faturamentoTotal: dinheiro(faturamento._sum.valorTotal),
      pedidosPagos: faturamento._count,
      pedidosConcluidos: concluidos,
      taxaConclusao: validos ? Math.round((concluidos / validos) * 1000) / 10 : 0,
      faturamentoPorMes: meses,
      pecasMaisVendidas: maisVendidas.map(p => ({ produtoId: p.produtoId, titulo: p.tituloProduto, quantidade: p._sum.quantidade ?? 0 })),
      pedidosPorPolo: porPolo.map(p => ({ polo: p.polo, pedidos: p.pedidos, receita: dinheiro(p.receita) })),
      mensagem: semVendas
        ? 'Ainda não há vendas neste período. Divulgue suas peças nas redes sociais e mantenha fotos nítidas e descrições completas para atrair compradores.'
        : null,
    };
  },
};
