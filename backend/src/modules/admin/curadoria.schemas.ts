import { StatusProduto } from '@prisma/client';
import { paginacaoQuery } from '../../shared/pagination';
import { z } from '../../shared/zod';

export const idParam = z.object({ id: z.string().uuid('Identificador inválido') });

export const filaQuery = z.object({ ...paginacaoQuery, status: z.nativeEnum(StatusProduto).default(StatusProduto.PENDENTE) });

export const reprovarBody = z
  .object({
    justificativa: z
      .string({ error: 'Informe o motivo da reprovação' })
      .trim()
      .min(10, 'Descreva o motivo da reprovação (mínimo de 10 caracteres)')
      .max(1000)
      .openapi({ example: 'Falta nitidez nas fotos' }),
  })
  .openapi('ReprovarProduto');
