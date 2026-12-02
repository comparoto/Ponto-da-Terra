import { MetodoPagamento } from '@prisma/client';
import { z } from '../../shared/zod';
import { UFS } from '../auth/auth.schemas';

export const checkoutBody = z
  .object({
    itens: z
      .array(
        z.object({
          produtoId: z.string().uuid('Identificador de produto inválido'),
          quantidade: z.number().int('Quantidade deve ser inteira').min(1, 'Quantidade mínima é 1').max(100),
        }),
      )
      .min(1, 'O carrinho está vazio')
      .max(50),
    endereco: z.object({
      cep: z.string().trim().min(8, 'CEP inválido').max(9),
      rua: z.string().trim().min(2, 'Informe a rua').max(150),
      numero: z.string().trim().min(1, 'Informe o número').max(20),
      complemento: z.string().trim().max(80).optional(),
      bairro: z.string().trim().max(80).optional(),
      cidade: z.string().trim().min(2, 'Informe a cidade').max(80),
      estado: z.enum(UFS, { error: 'Informe a UF' }),
    }),
  })
  .openapi('Checkout');

export const pagamentoBody = z
  .object({
    metodo: z.nativeEnum(MetodoPagamento),
    parcelas: z.number().int().min(1, 'Mínimo de 1 parcela').max(6, 'Máximo de 6 parcelas').default(1),
    cartao: z
      .object({
        numero: z.string().trim().min(1, 'Informe o número do cartão').max(25),
        validade: z.string().trim().min(1, 'Informe a validade').max(5),
        cvv: z.string().trim().min(1, 'Informe o CVV').max(4),
        titular: z.string().trim().min(1, 'Informe o titular').max(80),
      })
      .optional()
      .openapi({ description: 'Obrigatório para CARTAO. Teste: 4111111111111111 (aprovado) / 4000000000000002 (recusado)' }),
  })
  .openapi('Pagamento');

export const codigoParam = z.object({ codigo: z.string().trim().min(3).max(40) });

export const webhookBody = z.object({ codigoTransacao: z.string().min(3), status: z.literal('APROVADO') }).openapi('WebhookPagamento');
