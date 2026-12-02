import { StatusProduto } from '@prisma/client';
import { produtoResposta } from '../src/modules/produtos/produtos.schemas';
import {
  idsDoTexto,
  PESO_ARTESAO,
  PESO_CATEGORIA,
  PESO_POLO,
  PESO_TECNICA,
  pontuar,
  recomendar,
  type PecaParaRecomendar,
} from '../src/modules/recomendacoes/recomendacoes.regras';
import { invalidarCatalogo } from '../src/shared/cache';
import { api, ciclo, prisma, unico } from './helpers';

ciclo();

// ───────────── Regras (funções puras) ─────────────

const peca = (id: string, extra: Partial<PecaParaRecomendar> = {}): PecaParaRecomendar => ({
  id,
  categoriaId: 'cat-1',
  tecnica: 'Barro',
  poloOrigem: 'Caruaru',
  artesaoId: 'art-1',
  ...extra,
});
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const entrada = (extra: Partial<Parameters<typeof recomendar>[1]> = {}) => ({ vistas: [], favoritas: [], excluir: [], limite: 4, ...extra });

describe('Recomendação · regras', () => {
  it('pontua categoria 4, técnica 3, polo 2 e mesmo artesão 1, comparando texto sem diferenciar maiúsculas', () => {
    const base = peca('a', { categoriaId: 'c1', tecnica: 'Barro', poloOrigem: 'Caruaru', artesaoId: 'x' });
    expect(pontuar(base, peca('b', { categoriaId: 'c1', tecnica: ' barro ', poloOrigem: 'CARUARU', artesaoId: 'x' }))).toBe(PESO_CATEGORIA + PESO_TECNICA + PESO_POLO + PESO_ARTESAO);
    expect(pontuar(base, peca('b', { categoriaId: 'c2', tecnica: 'Madeira', poloOrigem: 'Olinda', artesaoId: 'y' }))).toBe(0);
    expect(pontuar(base, peca('b', { categoriaId: 'c2', tecnica: 'Barro', poloOrigem: 'Olinda', artesaoId: 'y' }))).toBe(PESO_TECNICA);
    expect(pontuar(peca('a', { categoriaId: null, tecnica: null }), peca('b', { categoriaId: null, tecnica: null, poloOrigem: 'Olinda', artesaoId: 'y' }))).toBe(0);
  });

  it('idsDoTexto ignora ids inválidos e repetidos e respeita o máximo', () => {
    const texto = ` ${ID(1)},lixo,${ID(2).toUpperCase()},${ID(1)},,${ID(3)}`;
    expect(idsDoTexto(texto, 10)).toEqual([ID(1), ID(2), ID(3)]);
    expect(idsDoTexto(texto, 2)).toEqual([ID(1), ID(2)]);
    expect(idsDoTexto(undefined, 5)).toEqual([]);
    expect(idsDoTexto('', 5)).toEqual([]);
  });

  it('a peça mais parecida com a vista vem primeiro; a vista, a favorita e as excluídas nunca são sugeridas', () => {
    const catalogo = [
      peca(ID(1), { tecnica: 'Madeira', poloOrigem: 'Olinda', categoriaId: 'c2', artesaoId: 'z' }),
      peca(ID(2), { tecnica: 'Barro', poloOrigem: 'Caruaru', categoriaId: 'c1' }),
      peca(ID(3), { tecnica: 'Barro', poloOrigem: 'Caruaru', categoriaId: 'c1' }),
      peca(ID(4), { tecnica: 'Barro', poloOrigem: 'Olinda', categoriaId: 'c9', artesaoId: 'z' }),
      peca(ID(5), { tecnica: 'Barro', poloOrigem: 'Caruaru', categoriaId: 'c1' }),
    ];
    const r = recomendar(catalogo, entrada({ vistas: [ID(2)], favoritas: [ID(3)], excluir: [ID(5)] }));
    expect(r.criterio).toBe('afinidade');
    expect(r.ids).not.toContain(ID(2));
    expect(r.ids).not.toContain(ID(3));
    expect(r.ids).not.toContain(ID(5));
    expect(r.ids[0]).toBe(ID(4)); // única com técnica em comum que sobrou, antes da peça sem afinidade
  });

  it('as vistas mais recentes pesam mais que as antigas', () => {
    const catalogo = [
      peca(ID(1), { tecnica: 'Barro', poloOrigem: 'A', categoriaId: 'c1', artesaoId: 'a1' }),
      peca(ID(2), { tecnica: 'Madeira', poloOrigem: 'B', categoriaId: 'c2', artesaoId: 'a2' }),
      peca(ID(3), { tecnica: 'Barro', poloOrigem: 'X', categoriaId: 'cx', artesaoId: 'ax' }), // parecida com a 1
      peca(ID(4), { tecnica: 'Madeira', poloOrigem: 'Y', categoriaId: 'cy', artesaoId: 'ay' }), // parecida com a 2
    ];
    expect(recomendar(catalogo, entrada({ vistas: [ID(1), ID(2)], limite: 1 })).ids).toEqual([ID(3)]);
    expect(recomendar(catalogo, entrada({ vistas: [ID(2), ID(1)], limite: 1 })).ids).toEqual([ID(4)]);
  });

  it('sem afinidade, devolve o catálogo na ordem da vitrine, limitado', () => {
    const catalogo = [ID(1), ID(2), ID(3), ID(4), ID(5)].map(id => peca(id, { tecnica: id, poloOrigem: id, categoriaId: id, artesaoId: id }));
    expect(recomendar(catalogo, entrada({ limite: 3 }))).toEqual({ ids: [ID(1), ID(2), ID(3)], criterio: 'padrao' });
    expect(recomendar(catalogo, entrada({ vistas: [ID(99)], limite: 2 }))).toEqual({ ids: [ID(1), ID(2)], criterio: 'padrao' }); // id que não existe mais
  });
});

