import { type Comparador } from './lista-encadeada';

export function insertionSort<T>(itens: readonly T[], comparar: Comparador<T>): T[] {
  const arr = [...itens];
  for (let i = 1; i < arr.length; i++) {
    const atual = arr[i];
    let j = i - 1;
    while (j >= 0 && comparar(arr[j], atual) > 0) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = atual;
  }
  return arr;
}

/**
 * Selection Sort
 * Complexidade: Melhor, Médio e Pior caso O(n²) | Espaço O(1)
 */
export function selectionSort<T>(itens: readonly T[], comparar: Comparador<T>): T[] {
  const arr = [...itens];
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let indiceMenor = i;
    for (let j = i + 1; j < n; j++) {
      if (comparar(arr[j], arr[indiceMenor]) < 0) {
        indiceMenor = j;
      }
    }
    if (indiceMenor !== i) {
      const temp = arr[i];
      arr[i] = arr[indiceMenor];
      arr[indiceMenor] = temp;
    }
  }
  return arr;
}

/**
 * Merge Sort
 * Complexidade: Melhor, Médio e Pior caso O(n log n) | Espaço O(n)
 */
export function mergeSort<T>(itens: readonly T[], comparar: Comparador<T>): T[] {
  if (itens.length <= 1) {
    return [...itens];
  }

  const meio = Math.floor(itens.length / 2);
  const esquerda = mergeSort(itens.slice(0, meio), comparar);
  const direita = mergeSort(itens.slice(meio), comparar);

  return intercalar(esquerda, direita, comparar);
}

function intercalar<T>(esquerda: T[], direita: T[], comparar: Comparador<T>): T[] {
  const resultado: T[] = [];
  let i = 0;
  let j = 0;

  while (i < esquerda.length && j < direita.length) {
    if (comparar(esquerda[i], direita[j]) <= 0) {
      resultado.push(esquerda[i]);
      i++;
    } else {
      resultado.push(direita[j]);
      j++;
    }
  }

  while (i < esquerda.length) {
    resultado.push(esquerda[i]);
    i++;
  }

  while (j < direita.length) {
    resultado.push(direita[j]);
    j++;
  }

  return resultado;
}


export function quickSort<T>(itens: readonly T[], comparar: Comparador<T>): T[] {
  const arr = [...itens];
  quickSortRec(arr, 0, arr.length - 1, comparar);
  return arr;
}

function quickSortRec<T>(arr: T[], inicio: number, fim: number, comparar: Comparador<T>): void {
  if (inicio >= fim) return;

  const pivoIndex = particionar(arr, inicio, fim, comparar);
  quickSortRec(arr, inicio, pivoIndex - 1, comparar);
  quickSortRec(arr, pivoIndex + 1, fim, comparar);
}

function particionar<T>(arr: T[], inicio: number, fim: number, comparar: Comparador<T>): number {
  const meio = Math.floor((inicio + fim) / 2);
  // Ordena inicio, meio e fim para escolher mediana como pivô
  if (comparar(arr[meio], arr[inicio]) < 0) trocar(arr, inicio, meio);
  if (comparar(arr[fim], arr[inicio]) < 0) trocar(arr, inicio, fim);
  if (comparar(arr[meio], arr[fim]) < 0) trocar(arr, meio, fim);

  const pivo = arr[fim];
  let i = inicio - 1;

  for (let j = inicio; j < fim; j++) {
    if (comparar(arr[j], pivo) <= 0) {
      i++;
      trocar(arr, i, j);
    }
  }

  trocar(arr, i + 1, fim);
  return i + 1;
}

function trocar<T>(arr: T[], i: number, j: number): void {
  const temp = arr[i];
  arr[i] = arr[j];
  arr[j] = temp;
}