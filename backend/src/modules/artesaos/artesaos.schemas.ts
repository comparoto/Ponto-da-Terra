import { z } from '../../shared/zod';
import { UFS } from '../auth/auth.schemas';

export const artesaoResposta = z
  .object({
    id: z.string().uuid(),
    nome: z.string(),
    nomeAtelie: z.string().nullable(),
    biografia: z.string().nullable(),
    especialidade: z.string().nullable(),
    tecnicasPrincipais: z.array(z.string()),
    poloRegional: z.string().nullable(),
    cidade: z.string(),
    estado: z.string(),
    fotoPerfilUrl: z.string().nullable(),
    fotoAtelieUrl: z.string().nullable(),
    aceitaEncomenda: z.boolean(),
    avaliacaoMedia: z.number(),
  })
  .openapi('Artesao');

export const listaQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  polo: z.string().trim().max(60).optional(),
});

export const idParam = z.object({ id: z.string().uuid('Identificador inválido') });

export const perfilBody = z
  .object({
    nomeAtelie: z.string().trim().min(2).max(120).nullable(),
    biografia: z.string().trim().max(3000).nullable(),
    especialidade: z.string().trim().min(2).max(80),
    tecnicasPrincipais: z.array(z.string().trim().min(2).max(60)).max(10),
    poloRegional: z.string().trim().min(2).max(80).nullable(),
    cidade: z.string().trim().min(2).max(80),
    estado: z.enum(UFS),
    cepOrigem: z
      .string()
      .trim()
      .regex(/^\d{5}-?\d{3}$/, 'CEP inválido')
      .nullable(),
    aceitaEncomenda: z.boolean(),
  })
  .partial()
  .strict()
  .refine(d => Object.keys(d).length > 0, { message: 'Informe ao menos um campo para atualizar' })
  .openapi('AtualizarPerfilArtesao');

export const fotoQuery = z.object({ tipo: z.enum(['perfil', 'atelie']).default('perfil') });
