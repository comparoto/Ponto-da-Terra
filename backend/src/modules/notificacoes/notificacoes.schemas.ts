import { payloadNotificacao } from '../../docs/respostas';
import { paginacaoQuery } from '../../shared/pagination';
import { z } from '../../shared/zod';

export const listaQuery = z.object({ ...paginacaoQuery, naoLidas: z.enum(['true', 'false']).optional() });
export const idParam = z.object({ id: z.string().uuid('Identificador inválido') });
export const notificacaoResposta = z
  .object({
    id: z.string(),
    tipoEvento: z.string(),
    payload: payloadNotificacao,
    lida: z.boolean(),
    dataEnvio: z.string(),
  })
  .openapi('Notificacao');
