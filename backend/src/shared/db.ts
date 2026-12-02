import type { Prisma } from '@prisma/client';

/**
 * Cliente de banco aceito pelos repositórios: o `prisma` normal ou o `tx` de uma transação (`prisma.$transaction`).
 * Todo método de repositório que pode rodar dentro de uma transação recebe `db` como último parâmetro, com o
 * `prisma` como padrão. Assim o service decide o escopo da transação e o repositório só executa a consulta.
 */
export type Db = Prisma.TransactionClient;
