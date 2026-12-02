import { prisma } from '../../config/prisma';

/** Acesso ao banco do checklist de formalização do artesão (HU15). */
export const painelRepository = {
  buscarChecklist: (artesaoId: string) => prisma.checklistFormalizacao.findUnique({ where: { artesaoId } }),

  salvarChecklist: (artesaoId: string, itensConcluidos: string[], percentualConclusao: number) =>
    prisma.checklistFormalizacao.upsert({
      where: { artesaoId },
      create: { artesaoId, itensConcluidos, percentualConclusao },
      update: { itensConcluidos, percentualConclusao },
    }),
};
