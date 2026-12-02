import { Router } from 'express';
import { TipoUsuario } from '@prisma/client';
import { documentar, erros, registry } from '../../docs/registry';
import { arquivoBinario, compraResposta } from '../../docs/respostas';
import { somente } from '../../shared/auth';
import { validate } from '../../shared/validate';
import { z } from '../../shared/zod';
import { comprasController } from './compras.controller';
import { checkoutBody, codigoParam, pagamentoBody, webhookBody } from './compras.schemas';

export const comprasRoutes = Router();
const tags = ['Checkout e Pagamentos'];

documentar({
  method: 'post',
  path: '/api/checkout',
  tags,
  summary: 'Finaliza a compra com reserva ATÔMICA do estoque (HU11 / TC02)',
  description:
    'Preços e frete vêm do banco. Cria uma compra dividida em um pedido por artesão, com status AGUARDANDO_PAGAMENTO. ' +
    'Estoque insuficiente (inclusive sob concorrência) → 400 "Item esgotado durante a finalização".',
  autenticado: true,
  request: { body: { content: { 'application/json': { schema: checkoutBody } } } },
  sucesso: { status: 201, descricao: 'Compra criada e estoque reservado', data: compraResposta },
  falhas: [400, 401, 403],
});
comprasRoutes.post('/checkout', ...somente(TipoUsuario.CONSUMIDOR), validate({ body: checkoutBody }), comprasController.checkout);

documentar({
  method: 'get',
  path: '/api/compras/{codigo}',
  tags,
  summary: 'Detalhe da compra (pagamento e pedidos) — somente o próprio comprador',
  autenticado: true,
  request: { params: codigoParam },
  sucesso: { status: 200, descricao: 'Compra', data: compraResposta },
  falhas: [401, 403, 404],
});
comprasRoutes.get('/compras/:codigo', ...somente(TipoUsuario.CONSUMIDOR), validate({ params: codigoParam }), comprasController.detalhe);

documentar({
  method: 'post',
  path: '/api/compras/{codigo}/pagamento',
  tags,
  summary: 'Paga a compra: PIX (QR + copia e cola, 30 min), cartão (1x a 6x, síncrono) ou boleto (3 dias úteis) — HU5',
  description: 'Cartão recusado → 402, a compra é cancelada e o estoque devolvido (o carrinho do comprador continua intacto).',
  autenticado: true,
  request: { params: codigoParam, body: { content: { 'application/json': { schema: pagamentoBody } } } },
  sucesso: { status: 201, descricao: 'Pagamento iniciado/aprovado', data: compraResposta },
  falhas: [400, 401, 403, 404, 409],
});
comprasRoutes.post('/compras/:codigo/pagamento', ...somente(TipoUsuario.CONSUMIDOR), validate({ params: codigoParam, body: pagamentoBody }), comprasController.pagar);

documentar({
  method: 'post',
  path: '/api/compras/{codigo}/simular-pagamento',
  tags,
  summary: 'Simula o pagamento do PIX/boleto (gateway simulado — ambiente de demonstração)',
  autenticado: true,
  request: { params: codigoParam },
  sucesso: { status: 200, descricao: 'Pagamento confirmado', data: compraResposta },
  falhas: [400, 401, 403, 404],
});
comprasRoutes.post('/compras/:codigo/simular-pagamento', ...somente(TipoUsuario.CONSUMIDOR), validate({ params: codigoParam }), comprasController.simularPagamento);

documentar({
  method: 'post',
  path: '/api/pagamentos/webhook',
  tags,
  summary: 'Callback do gateway (simulado) confirmando o pagamento — idempotente (TC16)',
  description: 'Exige o header `x-webhook-secret`. Callbacks repetidos ou simultâneos são processados uma única vez.',
  request: { body: { content: { 'application/json': { schema: webhookBody } } } },
  sucesso: { status: 200, descricao: 'Processado', data: z.object({ processado: z.boolean(), jaProcessado: z.boolean() }) },
  falhas: [400, 401, 404],
});
comprasRoutes.post('/pagamentos/webhook', validate({ body: webhookBody }), comprasController.webhook);

// Resposta em PDF (não é o envelope JSON das demais rotas), então é registrada direto no Swagger
registry.registerPath({
  method: 'get',
  path: '/api/pagamentos/{codigoTransacao}/boleto.pdf',
  tags,
  summary: 'PDF do boleto simulado (link enviado ao comprador)',
  request: { params: z.object({ codigoTransacao: z.string() }) },
  responses: {
    200: { description: 'Boleto em PDF', content: { 'application/pdf': { schema: arquivoBinario } } },
    404: erros[404],
  },
});
comprasRoutes.get('/pagamentos/:codigoTransacao/boleto.pdf', comprasController.boletoPdf);
