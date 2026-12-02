import {
  insertionSort,
  selectionSort,
  mergeSort,
  quickSort,
  buscaSequencial,
} from '../src/aed';

const compararNumero = (a: number, b: number): number => a - b;

describe('AED - Ordenação e Busca Sequencial', () => {
  const casos = [
    [],
    [42],
    [1, 2, 3, 4, 5],
    [5, 4, 3, 2, 1],
    [7, -2, 0, 15, 7, 3, -2, 100, 1],
  ];

  test.each([
    ['insertionSort', insertionSort],
    ['selectionSort', selectionSort],
    ['mergeSort', mergeSort],
    ['quickSort', quickSort],
  ])('%s ordena corretamente sem mutar o array original', (_nome, algoritmo) => {
    for (const entrada of casos) {
      const copiaOriginal = [...entrada];
      const esperado = [...entrada].sort(compararNumero);
      const resultado = algoritmo(entrada, compararNumero);

      expect(resultado).toEqual(esperado);
      expect(entrada).toEqual(copiaOriginal);
    }
  });

  test('buscaSequencial encontra índice correto ou retorna -1', () => {
    const lista = ['barro', 'renda', 'madeira', 'palha'];
    expect(buscaSequencial(lista, (x) => x === 'madeira')).toBe(2);
    expect(buscaSequencial(lista, (x) => x === 'couro')).toBe(-1);
  });
});