import { z } from '../../shared/zod';

export const cep = z.string().trim().openapi({ example: '01310-100' });

// Campos extras (ex.: "preco", "subtotal") são aceitos e DESCARTADOS (z.object remove chaves desconhecidas) — TC08
export const calcularBody = z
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
    cep: cep.optional(),
  })
  .openapi('CalcularCarrinho');

export const calculoResposta = z
  .object({
    itens: z.array(
      z.object({
        produtoId: z.string(),
        titulo: z.string(),
        imagemUrl: z.string().nullable(),
        artesaoId: z.string(),
        precoUnitario: z.number(),
        quantidade: z.number(),
        subtotal: z.number(),
        estoqueDisponivel: z.number(),
      }),
    ),
    quantidadeItens: z.number(),
    totalLiquido: z.number().openapi({ description: 'Soma dos produtos com preços do banco', example: 130 }),
    frete: z.object({ cep: z.string(), valor: z.number(), prazoDias: z.number(), regiao: z.string(), simulado: z.boolean() }).nullable(),
    totalGeral: z.number(),
  })
  .openapi('CalculoCarrinho');

export const freteQuery = z.object({ cep, quantidade: z.coerce.number().int().min(1).max(100).default(1) });
