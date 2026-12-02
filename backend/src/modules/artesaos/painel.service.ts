import { painelRepository } from './painel.repository';
import { ITENS_CHECKLIST } from './painel.schemas';

const checklistDto = (itens: string[], atualizadoEm: Date | null) => ({
  itensDisponiveis: ITENS_CHECKLIST,
  itensConcluidos: itens,
  percentualConclusao: Math.round((itens.length / ITENS_CHECKLIST.length) * 100),
  atualizadoEm,
});

export const painelService = {
  async checklist(artesaoId: string) {
    const checklist = await painelRepository.buscarChecklist(artesaoId);
    return checklistDto((checklist?.itensConcluidos as string[]) ?? [], checklist?.atualizadoEm ?? null);
  },

  async salvarChecklist(artesaoId: string, itensConcluidos: string[]) {
    const itens = [...new Set(itensConcluidos)];
    const percentualConclusao = Math.round((itens.length / ITENS_CHECKLIST.length) * 100);
    const salvo = await painelRepository.salvarChecklist(artesaoId, itens, percentualConclusao);
    return checklistDto(itens, salvo.atualizadoEm);
  },
};
