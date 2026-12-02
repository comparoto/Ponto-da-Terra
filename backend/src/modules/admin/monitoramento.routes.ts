import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { monitoramentoController } from './monitoramento.controller';
import { query, respostaMonitoramento } from './monitoramento.schemas';

/** Painel de monitoramento: SOMENTE administrador (JWT validado no servidor; qualquer outro perfil recebe 403). */
export const monitoramentoRoutes = Router();

documentar({
  method: 'get',
  path: '/api/admin/monitoramento',
  tags: ['Admin · Monitoramento'],
  summary: 'Métricas de rede e de execução da API (latência, vazão, jitter, perda, RTT do banco e do Redis)',
  description:
    'Métricas reais medidas pela própria API: percentis de latência, vazão, jitter e falhas das requisições recentes, RTT/jitter/perda de sondas ao PostgreSQL e ao Redis, saturação do processo e fila de eventos pendentes. ' +
    'As amostras ficam na memória da instância (em serverless, cada instância tem as suas).',
  autenticado: true,
  request: { query },
  sucesso: { status: 200, descricao: 'Métricas da janela pedida', data: respostaMonitoramento },
  falhas: [400, 401, 403],
});
monitoramentoRoutes.get('/admin/monitoramento', ...somente(TipoUsuario.ADMIN), validate({ query }), monitoramentoController.coletar);
