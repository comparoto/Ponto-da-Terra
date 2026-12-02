import { StatusCadastroArtesao, StatusUsuario, TipoUsuario } from '@prisma/client';
import { paginacaoQuery } from '../../shared/pagination';
import { z } from '../../shared/zod';

export const idParam = z.object({ id: z.string().uuid('Identificador inválido') });

export const usuariosQuery = z.object({
  ...paginacaoQuery,
  tipo: z.nativeEnum(TipoUsuario).optional(),
  status: z.nativeEnum(StatusUsuario).optional(),
  busca: z.string().trim().max(100).optional(),
});

export const suspenderBody = z
  .object({ motivo: z.string({ error: 'Informe o motivo da suspensão' }).trim().min(10, 'Descreva o motivo formal da suspensão (mínimo de 10 caracteres)').max(1000) })
  .openapi('SuspenderUsuario');

export const inativarBody = z.object({ motivo: z.string().trim().max(1000).optional() }).openapi('InativarUsuario');

export const cadastrosQuery = z.object({ ...paginacaoQuery, status: z.nativeEnum(StatusCadastroArtesao).default(StatusCadastroArtesao.PENDENTE) });

export const reprovarCadastroBody = z
  .object({ motivo: z.string({ error: 'Informe o motivo' }).trim().min(10, 'Descreva o motivo (mínimo de 10 caracteres)').max(1000) })
  .openapi('ReprovarCadastroArtesao');
