/**
 * Regras da recomendação (funções puras, sem banco e sem Redis, por isso fáceis de testar).
 *
 * A recomendação é por SIMILARIDADE (não usa IA nem aprendizado de máquina): cada peça candidata recebe uma
 * pontuação em relação às peças que a pessoa viu e favoritou. Categoria vale 4, técnica 3, polo de origem 2 e
 * mesmo artesão 1. As peças vistas mais recentemente pesam mais, e os favoritos pesam 1,5.
 */

export interface PecaParaRecomendar {
  id: string;
  categoriaId: string | null;
  tecnica: string | null;
  poloOrigem: string | null;
  artesaoId: string;
}

export interface EntradaDeRecomendacao {
  /** Ids das peças vistas, da mais recente para a mais antiga. */
  vistas: string[];
  favoritas: string[];
  /** Ids que não devem ser sugeridos (por exemplo, os destaques que a tela já mostra). */
  excluir: string[];
  limite: number;
}

/** `afinidade`: houve peças parecidas com o que a pessoa viu. `padrao`: sem afinidade, vale a ordem do catálogo. */
export type CriterioDeRecomendacao = 'afinidade' | 'padrao';

export const PESO_CATEGORIA = 4;
export const PESO_TECNICA = 3;
export const PESO_POLO = 2;
export const PESO_ARTESAO = 1;
export const PESO_FAVORITA = 1.5;
export const MAX_VISTAS = 20;
export const MAX_FAVORITAS = 50;
export const MAX_EXCLUIR = 50;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Converte "id1,id2,id3" em uma lista de ids válidos, sem repetição e com no máximo `max` itens.
 * Ids inválidos são ignorados (o histórico do navegador pode guardar identificadores antigos).
 */
export function idsDoTexto(texto: string | undefined, max: number): string[] {
  const vistos = new Set<string>();
  for (const parte of (texto ?? '').split(',')) {
    const id = parte.trim().toLowerCase();
    if (UUID.test(id)) vistos.add(id);
    if (vistos.size >= max) break;
  }
  return [...vistos];
}

const igual = (a: string | null, b: string | null) => Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());

/** Pontuação de `candidata` em relação a uma peça de `origem` (sem o peso da origem). */
export function pontuar(origem: PecaParaRecomendar, candidata: PecaParaRecomendar): number {
  return (
    (origem.categoriaId !== null && origem.categoriaId === candidata.categoriaId ? PESO_CATEGORIA : 0) +
    (igual(origem.tecnica, candidata.tecnica) ? PESO_TECNICA : 0) +
    (igual(origem.poloOrigem, candidata.poloOrigem) ? PESO_POLO : 0) +
    (origem.artesaoId === candidata.artesaoId ? PESO_ARTESAO : 0)
  );
}

/**
 * Escolhe até `limite` ids de peças do `catalogo`. O catálogo deve vir na ordem em que a vitrine o mostra:
 * ela serve de desempate e de ordem padrão quando não há afinidade.
 */
export function recomendar(catalogo: PecaParaRecomendar[], entrada: EntradaDeRecomendacao): { ids: string[]; criterio: CriterioDeRecomendacao } {
  const porId = new Map(catalogo.map(peca => [peca.id, peca]));
  const sementes = [
    ...entrada.vistas.map((id, posicao) => ({ peca: porId.get(id), peso: Math.max(1, 4 - posicao * 0.3) })),
    ...entrada.favoritas.map(id => ({ peca: porId.get(id), peso: PESO_FAVORITA })),
  ].flatMap(semente => (semente.peca ? [{ peca: semente.peca, peso: semente.peso }] : []));
  const excluidas = new Set([...entrada.vistas, ...entrada.favoritas, ...entrada.excluir]);

  const pontuadas = catalogo
    .filter(peca => !excluidas.has(peca.id))
    .map((peca, ordem) => ({ peca, ordem, pontos: sementes.reduce((total, semente) => total + semente.peso * pontuar(semente.peca, peca), 0) }))
    .sort((a, b) => b.pontos - a.pontos || a.ordem - b.ordem);

  const comAfinidade = pontuadas.filter(item => item.pontos > 0);
  const escolhidas = comAfinidade.length ? comAfinidade : pontuadas;
  return { ids: escolhidas.slice(0, entrada.limite).map(item => item.peca.id), criterio: comAfinidade.length ? 'afinidade' : 'padrao' };
}
