import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { cadastroArtesaoResposta, metricasAdminResposta, usuarioAdminResposta } from '../../docs/respostas';
import { somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { periodoQuery } from '../relatorios/relatorios.service';
import { adminExtrasController } from './usuarios.controller';
import { cadastrosQuery, idParam, inativarBody, reprovarCadastroBody, suspenderBody, usuariosQuery } from './usuarios.schemas';

/** Admin: gestão de usuários (HU16) e dashboard de indicadores (HU9). Todas exigem perfil ADMIN (TC01). */
export const adminExtrasRoutes = Router();

documentar({
  method: 'get',
  path: '/api/admin/usuarios',
  tags: ['Admin · Usuários'],
  summary: 'Lista compradores, artesãos e admins com filtros (HU16)',
  autenticado: true,
  request: { query: usuariosQuery },
  sucesso: { status: 200, descricao: 'Usuários', data: z.array(usuarioAdminResposta), paginado: true },
  falhas: [401, 403],
});
adminExtrasRoutes.get('/admin/usuarios', ...somente(TipoUsuario.ADMIN), validate({ query: usuariosQuery }), adminExtrasController.listarUsuarios);

documentar({
  method: 'post',
  path: '/api/admin/usuarios/{id}/suspender',
  tags: ['Admin · Usuários'],
  summary: 'Suspende a conta com motivo formal: invalida as sessões e oculta as peças do artesão (HU16)',
  autenticado: true,
  request: { params: idParam, body: { content: { 'application/json': { schema: suspenderBody } } } },
  sucesso: { status: 200, descricao: 'Conta suspensa', data: usuarioAdminResposta },
  falhas: [400, 401, 403, 404],
});
adminExtrasRoutes.post('/admin/usuarios/:id/suspender', ...somente(TipoUsuario.ADMIN), validate({ params: idParam, body: suspenderBody }), adminExtrasController.suspender);

documentar({
  method: 'post',
  path: '/api/admin/usuarios/{id}/reativar',
  tags: ['Admin · Usuários'],
  summary: 'Reativa uma conta suspensa — o acesso é restabelecido imediatamente (HU16)',
  autenticado: true,
  request: { params: idParam },
  sucesso: { status: 200, descricao: 'Conta reativada', data: usuarioAdminResposta },
  falhas: [400, 401, 403, 404],
});
adminExtrasRoutes.post('/admin/usuarios/:id/reativar', ...somente(TipoUsuario.ADMIN), validate({ params: idParam }), adminExtrasController.reativar);

documentar({
  method: 'get',
  path: '/api/admin/dashboard/metricas',
  tags: ['Admin · Dashboard'],
  summary: 'Indicadores: receita, pedidos concluídos, novos artesãos, mais ativos, mais vendidas e mais buscadas (HU9)',
  description: 'Período padrão: mês atual. As agregações rodam em paralelo (Promise.all).',
  autenticado: true,
  request: { query: periodoQuery },
  sucesso: { status: 200, descricao: 'Métricas do período', data: metricasAdminResposta },
  falhas: [400, 401, 403],
});
adminExtrasRoutes.get('/admin/dashboard/metricas', ...somente(TipoUsuario.ADMIN), validate({ query: periodoQuery }), adminExtrasController.metricas);

// ───────────── HU16 · Inativar conta ─────────────

documentar({
  method: 'post',
  path: '/api/admin/usuarios/{id}/inativar',
  tags: ['Admin · Usuários'],
  summary: 'Inativa a conta (sem caráter punitivo): bloqueia o acesso e oculta as peças até ser reativada (HU16)',
  autenticado: true,
  request: { params: idParam, body: { content: { 'application/json': { schema: inativarBody } } } },
  sucesso: { status: 200, descricao: 'Conta inativada', data: usuarioAdminResposta },
  falhas: [400, 401, 403, 404],
});
adminExtrasRoutes.post('/admin/usuarios/:id/inativar', ...somente(TipoUsuario.ADMIN), validate({ params: idParam, body: inativarBody }), adminExtrasController.inativar);

// ───────────── HU8 · Aprovação do cadastro de novos artesãos ─────────────

documentar({
  method: 'get',
  path: '/api/admin/cadastros',
  tags: ['Admin · Curadoria'],
  summary: 'Fila de cadastros de artesãos (padrão: PENDENTE) — HU8',
  autenticado: true,
  request: { query: cadastrosQuery },
  sucesso: { status: 200, descricao: 'Cadastros', data: z.array(cadastroArtesaoResposta), paginado: true },
  falhas: [401, 403],
});
adminExtrasRoutes.get('/admin/cadastros', ...somente(TipoUsuario.ADMIN), validate({ query: cadastrosQuery }), adminExtrasController.cadastros);

documentar({
  method: 'post',
  path: '/api/admin/artesaos/{id}/aprovar-cadastro',
  tags: ['Admin · Curadoria'],
  summary: 'Aprova o cadastro do artesão: o perfil e as peças aprovadas passam a aparecer na vitrine (HU8)',
  autenticado: true,
  request: { params: idParam },
  sucesso: { status: 200, descricao: 'Cadastro aprovado', data: cadastroArtesaoResposta },
  falhas: [400, 401, 403, 404],
});
adminExtrasRoutes.post('/admin/artesaos/:id/aprovar-cadastro', ...somente(TipoUsuario.ADMIN), validate({ params: idParam }), adminExtrasController.aprovarCadastro);

documentar({
  method: 'post',
  path: '/api/admin/artesaos/{id}/reprovar-cadastro',
  tags: ['Admin · Curadoria'],
  summary: 'Reprova o cadastro do artesão com motivo; o artesão é notificado (HU8)',
  autenticado: true,
  request: { params: idParam, body: { content: { 'application/json': { schema: reprovarCadastroBody } } } },
  sucesso: { status: 200, descricao: 'Cadastro reprovado', data: cadastroArtesaoResposta },
  falhas: [400, 401, 403, 404],
});
adminExtrasRoutes.post('/admin/artesaos/:id/reprovar-cadastro', ...somente(TipoUsuario.ADMIN), validate({ params: idParam, body: reprovarCadastroBody }), adminExtrasController.reprovarCadastro);
