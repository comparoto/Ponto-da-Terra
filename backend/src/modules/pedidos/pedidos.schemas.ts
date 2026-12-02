import { StatusPedido } from '@prisma/client';
import { paginacaoQuery } from '../../shared/pagination';
import { z } from '../../shared/zod';

export const idParam = z.object({ id: z.string().uuid('Identificador inválido') });
export const listaQuery = z.object(paginacaoQuery);
export const artesaoQuery = z.object({ ...paginacaoQuery, status: z.nativeEnum(StatusPedido).optional() });
export const adminQuery = z.object({
  ...paginacaoQuery,
  filtro: z.enum(['AGUARDANDO_PAGAMENTO', 'AGUARDANDO_ENVIO', 'DESPACHADO', 'ENTREGUE', 'CANCELADO', 'ATRASADO']).optional(),
});
export const statusBody = z
  .object({
    status: z.enum([StatusPedido.EM_PRODUCAO, StatusPedido.DESPACHADO, StatusPedido.ENTREGUE]),
    codigoRastreio: z.string().trim().max(40).optional().openapi({ example: 'AA123456789BR' }),
  })
  .openapi('AtualizarStatusPedido');
export const intervencaoBody = z
  .object({ nota: z.string().trim().min(5, 'Descreva a intervenção (mínimo de 5 caracteres)').max(2000) })
  .openapi('IntervencaoPedido');
