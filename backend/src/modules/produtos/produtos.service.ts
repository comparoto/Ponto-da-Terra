import { StatusProduto, TipoEvento, TipoUsuario } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { comCache, invalidarCatalogo } from '../../shared/cache';
import { badRequest, conflict, forbidden, notFound } from '../../shared/errors';
import { registrarEvento } from '../../shared/eventos';
import { metaPaginacao } from '../../shared/pagination';
import { produtoGestao, produtoPublico } from '../../shared/serializers';
import type { z } from '../../shared/zod';
import type { UsuarioAutenticado } from '../../types/express';
import { registrarBusca } from '../relatorios/relatorios.service';
import { produtosRepository } from './produtos.repository';
import type { atualizarProdutoBody, criarProdutoBody, meusProdutosQuery, vitrineQuery } from './produtos.schemas';

async function validarCategoria(categoriaId?: string) {
  if (!categoriaId) return;
  if (!(await produtosRepository.categoriaExiste(categoriaId))) throw badRequest('Dados inválidos', [{ campo: 'categoriaId', mensagem: 'Categoria não encontrada' }]);
}

async function produtoDoArtesao(artesaoId: string, produtoId: string) {
  const produto = await produtosRepository.buscarDono(produtoId);
  if (!produto) throw notFound('Produto não encontrado');
  if (produto.artesaoId !== artesaoId) throw forbidden('Este produto pertence a outro artesão');
  return produto;
}

export const produtosService = {
  /** Vitrine pública com filtros combináveis (HU2), paginação (TC06) e cache (Notion). */
  async vitrine(filtros: z.infer<typeof vitrineQuery>) {
    if (filtros.busca && filtros.page === 1) registrarBusca(filtros.busca); // "peças mais buscadas" (HU9)
    const { valor, hit } = await comCache('vitrine', filtros, async () => {
      const { total, itens } = await produtosRepository.listarVitrine(filtros);
      return { itens: itens.map(produtoPublico), meta: metaPaginacao(filtros.page, filtros.limit, total) };
    });
    return { ...valor, cacheHit: hit };
  },

  async detalhePublico(id: string) {
    const produto = await produtosRepository.buscarPublico(id);
    if (!produto) throw notFound('Produto não encontrado');
    return produtoPublico(produto);
  },

  async categorias() {
    const { valor } = await comCache('categorias', {}, () => produtosRepository.categorias());
    return valor;
  },

  async doArtesao(artesaoId: string, filtros: z.infer<typeof meusProdutosQuery>) {
    const { total, itens } = await produtosRepository.listarDoArtesao(artesaoId, filtros.status, filtros.page, filtros.limit);
    return { itens: itens.map(produtoGestao), meta: metaPaginacao(filtros.page, filtros.limit, total) };
  },

  async detalheGestao(usuario: UsuarioAutenticado, id: string) {
    const produto = await produtosRepository.buscarCompleto(id);
    if (!produto) throw notFound('Produto não encontrado');
    if (usuario.tipo !== TipoUsuario.ADMIN && produto.artesaoId !== usuario.artesaoId) throw forbidden('Este produto pertence a outro artesão');
    return produtoGestao(produto);
  },

  /** HU1: toda peça nova entra como PENDENTE e só aparece na vitrine após a curadoria (HU8). */
  async criar(artesaoId: string, { estoque, ...dados }: z.infer<typeof criarProdutoBody>) {
    await validarCategoria(dados.categoriaId);
    return produtoGestao(await produtosRepository.criar(artesaoId, estoque, dados));
  },

  /** Editar dados curados devolve a peça para a fila de curadoria. */
  async atualizar(artesaoId: string, id: string, dados: z.infer<typeof atualizarProdutoBody>) {
    const atual = await produtoDoArtesao(artesaoId, id);
    await validarCategoria(dados.categoriaId);
    const produto = await produtosRepository.atualizar(id, dados);
    if (atual.status === StatusProduto.ATIVO) await invalidarCatalogo();
    return produtoGestao(produto);
  },

  /** Ajuste de estoque pelo artesão (UC "Gerenciar estoque"). Não passa por curadoria. */
  async ajustarEstoque(artesaoId: string, id: string, quantidade: number) {
    await produtoDoArtesao(artesaoId, id);
    await produtosRepository.definirEstoque(id, quantidade);
    await invalidarCatalogo();
    return produtoGestao(await produtosRepository.buscarCompletoOuErro(id));
  },

  /** Adiciona uma foto à peça; com `substituir`, ela passa a ser a única foto (troca da foto principal). */
  async adicionarImagem(artesaoId: string, id: string, url: string, substituir = false) {
    const atual = await produtoDoArtesao(artesaoId, id);
    const produto = await prisma.$transaction(async tx => {
      const atualizado = await produtosRepository.adicionarImagem(id, url, substituir, tx);
      // A fila gera a versão otimizada da foto (WebP, até 1600 px, sem EXIF)
      await registrarEvento(tx, TipoEvento.IMAGEM_ENVIADA, { url, pasta: 'produtos', alvo: { tipo: 'produto', produtoId: id } });
      return atualizado;
    });
    if (atual.status === StatusProduto.ATIVO) await invalidarCatalogo();
    return produtoGestao(produto);
  },

  async remover(usuario: UsuarioAutenticado, id: string) {
    const produto = await produtosRepository.buscarParaRemover(id);
    if (!produto) throw notFound('Produto não encontrado');
    if (usuario.tipo !== TipoUsuario.ADMIN && produto.artesaoId !== usuario.artesaoId) throw forbidden('Este produto pertence a outro artesão');
    if (produto._count.itensPedido > 0) throw conflict('Produto possui pedidos vinculados e não pode ser excluído');
    await produtosRepository.excluir(id);
    await invalidarCatalogo();
  },
};
