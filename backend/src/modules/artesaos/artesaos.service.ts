import { TipoEvento } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { comCache, invalidarCatalogo } from '../../shared/cache';
import { notFound } from '../../shared/errors';
import { registrarEvento } from '../../shared/eventos';
import { metaPaginacao } from '../../shared/pagination';
import { artesaoPublico, produtoPublico } from '../../shared/serializers';
import type { z } from '../../shared/zod';
import { artesaosRepository } from './artesaos.repository';
import type { listaQuery, perfilBody } from './artesaos.schemas';

export const artesaosService = {
  async listar(q: z.infer<typeof listaQuery>) {
    const { valor, hit } = await comCache('artesaos', q, async () => {
      const { total, itens } = await artesaosRepository.listarVisiveis(q.polo, q.page, q.limit);
      return { itens: itens.map(artesaoPublico), meta: metaPaginacao(q.page, q.limit, total) };
    });
    return { ...valor, cacheHit: hit };
  },

  /** Perfil público com as peças ativas (HU3 / TC11). */
  async perfilPublico(id: string) {
    const { valor, hit } = await comCache('artesao', { id }, async () => {
      const artesao = await artesaosRepository.buscarVisivel(id);
      if (!artesao) return null;
      const produtos = await artesaosRepository.produtosVisiveis(id);
      return { ...artesaoPublico(artesao), produtos: produtos.map(produtoPublico) };
    });
    if (!valor) throw notFound('Artesão não encontrado');
    return { perfil: valor, cacheHit: hit };
  },

  async meuPerfil(artesaoId: string) {
    const artesao = await artesaosRepository.buscarCompletoOuErro(artesaoId);
    return { ...artesaoPublico(artesao), cepOrigem: artesao.cepOrigem };
  },

  async atualizarPerfil(artesaoId: string, dados: z.infer<typeof perfilBody>) {
    const artesao = await artesaosRepository.atualizarPerfil(artesaoId, dados);
    await invalidarCatalogo(); // a página pública e a vitrine exibem dados do artesão
    return { ...artesaoPublico(artesao), cepOrigem: artesao.cepOrigem };
  },

  /** Registra a foto já enviada (`url`) no perfil e pede à fila a versão otimizada. */
  async salvarFoto(artesaoId: string, url: string, tipo: 'perfil' | 'atelie') {
    const campo = tipo === 'atelie' ? 'fotoAtelieUrl' : 'fotoPerfilUrl';
    const artesao = await prisma.$transaction(async tx => {
      const atualizado = await artesaosRepository.atualizarFoto(artesaoId, campo, url, tx);
      // A fila gera a versão otimizada da foto (WebP, até 1600 px, sem EXIF)
      await registrarEvento(tx, TipoEvento.IMAGEM_ENVIADA, { url, pasta: 'artesaos', alvo: { tipo: 'artesao', artesaoId, campo } });
      return atualizado;
    });
    await invalidarCatalogo();
    return artesaoPublico(artesao);
  },
};
