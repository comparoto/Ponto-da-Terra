import { Prisma, StatusCadastroArtesao, StatusProduto, StatusUsuario } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { Db } from '../../shared/db';
import { paginar } from '../../shared/pagination';
import { incluirProduto } from '../../shared/serializers';
import type { z } from '../../shared/zod';
import type { atualizarProdutoBody, criarProdutoBody, vitrineQuery } from './produtos.schemas';

const insensivel = (valor: string) => ({ equals: valor, mode: Prisma.QueryMode.insensitive });
const contem = (valor: string) => ({ contains: valor, mode: Prisma.QueryMode.insensitive });

/** Regra de visibilidade da vitrine (HU8/HU16): só peças ATIVAS de artesãos APROVADOS e com conta ATIVA. */
export const visivelNaVitrine: Prisma.ProdutoWhereInput = {
  status: StatusProduto.ATIVO,
  artesao: { statusCadastro: StatusCadastroArtesao.APROVADO, usuario: { status: StatusUsuario.ATIVO } },
};

type Filtros = z.infer<typeof vitrineQuery>;

const ORDEM: Record<Filtros['ordenacao'], Prisma.ProdutoOrderByWithRelationInput[]> = {
  recentes: [{ criadoEm: 'desc' }, { id: 'asc' }],
  'preco-asc': [{ preco: 'asc' }, { id: 'asc' }],
  'preco-desc': [{ preco: 'desc' }, { id: 'asc' }],
  nome: [{ titulo: 'asc' }, { id: 'asc' }],
};

/** Acesso ao banco dos produtos. As regras de negócio (permissões, cache, curadoria) ficam em `produtos.service.ts`. */
export const produtosRepository = {
  categoriaExiste: async (id: string) => Boolean(await prisma.categoriaProduto.findUnique({ where: { id }, select: { id: true } })),

  categorias: () => prisma.categoriaProduto.findMany({ orderBy: { nome: 'asc' }, select: { id: true, nome: true } }),

  /** Vitrine pública com filtros combináveis (HU2) e paginação (TC06): total e a página pedida, na mesma transação. */
  async listarVitrine(filtros: Filtros) {
    const where: Prisma.ProdutoWhereInput = {
      ...visivelNaVitrine,
      ...(filtros.categoria && filtros.categoria !== 'Todas' ? { categoria: { nome: insensivel(filtros.categoria) } } : {}),
      ...(filtros.tecnica ? { tecnica: insensivel(filtros.tecnica) } : {}),
      ...(filtros.polo ? { poloOrigem: insensivel(filtros.polo) } : {}),
      ...(filtros.artesaoId ? { artesaoId: filtros.artesaoId } : {}),
      ...(filtros.precoMin !== undefined || filtros.precoMax !== undefined ? { preco: { gte: filtros.precoMin, lte: filtros.precoMax } } : {}),
      ...(filtros.busca
        ? {
            OR: [
              { titulo: contem(filtros.busca) },
              { descricao: contem(filtros.busca) },
              { tecnica: contem(filtros.busca) },
              { poloOrigem: contem(filtros.busca) },
              { artesao: { cidade: contem(filtros.busca) } },
              { artesao: { usuario: { nome: contem(filtros.busca) } } },
            ],
          }
        : {}),
    };
    const [total, itens] = await prisma.$transaction([
      prisma.produto.count({ where }),
      prisma.produto.findMany({ where, include: incluirProduto, orderBy: ORDEM[filtros.ordenacao], ...paginar(filtros.page, filtros.limit) }),
    ]);
    return { total, itens };
  },

  buscarPublico: (id: string) => prisma.produto.findFirst({ where: { id, ...visivelNaVitrine }, include: incluirProduto }),

  /** Dados mínimos para conferir o dono da peça. */
  buscarDono: (id: string) => prisma.produto.findUnique({ where: { id }, select: { id: true, artesaoId: true, status: true } }),

  buscarCompleto: (id: string) => prisma.produto.findUnique({ where: { id }, include: incluirProduto }),

  buscarCompletoOuErro: (id: string) => prisma.produto.findUniqueOrThrow({ where: { id }, include: incluirProduto }),

  /** Dono e quantidade de pedidos vinculados (uma peça com pedidos não pode ser removida). */
  buscarParaRemover: (id: string) => prisma.produto.findUnique({ where: { id }, select: { artesaoId: true, _count: { select: { itensPedido: true } } } }),

  async listarDoArtesao(artesaoId: string, status: StatusProduto | undefined, page: number, limit: number) {
    const where: Prisma.ProdutoWhereInput = { artesaoId, ...(status ? { status } : {}) };
    const [total, itens] = await prisma.$transaction([
      prisma.produto.count({ where }),
      prisma.produto.findMany({ where, include: incluirProduto, orderBy: { criadoEm: 'desc' }, ...paginar(page, limit) }),
    ]);
    return { total, itens };
  },

  criar: (artesaoId: string, estoque: number, dados: Omit<z.infer<typeof criarProdutoBody>, 'estoque'>) =>
    prisma.produto.create({
      data: { ...dados, artesaoId, status: StatusProduto.PENDENTE, estoque: { create: { quantidadeDisponivel: estoque } } },
      include: incluirProduto,
    }),

  /** Editar dados curados devolve a peça para a fila de curadoria. */
  atualizar: (id: string, dados: z.infer<typeof atualizarProdutoBody>) =>
    prisma.produto.update({ where: { id }, data: { ...dados, status: StatusProduto.PENDENTE, justificativaCuradoria: null }, include: incluirProduto }),

  definirEstoque: (id: string, quantidade: number) =>
    prisma.estoque.upsert({
      where: { produtoId: id },
      create: { produtoId: id, quantidadeDisponivel: quantidade },
      update: { quantidadeDisponivel: quantidade, versao: { increment: 1 } },
    }),

  /** Fotos fazem parte da curadoria (TC04: "falta nitidez nas fotos"), então a peça volta para PENDENTE. */
  adicionarImagem: (id: string, url: string, substituir: boolean, db: Db = prisma) =>
    db.produto.update({
      where: { id },
      data: { imagensUrls: substituir ? { set: [url] } : { push: url }, status: StatusProduto.PENDENTE, justificativaCuradoria: null },
      include: incluirProduto,
    }),

  excluir: (id: string) => prisma.produto.delete({ where: { id } }),
};
