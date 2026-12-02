import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar } from '../../docs/registry';
import { arquivoBinario } from '../../docs/respostas';
import { somente } from '../../shared/auth';
import { uploadImagem } from '../../shared/upload';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { produtoResposta } from '../produtos/produtos.schemas';
import { artesaosController } from './artesaos.controller';
import { artesaoResposta, fotoQuery, idParam, listaQuery, perfilBody } from './artesaos.schemas';

export const artesaosRoutes = Router();
const tags = ['Artesãos'];

// ───────────── Público ─────────────

documentar({
  method: 'get',
  path: '/api/artesaos',
  tags,
  summary: 'Lista artesãos (substitui fakeApi.getArtesaos)',
  request: { query: listaQuery },
  sucesso: { status: 200, descricao: 'Artesãos', data: z.array(artesaoResposta), paginado: true },
});
artesaosRoutes.get('/artesaos', validate({ query: listaQuery }), artesaosController.listar);

documentar({
  method: 'get',
  path: '/api/artesaos/{id}',
  tags,
  summary: 'Perfil público do artesão com as peças ativas (HU3 / TC11)',
  request: { params: idParam },
  sucesso: { status: 200, descricao: 'Perfil público', data: artesaoResposta.extend({ produtos: z.array(produtoResposta) }) },
  falhas: [400, 404],
});
artesaosRoutes.get('/artesaos/:id', validate({ params: idParam }), artesaosController.perfilPublico);

// ───────────── Artesão logado ─────────────

documentar({
  method: 'get',
  path: '/api/artesao/perfil',
  tags,
  summary: 'Perfil do ateliê do artesão logado',
  autenticado: true,
  sucesso: { status: 200, descricao: 'Perfil', data: artesaoResposta.extend({ cepOrigem: z.string().nullable() }) },
  falhas: [401, 403],
});
artesaosRoutes.get('/artesao/perfil', ...somente(TipoUsuario.ARTESAO), artesaosController.meuPerfil);

documentar({
  method: 'put',
  path: '/api/artesao/perfil',
  tags,
  summary: 'Atualiza biografia, técnicas, polo e dados do ateliê (HU7 / TC10)',
  autenticado: true,
  request: { body: { content: { 'application/json': { schema: perfilBody } } } },
  sucesso: { status: 200, descricao: 'Perfil atualizado (refletido imediatamente na página pública)', data: artesaoResposta },
  falhas: [400, 401, 403],
});
artesaosRoutes.put('/artesao/perfil', ...somente(TipoUsuario.ARTESAO), validate({ body: perfilBody }), artesaosController.atualizarPerfil);

documentar({
  method: 'post',
  path: '/api/artesao/perfil/fotos',
  tags,
  summary: 'Envia a foto de perfil ou da oficina (multipart, campo `foto`, JPG/PNG até 5 MB)',
  description: 'Use `?tipo=perfil` ou `?tipo=atelie`. GIF, arquivos com extensão falsa ou acima de 5 MB são recusados sem gravar nada (TC10).',
  autenticado: true,
  request: {
    query: fotoQuery,
    body: { content: { 'multipart/form-data': { schema: z.object({ foto: arquivoBinario }) } } },
  },
  sucesso: { status: 201, descricao: 'Foto salva', data: artesaoResposta },
  falhas: [400, 401, 403],
});
artesaosRoutes.post('/artesao/perfil/fotos', ...somente(TipoUsuario.ARTESAO), validate({ query: fotoQuery }), uploadImagem('foto'), artesaosController.enviarFoto);
