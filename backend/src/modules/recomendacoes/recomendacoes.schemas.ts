import { z } from '../../shared/zod';

const listaDeIds = (descricao: string) =>
  z
    .string()
    .trim()
    .max(2000)
    .optional()
    .openapi({ description: descricao, example: '3f2b8c1e-5d4a-4c1b-9e7a-0a1b2c3d4e5f,8d9e0f1a-2b3c-4d5e-8f6a-7b8c9d0e1f2a' });

export const recomendacoesQuery = z.object({
  vistas: listaDeIds('Ids das peças que a pessoa viu, da mais recente para a mais antiga, separados por vírgula (até 20). Ids inválidos são ignorados.'),
  favoritas: listaDeIds('Ids das peças favoritadas, separados por vírgula (até 50).'),
  excluir: listaDeIds('Ids que não devem ser sugeridos (por exemplo, os destaques já mostrados), separados por vírgula (até 50).'),
  limite: z.coerce.number().int().min(1).max(12).default(4).openapi({ description: 'Quantidade de peças (1 a 12)', example: 4 }),
});
