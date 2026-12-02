import { StatusPedido } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { Db } from '../../shared/db';
import { paginar } from '../../shared/pagination';
import { visivelNaVitrine } from '../produtos/produtos.repository';

/** Acesso ao banco das avaliações (HU17) e das mensagens ao produtor (HU14). */
export const interacaoRepository = {
  // ───────────── Avaliações ─────────────

  /** Existe um pedido ENTREGUE deste comprador com a peça? (só quem recebeu pode avaliar) */
  compraVerificada: (consumidorId: string, produtoId: string) =>
    prisma.itemPedido.findFirst({ where: { produtoId, pedido: { consumidorId, status: StatusPedido.ENTREGUE } }, select: { id: true } }),

  criarAvaliacao: (db: Db, consumidorId: string, produtoId: string, nota: number, comentario: string | null) =>
    db.avaliacao.create({ data: { consumidorId, produtoId, nota, comentario } }),

  artesaoDoProduto: (db: Db, produtoId: string) => db.produto.findUniqueOrThrow({ where: { id: produtoId }, select: { artesaoId: true } }),

  mediaDoProduto: (db: Db, produtoId: string) => db.avaliacao.aggregate({ where: { produtoId }, _avg: { nota: true }, _count: true }),

  mediaDoArtesao: (db: Db, artesaoId: string) => db.avaliacao.aggregate({ where: { produto: { artesaoId } }, _avg: { nota: true } }),

  gravarMediaDoProduto: (db: Db, produtoId: string, media: number) => db.produto.update({ where: { id: produtoId }, data: { avaliacaoMedia: media } }),

  gravarMediaDoArtesao: (db: Db, artesaoId: string, media: number) => db.artesao.update({ where: { id: artesaoId }, data: { avaliacaoMedia: media } }),

  /** Avaliações públicas de uma peça, total e média, na mesma transação. */
  async listarAvaliacoes(produtoId: string, page: number, limit: number) {
    const where = { produtoId };
    const [total, itens, media] = await prisma.$transaction([
      prisma.avaliacao.count({ where }),
      prisma.avaliacao.findMany({
        where,
        orderBy: { dataAvaliacao: 'desc' },
        select: { id: true, nota: true, comentario: true, dataAvaliacao: true, consumidor: { select: { usuario: { select: { nome: true } } } } },
        ...paginar(page, limit),
      }),
      prisma.avaliacao.aggregate({ where, _avg: { nota: true } }),
    ]);
    return { total, itens, media: media._avg.nota };
  },

  // ───────────── Mensagens ─────────────

  produtoVisivel: (id: string) => prisma.produto.findFirst({ where: { id, ...visivelNaVitrine }, select: { id: true, titulo: true, artesaoId: true } }),

  criarMensagem: (db: Db, consumidorId: string, artesaoId: string, produtoId: string, mensagem: string) =>
    db.mensagemContato.create({ data: { consumidorId, artesaoId, produtoId, mensagem } }),

  async listarMensagens(artesaoId: string, page: number, limit: number) {
    const where = { artesaoId };
    const [total, itens] = await prisma.$transaction([
      prisma.mensagemContato.count({ where }),
      prisma.mensagemContato.findMany({
        where,
        orderBy: { dataEnvio: 'desc' },
        include: { produto: { select: { id: true, titulo: true } }, consumidor: { select: { usuario: { select: { nome: true, email: true } } } } },
        ...paginar(page, limit),
      }),
    ]);
    return { total, itens };
  },
};
