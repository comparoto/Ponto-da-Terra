import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import type { z } from '../../shared/zod';
import type { atualizarMeBody } from './auth.schemas';

export const selecaoPerfil = {
  id: true,
  nome: true,
  email: true,
  telefone: true,
  tipo: true,
  status: true,
  tokenVersion: true,
  dataCadastro: true,
  termosAceitosEm: true,
  consumidor: { select: { id: true } },
  artesao: { select: { id: true, statusCadastro: true, motivoCadastro: true } },
} satisfies Prisma.UsuarioSelect;

export type UsuarioSelecionado = Prisma.UsuarioGetPayload<{ select: typeof selecaoPerfil }>;

const selecaoLogin = { ...selecaoPerfil, senhaHash: true, motivoSuspensao: true } satisfies Prisma.UsuarioSelect;

/** Acesso ao banco da autenticação: contas, sessões (tokenVersion) e tokens de redefinição de senha. */
export const authRepository = {
  emailExiste: async (email: string) => Boolean(await prisma.usuario.findUnique({ where: { email }, select: { id: true } })),

  criarUsuario: (data: Prisma.UsuarioCreateInput) => prisma.usuario.create({ data, select: selecaoPerfil }),

  /** Conta com o hash da senha, para conferir o login. */
  buscarParaLogin: (email: string) => prisma.usuario.findUnique({ where: { email }, select: selecaoLogin }),

  /** Registra (ou renova) o aceite dos Termos feito na tela de login. */
  registrarAceiteDosTermos: (id: string) => prisma.usuario.update({ where: { id }, data: { termosAceitosEm: new Date() }, select: selecaoLogin }),

  /** tokenVersion++ invalida de imediato todos os tokens já emitidos para a conta. */
  invalidarSessoes: (id: string) => prisma.usuario.update({ where: { id }, data: { tokenVersion: { increment: 1 } } }),

  buscarPerfil: (id: string) => prisma.usuario.findUnique({ where: { id }, select: selecaoPerfil }),

  atualizar: (id: string, dados: z.infer<typeof atualizarMeBody>) => prisma.usuario.update({ where: { id }, data: dados, select: selecaoPerfil }),

  buscarSenhaHash: (id: string) => prisma.usuario.findUnique({ where: { id }, select: { senhaHash: true } }),

  /** Troca a senha e invalida as outras sessões (tokenVersion++). */
  trocarSenha: (id: string, senhaHash: string) =>
    prisma.usuario.update({ where: { id }, data: { senhaHash, tokenVersion: { increment: 1 } }, select: selecaoPerfil }),

  /** Mesma troca, sem devolver o perfil (usada na redefinição por link). */
  redefinirSenha: (id: string, senhaHash: string) => prisma.usuario.update({ where: { id }, data: { senhaHash, tokenVersion: { increment: 1 } } }),

  buscarParaRedefinicao: (email: string) => prisma.usuario.findUnique({ where: { email }, select: { id: true, nome: true, email: true, status: true } }),

  /** Um pedido novo anula os links anteriores ainda não usados, e grava o novo, na mesma transação. */
  criarTokenDeRedefinicao: (usuarioId: string, tokenHash: string, expiraEm: Date) =>
    prisma.$transaction([
      prisma.tokenRedefinicaoSenha.updateMany({ where: { usuarioId, usadoEm: null }, data: { usadoEm: new Date() } }),
      prisma.tokenRedefinicaoSenha.create({ data: { usuarioId, tokenHash, expiraEm } }),
    ]),

  buscarTokenDeRedefinicao: (tokenHash: string) => prisma.tokenRedefinicaoSenha.findUnique({ where: { tokenHash } }),

  /** Marca o token como usado só se ninguém usou antes (dois cliques ao mesmo tempo não redefinem duas vezes). */
  usarTokenDeRedefinicao: (id: string) => prisma.tokenRedefinicaoSenha.updateMany({ where: { id, usadoEm: null }, data: { usadoEm: new Date() } }),

  /** Dados para decidir se a conta pode ser excluída (não pode ter pedidos vinculados). */
  buscarParaExcluir: (id: string) =>
    prisma.usuario.findUnique({
      where: { id },
      select: {
        tipo: true,
        consumidor: { select: { _count: { select: { pedidos: true, compras: true } } } },
        artesao: { select: { id: true, _count: { select: { pedidos: true, itensVendidos: true } } } },
      },
    }),

  excluir: (id: string) => prisma.usuario.delete({ where: { id } }),
};
