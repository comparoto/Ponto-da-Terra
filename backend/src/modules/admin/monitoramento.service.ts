import { freemem, loadavg, totalmem } from 'node:os';
import { FilaCircular } from '../../aed';
import { prisma } from '../../config/prisma';
import { getRedis, waitRedisReady } from '../../config/redis';
import { coletor, emServerless, jitter, lagDoLacoDeEventos, percentil, resumir, serieTemporal, type PontoDaSerie, type ResumoDeLatencia, type RotaResumo } from '../../shared/metricas';
import { reservarEmThreads } from '../../so/reserva-concorrente';

export interface ResultadoDeSonda {
  alvo: 'banco' | 'redis';
  disponivel: boolean;
  /** Tentativas feitas e quantas falharam (perda). */
  tentativas: number;
  falhas: number;
  perdaPct: number;
  rttMs: { min: number; mediana: number; p95: number; max: number };
  jitterMs: number;
}

export interface AmostraMemoriaSo {
  em: number;
  rssMb: number;
  heapUsadoMb: number;
  heapTotalMb: number;
  usoHeapPct: number;
  memoriaLivreSoMb: number;
  alertaOom: boolean;
}

export interface Monitoramento {
  geradoEm: string;
  janelaSegundos: number;
  instancia: { pid: number; ativaHaSegundos: number; ambiente: string; requisicoesMedidasDesdeOInicio: number };
  rede: ResumoDeLatencia;
  serie: PontoDaSerie[];
  rotasMaisLentas: RotaResumo[];
  dependencias: ResultadoDeSonda[];
  processo: {
    memoriaRssMb: number;
    memoriaHeapMb: number;
    memoriaHeapTotalMb: number;
    usoHeapPct: number;
    memoriaLivreSoMb: number;
    memoriaTotalSoMb: number;
    statusMemoria: 'normal' | 'atencao' | 'critico_oom';
    cpuUsuarioMs: number;
    cpuSistemaMs: number;
    cargaMedia1min: number;
    lacoDeEventos: { p50Ms: number; p99Ms: number; maxMs: number } | null;
  };
  concorrencia: {
    bufferCircular: { ocupacao: number; capacidade: number; totalAmostrasColetadas: number; alertasOomNoBuffer: number };
    workerThreads: { threadsAtivas: number; consistente: boolean; tentativasDeCas: number; duracaoMs: number };
  };
  filaDeEventos: { pendentes: number; maisAntigoHaSegundos: number | null };
}

const arredondar = (x: number, casas = 2) => Math.round(x * 10 ** casas) / 10 ** casas;
const SONDAS = 5;
const LIMIAR_HEAP_ATENCAO_PCT = 75;
const LIMIAR_HEAP_CRITICO_OOM_PCT = 90;

/** Buffer circular de capacidade fixa (60 amostras) para histórico de memória e alertas OOM sem vazamento. */
const historicoMemoria = new FilaCircular<AmostraMemoriaSo>(60);

/** Mede `SONDAS` idas e voltas ao alvo, em sequência: RTT (min/mediana/p95/max), jitter e perda. */
export async function sondar(alvo: 'banco' | 'redis', operacao: () => Promise<unknown>, tentativas = SONDAS): Promise<ResultadoDeSonda> {
  const rtts: number[] = [];
  let falhas = 0;
  for (let i = 0; i < tentativas; i++) {
    const t0 = performance.now();
    try {
      await operacao();
      rtts.push(performance.now() - t0);
    } catch {
      falhas++;
    }
  }
  return {
    alvo,
    disponivel: rtts.length > 0,
    tentativas,
    falhas,
    perdaPct: arredondar((falhas / tentativas) * 100),
    rttMs: {
      min: arredondar(rtts.length ? Math.min(...rtts) : 0),
      mediana: arredondar(percentil(rtts, 50)),
      p95: arredondar(percentil(rtts, 95)),
      max: arredondar(rtts.length ? Math.max(...rtts) : 0),
    },
    jitterMs: arredondar(jitter(rtts)),
  };
}

async function sondarRedis(): Promise<ResultadoDeSonda> {
  await waitRedisReady(1500);
  const redis = getRedis();
  return sondar('redis', async () => {
    if (!redis) throw new Error('Redis indisponível');
    return redis.ping();
  });
}

