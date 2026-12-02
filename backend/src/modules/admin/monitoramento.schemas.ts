import { z } from '../../shared/zod';

export const query = z.object({
  janela: z.coerce.number().int().min(60, 'A janela mínima é de 60 segundos').max(3600, 'A janela máxima é de 3600 segundos').default(300),
});

const latencia = z.object({ media: z.number(), p50: z.number(), p95: z.number(), p99: z.number(), max: z.number() });
const sonda = z.object({
  alvo: z.enum(['banco', 'redis']),
  disponivel: z.boolean(),
  tentativas: z.number(),
  falhas: z.number(),
  perdaPct: z.number(),
  rttMs: z.object({ min: z.number(), mediana: z.number(), p95: z.number(), max: z.number() }),
  jitterMs: z.number(),
});
export const respostaMonitoramento = z
  .object({
    geradoEm: z.string(),
    janelaSegundos: z.number(),
    instancia: z.object({ pid: z.number(), ativaHaSegundos: z.number(), ambiente: z.string(), requisicoesMedidasDesdeOInicio: z.number() }),
    rede: z.object({
      total: z.number(),
      requisicoesPorSegundo: z.number(),
      kbPorSegundo: z.number(),
      latenciaMs: latencia,
      jitterMs: z.number(),
      errosCliente: z.number(),
      errosServidor: z.number(),
      interrompidas: z.number(),
      taxaDeFalhaPct: z.number(),
    }),
    serie: z.array(z.object({ em: z.number(), requisicoes: z.number(), p95Ms: z.number(), falhas: z.number() })),
    rotasMaisLentas: z.array(z.object({ rota: z.string(), requisicoes: z.number(), p95Ms: z.number(), falhas: z.number() })),
    dependencias: z.array(sonda),
   processo: z.object({
      memoriaRssMb: z.number(),
      memoriaHeapMb: z.number(),
      memoriaHeapTotalMb: z.number(),
      usoHeapPct: z.number(),
      memoriaLivreSoMb: z.number(),
      memoriaTotalSoMb: z.number(),
      statusMemoria: z.enum(['normal', 'atencao', 'critico_oom']),
      cpuUsuarioMs: z.number(),
      cpuSistemaMs: z.number(),
      cargaMedia1min: z.number(),
      lacoDeEventos: z.object({ p50Ms: z.number(), p99Ms: z.number(), maxMs: z.number() }).nullable(),
    }),
    concorrencia: z.object({
      bufferCircular: z.object({
        ocupacao: z.number(),
        capacidade: z.number(),
        totalAmostrasColetadas: z.number(),
        alertasOomNoBuffer: z.number(),
      }),
      workerThreads: z.object({
        threadsAtivas: z.number(),
        consistente: z.boolean(),
        tentativasDeCas: z.number(),
        duracaoMs: z.number(),
      }),
    }),
    filaDeEventos: z.object({ pendentes: z.number(), maisAntigoHaSegundos: z.number().nullable() }),
  })
  .openapi('Monitoramento');
