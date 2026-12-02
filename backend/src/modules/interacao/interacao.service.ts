import { Prisma, TipoEvento } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { invalidarCatalogo } from '../../shared/cache';
import { conflict, forbidden, notFound } from '../../shared/errors';
import { notificar } from '../../shared/eventos';
import { metaPaginacao } from '../../shared/pagination';
import { interacaoRepository } from './interacao.repository';

const arredondar = (v: number | null) => Math.round((v ?? 0) * 10) / 10;

export const interacaoService = {
  /** HU17: só quem tem pedido ENTREGUE da peça avalia, uma vez por peça; recalcula as médias do produto e do artesão. */
  async avaliar(consumidorId: string, produtoId: string, nota: number, comentario?: string) {
    if (!(await interacaoRepository.compraVerificada(consumidorId, produtoId))) throw forbidden('Apenas compradores verificados podem avaliar este item');

    const resultado = await prisma.$transaction(async tx => {
      let avaliacao;
      try {
        avaliacao = await interacaoRepository.criarAvaliacao(tx, consumidorId, produtoId, nota, comentario || null);
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw conflict('Você já avaliou esta peça');
        throw e;
      }
      // Recalcula as médias do produto e do artesão
      const produto = await interacaoRepository.artesaoDoProduto(tx, produtoId);
      const [mediaProduto, mediaArtesao] = await Promise.all([
        interacaoRepository.mediaDoProduto(tx, produtoId),
        interacaoRepository.mediaDoArtesao(tx, produto.artesaoId),
      ]);
      await interacaoRepository.gravarMediaDoProduto(tx, produtoId, arredondar(mediaProduto._avg.nota));
      await interacaoRepository.gravarMediaDoArtesao(tx, produto.artesaoId, arredondar(mediaArtesao._avg.nota));
      return { avaliacao, mediaProduto: arredondar(mediaProduto._avg.nota), totalAvaliacoes: mediaProduto._count, mediaArtesao: arredondar(mediaArtesao._avg.nota) };
    });
    await invalidarCatalogo();
    return resultado;
  },

  async avaliacoesDoProduto(produtoId: string, page: number, limit: number) {
    const { total, itens, media } = await interacaoRepository.listarAvaliacoes(produtoId, page, limit);
    return {
      dados: {
        media: arredondar(media),
        total,
        // Só o primeiro nome do autor (privacidade)
        avaliacoes: itens.map(a => ({ id: a.id, nota: a.nota, comentario: a.comentario, data: a.dataAvaliacao, autor: a.consumidor.usuario.nome.split(' ')[0] })),
      },
      meta: metaPaginacao(page, limit, total),
    };
  },

  /** HU14: a dúvida fica salva e gera uma notificação no painel do artesão. */
  async enviarMensagem(consumidorId: string, nomeDoComprador: string, produtoId: string, texto: string) {
    const produto = await interacaoRepository.produtoVisivel(produtoId);
    if (!produto) throw notFound('Produto não encontrado');
    const mensagem = await prisma.$transaction(async tx => {
      const criada = await interacaoRepository.criarMensagem(tx, consumidorId, produto.artesaoId, produto.id, texto);
      await notificar(tx, TipoEvento.NOVA_MENSAGEM, { artesaoId: produto.artesaoId }, {
        mensagemId: criada.id,
        produtoId: produto.id,
        titulo: produto.titulo,
        comprador: nomeDoComprador,
        trecho: texto.slice(0, 120),
      });
      return criada;
    });
    return { id: mensagem.id, dataEnvio: mensagem.dataEnvio };
  },

  async mensagensDoArtesao(artesaoId: string, page: number, limit: number) {
    const { total, itens } = await interacaoRepository.listarMensagens(artesaoId, page, limit);
    return {
      itens: itens.map(m => ({
        id: m.id,
        mensagem: m.mensagem,
        dataEnvio: m.dataEnvio,
        produto: m.produto,
        comprador: { nome: m.consumidor.usuario.nome, email: m.consumidor.usuario.email },
      })),
      meta: metaPaginacao(page, limit, total),
    };
  },
};
