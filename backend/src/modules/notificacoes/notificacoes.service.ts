import { notFound } from '../../shared/errors';
import { metaPaginacao } from '../../shared/pagination';
import type { UsuarioAutenticado } from '../../types/express';
import { notificacoesRepository } from './notificacoes.repository';

export const notificacoesService = {
  async listar(usuario: UsuarioAutenticado, somenteNaoLidas: boolean, page: number, limit: number) {
    const { total, itens } = await notificacoesRepository.listar(usuario, somenteNaoLidas, page, limit);
    return { itens, meta: metaPaginacao(page, limit, total) };
  },

  async marcarTodasComoLidas(usuario: UsuarioAutenticado) {
    const { count } = await notificacoesRepository.marcarTodasComoLidas(usuario);
    return { marcadas: count };
  },

  async marcarComoLida(usuario: UsuarioAutenticado, id: string) {
    const { count } = await notificacoesRepository.marcarComoLida(usuario, id);
    if (!count) throw notFound('Notificação não encontrada');
    return notificacoesRepository.buscarOuErro(id);
  },
};
