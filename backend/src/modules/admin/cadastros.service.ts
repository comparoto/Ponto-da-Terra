import { StatusCadastroArtesao, TipoEvento } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { invalidarCatalogo } from '../../shared/cache';
import { badRequest, notFound } from '../../shared/errors';
import { notificar } from '../../shared/eventos';
import { metaPaginacao } from '../../shared/pagination';
import { cadastrosRepository, type CadastroComUsuario } from './cadastros.repository';

const cadastroResposta = (a: CadastroComUsuario) => ({
  artesaoId: a.id,
  usuarioId: a.usuario.id,
  nome: a.usuario.nome,
  email: a.usuario.email,
  cidade: a.cidade,
  estado: a.estado,
  especialidade: a.especialidade,
  biografia: a.biografia,
  statusCadastro: a.statusCadastro,
  motivoCadastro: a.motivoCadastro,
  pecasCadastradas: a._count.produtos,
  dataCadastro: a.dataCadastro,
});

export const cadastrosService = {
  async fila(status: StatusCadastroArtesao, page: number, limit: number) {
    const { total, itens } = await cadastrosRepository.fila(status, page, limit);
    return { itens: itens.map(cadastroResposta), meta: metaPaginacao(page, limit, total) };
  },

  /** Aprova ou reprova um cadastro PENDENTE e avisa o artesão (HU8). */
  async decidir(artesaoId: string, aprovar: boolean, motivo?: string) {
    const artesao = await prisma.$transaction(async tx => {
      const linha = await cadastrosRepository.travar(tx, artesaoId);
      if (!linha) throw notFound('Artesão não encontrado');
      if (linha.statusCadastro !== StatusCadastroArtesao.PENDENTE) {
        throw badRequest(`Somente cadastros pendentes podem ser decididos (situação atual: ${linha.statusCadastro})`);
      }
      const atualizado = await cadastrosRepository.decidir(
        tx,
        artesaoId,
        aprovar
          ? { statusCadastro: StatusCadastroArtesao.APROVADO, motivoCadastro: null }
          : { statusCadastro: StatusCadastroArtesao.REJEITADO, motivoCadastro: motivo ?? null },
      );
      await notificar(tx, aprovar ? TipoEvento.CADASTRO_APROVADO : TipoEvento.CADASTRO_REJEITADO, { artesaoId }, {
        mensagem: aprovar
          ? 'Seu cadastro foi aprovado! Seu perfil e suas peças aprovadas já podem aparecer na vitrine.'
          : `Seu cadastro precisa de ajustes: ${motivo}`,
        ...(motivo ? { motivo } : {}),
      });
      return atualizado;
    });
    await invalidarCatalogo();
    return cadastroResposta(artesao);
  },
};
