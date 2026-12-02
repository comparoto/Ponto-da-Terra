import { StatusCadastroArtesao, StatusUsuario } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { Db } from '../../shared/db';
import { paginar } from '../../shared/pagination';
import { incluirArtesaoComNome, incluirProduto } from '../../shared/serializers';
import type { z } from '../../shared/zod';
import { visivelNaVitrine } from '../produtos/produtos.repository';
import type { perfilBody } from './artesaos.schemas';

/** Artesãos visíveis publicamente: cadastro APROVADO pelo admin (HU8) e conta ATIVA. */
const artesaoVisivel = { statusCadastro: StatusCadastroArtesao.APROVADO, usuario: { status: StatusUsuario.ATIVO } };

/** Acesso ao banco dos artesãos (lista e perfil público, perfil do ateliê e fotos). */
export const artesaosRepository = {
  async listarVisiveis(polo: string | undefined, page: number, limit: number) {
    const where = { ...artesaoVisivel, ...(polo ? { poloRegional: { equals: polo, mode: 'insensitive' as const } } : {}) };
    const [total, itens] = await prisma.$transaction([
      prisma.artesao.count({ where }),
      prisma.artesao.findMany({ where, include: incluirArtesaoComNome, orderBy: { usuario: { nome: 'asc' } }, ...paginar(page, limit) }),
    ]);
    return { total, itens };
  },

  buscarVisivel: (id: string) => prisma.artesao.findFirst({ where: { id, ...artesaoVisivel }, include: incluirArtesaoComNome }),

  /** Peças do artesão que aparecem na vitrine, das mais novas para as mais antigas. */
  produtosVisiveis: (artesaoId: string) =>
    prisma.produto.findMany({ where: { artesaoId, ...visivelNaVitrine }, include: incluirProduto, orderBy: { criadoEm: 'desc' } }),

  buscarCompletoOuErro: (id: string) => prisma.artesao.findUniqueOrThrow({ where: { id }, include: incluirArtesaoComNome }),

  atualizarPerfil: (id: string, dados: z.infer<typeof perfilBody>) => prisma.artesao.update({ where: { id }, data: dados, include: incluirArtesaoComNome }),

  atualizarFoto: (id: string, campo: 'fotoPerfilUrl' | 'fotoAtelieUrl', url: string, db: Db = prisma) =>
    db.artesao.update({ where: { id }, data: { [campo]: url }, include: incluirArtesaoComNome }),
};
