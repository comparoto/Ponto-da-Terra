import { timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { env } from '../../config/env';
import { ok } from '../../shared/api-result';
import { forbidden, unauthorized } from '../../shared/errors';
import { entrada } from '../../shared/validate';
import { checkoutBody, codigoParam, pagamentoBody, webhookBody } from './compras.schemas';
import { comprasService } from './compras.service';
import { gerarPdfTexto } from './gateway-simulado';

const consumidorIdDe = (req: Request) => {
  if (!req.user?.consumidorId) throw forbidden();
  return req.user.consumidorId;
};

/** Entrada e saída HTTP do checkout, dos pagamentos, do webhook do gateway e do boleto em PDF. */
export const comprasController = {
  async checkout(req: Request, res: Response) {
    const { itens, endereco } = entrada(req, 'body', checkoutBody);
    res.status(201).json(ok(await comprasService.checkout(consumidorIdDe(req), itens, endereco)));
  },

  async detalhe(req: Request, res: Response) {
    res.json(ok(await comprasService.detalhe(consumidorIdDe(req), entrada(req, 'params', codigoParam).codigo)));
  },

  async pagar(req: Request, res: Response) {
    const { metodo, parcelas, cartao } = entrada(req, 'body', pagamentoBody);
    res.status(201).json(ok(await comprasService.pagar(consumidorIdDe(req), entrada(req, 'params', codigoParam).codigo, metodo, parcelas, cartao)));
  },

  async simularPagamento(req: Request, res: Response) {
    res.json(ok(await comprasService.simularPagamento(consumidorIdDe(req), entrada(req, 'params', codigoParam).codigo)));
  },

  /** Callback do gateway: confere a assinatura em tempo constante e confirma o pagamento (idempotente). */
  async webhook(req: Request, res: Response) {
    const recebido = Buffer.from(String(req.headers['x-webhook-secret'] ?? ''));
    const esperado = Buffer.from(env.WEBHOOK_SECRET);
    if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) throw unauthorized('Assinatura do webhook inválida');
    res.json(ok(await comprasService.confirmarPagamento(entrada(req, 'body', webhookBody).codigoTransacao)));
  },

  async boletoPdf(req: Request, res: Response) {
    const { pagamento, valor } = await comprasService.boletoPdf(String(req.params.codigoTransacao));
    const pdf = gerarPdfTexto([
      'PONTO DA TERRA - BOLETO SIMULADO (SEM VALOR BANCÁRIO)',
      '',
      `Compra: ${pagamento.compra.codigo}`,
      `Pagador: ${pagamento.compra.consumidor.usuario.nome}`,
      `Valor: R$ ${valor.toFixed(2).replace('.', ',')}`,
      `Vencimento: ${pagamento.expiraEm?.toLocaleDateString('pt-BR') ?? '-'}`,
      '',
      'Linha digitável:',
      pagamento.linhaDigitavel ?? '',
      '',
      'Documento gerado para fins acadêmicos (Projeto Integrador - CESAR School).',
    ]);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="boleto-${pagamento.compra.codigo}.pdf"`);
    res.send(pdf);
  },
};
