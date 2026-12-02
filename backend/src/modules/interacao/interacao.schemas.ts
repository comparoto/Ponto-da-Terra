import { paginacaoQuery } from '../../shared/pagination';
import { z } from '../../shared/zod';

export const paginacao = z.object(paginacaoQuery);

export const avaliacaoBody = z
  .object({
    produtoId: z.string().uuid('Identificador de produto inválido'),
    nota: z.number({ error: 'Informe a nota' }).int('A nota deve ser inteira').min(1, 'A nota vai de 1 a 5').max(5, 'A nota vai de 1 a 5'),
    comentario: z.string().trim().max(1000).optional(),
  })
  .openapi('Avaliacao');

export const produtoParam = z.object({ id: z.string().uuid('Identificador inválido') });

export const mensagemBody = z
  .object({
    mensagem: z
      .string({ error: 'O campo de mensagem não pode ficar vazio' })
      .trim()
      .min(1, 'O campo de mensagem não pode ficar vazio')
      .max(1000, 'A mensagem deve ter no máximo 1000 caracteres'),
  })
  .openapi('MensagemContato');
