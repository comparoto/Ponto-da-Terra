import { prisma } from '../../config/prisma';

/** Acesso ao banco do painel de monitoramento: sonda de disponibilidade e fila de eventos pendentes (Outbox). */
export const monitoramentoRepository = {
  /** Consulta mínima, usada para medir o tempo de ida e volta até o PostgreSQL. */
  pingBanco: () => prisma.$queryRaw`SELECT 1`,

  contarEventosPendentes: () => prisma.eventoOutbox.count({ where: { publicadoEm: null } }),

  eventoPendenteMaisAntigo: () => prisma.eventoOutbox.findFirst({ where: { publicadoEm: null }, orderBy: { criadoEm: 'asc' }, select: { criadoEm: true } }),
};
