import { z } from '../../shared/zod';

/** Documentos/etapas da Carteira Nacional do Artesão e do MEI (HU15 cenário 3). */
export const ITENS_CHECKLIST = ['rg', 'cpf', 'comprovante-residencia', 'fotos-processo', 'pecas-amostra', 'conta-gov-br'] as const;

export const checklistBody = z
  .object({ itensConcluidos: z.array(z.enum(ITENS_CHECKLIST)).max(ITENS_CHECKLIST.length) })
  .openapi('ChecklistFormalizacao');
