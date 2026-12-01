import { getRedis } from '../src/config/redis';
import { BUSCAS_KEY, termoDeBuscaValido } from '../src/modules/relatorios/relatorios.service';
import { api, bearer, ciclo, login } from './helpers';

ciclo();

const SQL = `' or 1=1; drop table "produto"; --`;

describe('Termos mais buscados · o que é um termo válido', () => {
  it.each(['carranca', 'Cerâmica de Marajó', 'porta-retrato', "d'água", 'vaso 2', 'ab'])('aceita "%s"', termo => {
    expect(termoDeBuscaValido(termo)).toBe(true);
  });

  it.each([
    ['trecho de SQL', SQL],
    ['HTML', '<script>alert(1)</script>'],
    ['símbolos de comando', 'a;b=c'],
    ['começa com símbolo', '-- comentario'],
    ['uma letra só', 'a'],
    ['vazio', ''],
    ['só espaços', '   '],
    ['texto grande demais', 'a'.repeat(61)],
    ['palavras demais', 'um dois tres quatro cinco seis sete'],
  ])('recusa %s', (_nome, termo) => {
    expect(termoDeBuscaValido(termo)).toBe(false);
  });
});

describe('Termos mais buscados · painel do administrador', () => {
  const termosDoPainel = async (esperar?: string) => {
    const admin = (await login('admin')).token;
    for (let tentativa = 0; tentativa < 40; tentativa++) {
      const res = await api().get('/api/admin/dashboard/metricas').set(bearer(admin));
      const termos: string[] = res.body.data.termosMaisBuscados.map((t: { termo: string }) => t.termo);
      if (!esperar || termos.includes(esperar)) return termos;
      await new Promise(r => setTimeout(r, 50)); // o registro da busca é feito sem esperar a resposta
    }
    return [];
  };

  it('um visitante não consegue colocar lixo no ranking, mas buscas normais continuam entrando', async () => {
    const lixo = [SQL, '<script>alert(1)</script>', 'a;b=c'];
    for (const termo of lixo) {
      // a busca em si responde normalmente (não é erro): só não entra no ranking
      expect((await api().get('/api/produtos').query({ busca: termo })).status).toBe(200);
    }
    await api().get('/api/produtos').query({ busca: 'Cerâmica   Marajoara' });

    const termos = await termosDoPainel('cerâmica marajoara'); // normalizado: minúsculas e espaço único
    expect(termos).toContain('cerâmica marajoara');
    for (const termo of lixo) expect(termos).not.toContain(termo.toLowerCase());
  });

  it('lixo que já estava gravado antes do filtro não aparece mais no painel', async () => {
    const redis = getRedis();
    expect(redis).toBeTruthy();
    await redis!.zincrby(BUSCAS_KEY, 999, SQL.toLowerCase()); // maior pontuação possível: seria o primeiro da lista
    await redis!.zincrby(BUSCAS_KEY, 3, 'tapecaria');
    const termos = await termosDoPainel('tapecaria');
    expect(termos).toContain('tapecaria');
    expect(termos).not.toContain(SQL.toLowerCase());
    await redis!.zrem(BUSCAS_KEY, SQL.toLowerCase(), 'tapecaria'); // não deixa resíduo para outros testes
  });
});