async function verificarIntegridadeConcorrente(): Promise<{ threadsAtivas: number; consistente: boolean; tentativasDeCas: number; duracaoMs: number }> {
  if (emServerless()) {
    return { threadsAtivas: 1, consistente: true, tentativasDeCas: 0, duracaoMs: 0 };
  }
  const resultado = await reservarEmThreads(
    [
      { id: 'sonda-1', produto: 0, quantidade: 1 },
      { id: 'sonda-2', produto: 0, quantidade: 1 },
    ],
    [1],
    { threads: 2, sincronizado: true, rodadasDeHash: 1 },
  );
  return {
    threadsAtivas: resultado.threads,
    consistente: resultado.consistente,
    tentativasDeCas: resultado.tentativasDeCas,
    duracaoMs: arredondar(resultado.duracaoMs),
  };
}

export const monitoramentoService = {
  async coletar(janelaSegundos: number): Promise<Monitoramento> {
    const agora = Date.now();
    const janelaMs = janelaSegundos * 1000;
    const amostras = coletor.desde(agora - janelaMs);
    const passoMs = Math.max(1000, Math.round(janelaMs / 30 / 1000) * 1000);

    const [banco, redis, pendentes, maisAntigo, sondaConcorrente] = await Promise.all([
      sondar('banco', () => prisma.$queryRaw`SELECT 1`),
      sondarRedis(),
      prisma.eventoOutbox.count({ where: { publicadoEm: null } }),
      prisma.eventoOutbox.findFirst({ where: { publicadoEm: null }, orderBy: { criadoEm: 'asc' }, select: { criadoEm: true } }),
      verificarIntegridadeConcorrente(),
    ]);

    const memoria = process.memoryUsage();
    const cpu = process.cpuUsage();
    const rssMb = arredondar(memoria.rss / 1024 / 1024);
    const heapUsadoMb = arredondar(memoria.heapUsed / 1024 / 1024);
    const heapTotalMb = arredondar(memoria.heapTotal / 1024 / 1024);
    const usoHeapPct = arredondar(memoria.heapTotal > 0 ? (memoria.heapUsed / memoria.heapTotal) * 100 : 0);
    const memoriaLivreSoMb = arredondar(freemem() / 1024 / 1024);
    const memoriaTotalSoMb = arredondar(totalmem() / 1024 / 1024);

    const alertaOom = usoHeapPct >= LIMIAR_HEAP_CRITICO_OOM_PCT || memoriaLivreSoMb < 64;
    const statusMemoria: 'normal' | 'atencao' | 'critico_oom' = alertaOom
      ? 'critico_oom'
      : usoHeapPct >= LIMIAR_HEAP_ATENCAO_PCT
        ? 'atencao'
        : 'normal';

    historicoMemoria.enfileirar({
      em: agora,
      rssMb,
      heapUsadoMb,
      heapTotalMb,
      usoHeapPct,
      memoriaLivreSoMb,
      alertaOom,
    });

    const alertasOomNoBuffer = historicoMemoria.paraArray().filter(a => a.alertaOom).length;

    return {
      geradoEm: new Date(agora).toISOString(),
      janelaSegundos,
      instancia: {
        pid: process.pid,
        ativaHaSegundos: Math.round((agora - coletor.iniciadoEm) / 1000),
        ambiente: emServerless() ? 'vercel (função serverless)' : 'servidor tradicional',
        requisicoesMedidasDesdeOInicio: coletor.totalDesdeOInicio,
      },
      rede: resumir(amostras, Math.min(janelaMs, Math.max(1000, agora - coletor.iniciadoEm))),
      serie: serieTemporal(amostras, agora - janelaMs, agora, passoMs),
      rotasMaisLentas: coletor.rotasMaisLentas(amostras),
      dependencias: [banco, redis],
      processo: {
        memoriaRssMb: rssMb,
        memoriaHeapMb: heapUsadoMb,
        memoriaHeapTotalMb: heapTotalMb,
        usoHeapPct,
        memoriaLivreSoMb,
        memoriaTotalSoMb,
        statusMemoria,
        cpuUsuarioMs: Math.round(cpu.user / 1000),
        cpuSistemaMs: Math.round(cpu.system / 1000),
        cargaMedia1min: arredondar(loadavg()[0]),
        lacoDeEventos: emServerless() ? null : lagDoLacoDeEventos(),
      },
      concorrencia: {
        bufferCircular: {
          ocupacao: historicoMemoria.tamanho,
          capacidade: historicoMemoria.capacidadeMaxima,
          totalAmostrasColetadas: historicoMemoria.totalHistorico,
          alertasOomNoBuffer,
        },
        workerThreads: sondaConcorrente,
      },
      filaDeEventos: { pendentes, maisAntigoHaSegundos: maisAntigo ? Math.round((agora - maisAntigo.criadoEm.getTime()) / 1000) : null },
    };
  },
};