// ───────────── Rota GET /api/recomendacoes ─────────────

async function criarPeca(tecnica: string, polo: string) {
  const artesao = await prisma.artesao.findFirstOrThrow({ where: { usuario: { email: 'artesao@pontodaterra.com' } } });
  return prisma.produto.create({
    data: {
      titulo: unico('Peça de recomendação'),
      tecnica,
      poloOrigem: polo,
      preco: 80,
      status: StatusProduto.ATIVO,
      imagensUrls: ['https://exemplo.com/a.jpg'],
      artesaoId: artesao.id,
      estoque: { create: { quantidadeDisponivel: 5 } },
    },
  });
}

const pedir = (query: Record<string, string | number>) => api().get('/api/recomendacoes').query(query);
const idsDe = (corpo: { data: { id: string }[] }) => corpo.data.map(p => p.id);

describe('Recomendação · GET /api/recomendacoes', () => {
  it('é pública e sugere peças da mesma técnica da que a pessoa viu, sem repetir a vista', async () => {
    const tecnica = unico('Tecnica');
    const vista = await criarPeca(tecnica, 'Pesqueira');
    const parecida = await criarPeca(tecnica, 'Pesqueira');
    await invalidarCatalogo(); // as peças foram criadas direto no banco, fora das rotas que invalidam o cache

    const res = await pedir({ vistas: vista.id, limite: 4 });
    expect(res.status).toBe(200);
    expect(res.headers['x-recomendacao-criterio']).toBe('afinidade');
    const ids = idsDe(res.body);
    expect(ids[0]).toBe(parecida.id);
    expect(ids).not.toContain(vista.id);
    expect(ids.length).toBeLessThanOrEqual(4);
  });

  it('respeita "excluir" e "favoritas" e o limite', async () => {
    const tecnica = unico('Tecnica');
    const a = await criarPeca(tecnica, 'Olinda');
    const b = await criarPeca(tecnica, 'Olinda');
    const c = await criarPeca(tecnica, 'Olinda');
    await invalidarCatalogo();

    const res = await pedir({ favoritas: a.id, excluir: b.id, limite: 1 });
    expect(res.status).toBe(200);
    expect(idsDe(res.body)).toEqual([c.id]);
  });

  it('sem histórico devolve o catálogo na ordem da vitrine (critério padrão) e ignora ids inválidos', async () => {
    const res = await pedir({ vistas: 'lixo,123', favoritas: 'nao-e-uuid', limite: 3 });
    expect(res.status).toBe(200);
    expect(res.headers['x-recomendacao-criterio']).toBe('padrao');
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.length).toBeLessThanOrEqual(3);
  });

  it('limite fora de 1 a 12 é recusado com 400', async () => {
    expect((await pedir({ limite: 0 })).status).toBe(400);
    expect((await pedir({ limite: 13 })).status).toBe(400);
  });

  it('usa o cache do catálogo: MISS na primeira vez, HIT na segunda, e MISS de novo quando o catálogo muda', async () => {
    const vista = await criarPeca(unico('Tecnica'), 'Tracunhaém');
    await invalidarCatalogo();

    const q = { vistas: vista.id, limite: 4 };
    expect((await pedir(q)).headers['x-cache']).toBe('MISS');
    expect((await pedir(q)).headers['x-cache']).toBe('HIT');
    await invalidarCatalogo();
    expect((await pedir(q)).headers['x-cache']).toBe('MISS');
  });

  it('o formato de cada peça bate com o documentado no Swagger (sem campos a mais ou a menos)', async () => {
    const res = await pedir({ limite: 12 });
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    for (const item of res.body.data as unknown[]) {
      const r = produtoResposta.safeParse(item);
      expect(r.success).toBe(true);
      expect(r.data).toEqual(item);
    }
  });
});
