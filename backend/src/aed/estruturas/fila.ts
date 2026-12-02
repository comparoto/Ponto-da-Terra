import { ListaEncadeada, type Comparador } from './lista-encadeada';

export class Fila<T> {
  private buffer: (T | undefined)[];
  private inicio = 0;
  private quantidade = 0;

  constructor(capacidadeInicial = 16) {
    if (!Number.isInteger(capacidadeInicial) || capacidadeInicial < 1) throw new RangeError('A capacidade inicial deve ser um inteiro positivo');
    this.buffer = new Array<T | undefined>(capacidadeInicial);
  }

  get tamanho(): number {
    return this.quantidade;
  }

  get vazia(): boolean {
    return this.quantidade === 0;
  }

  /** O(1) amortizado */
  enfileirar(valor: T): void {
    if (this.quantidade === this.buffer.length) this.crescer();
    this.buffer[(this.inicio + this.quantidade) % this.buffer.length] = valor;
    this.quantidade++;
  }

  /** O(1). Devolve undefined se a fila estiver vazia. */
  desenfileirar(): T | undefined {
    if (this.quantidade === 0) return undefined;
    const valor = this.buffer[this.inicio];
    this.buffer[this.inicio] = undefined; // libera a referência para o coletor de lixo
    this.inicio = (this.inicio + 1) % this.buffer.length;
    this.quantidade--;
    return valor;
  }

  /** O(1). Olha o próximo elemento sem removê-lo. */
  espiar(): T | undefined {
    return this.quantidade === 0 ? undefined : this.buffer[this.inicio];
  }

  private crescer(): void {
    const novo = new Array<T | undefined>(this.buffer.length * 2);
    for (let i = 0; i < this.quantidade; i++) novo[i] = this.buffer[(this.inicio + i) % this.buffer.length];
    this.buffer = novo;
    this.inicio = 0;
  }
}

/**
 * Fila de prioridade por INSERÇÃO ORDENADA: a lista é mantida sempre ordenada, então o próximo a sair é o primeiro.
 *
 * Papel no domínio: fila de pedidos em que um pedido mais urgente passa na frente dos demais. Entre pedidos de
 * mesma prioridade vale a ordem de chegada (a inserção ordenada é estável).
 *
 * Complexidade: enfileirar O(n) no pior caso (procura a posição); desenfileirar e espiar O(1).
 * Alternativa mais rápida para volumes grandes: heap binário (enfileirar O(log n)); aqui a inserção ordenada é
 * a técnica pedida na atividade e é a mais simples de explicar e de testar.
 */
export class FilaDePrioridade<T> {
  private readonly lista = new ListaEncadeada<T>();

  /** `comparar(a, b) < 0` significa que `a` deve sair antes de `b`. */
  constructor(private readonly comparar: Comparador<T>) {}

  get tamanho(): number {
    return this.lista.tamanho;
  }

  get vazia(): boolean {
    return this.lista.vazia;
  }

  enfileirar(valor: T): void {
    this.lista.inserirOrdenado(valor, this.comparar);
  }

  desenfileirar(): T | undefined {
    return this.lista.removerPrimeiro();
  }

  espiar(): T | undefined {
    return this.lista.primeiro();
  }

  paraArray(): T[] {
    return this.lista.paraArray();
  }
}
/**
 * Fila circular de capacidade fixa (Ring Buffer): ao atingir a capacidade máxima,
 * sobrescreve o elemento mais antigo em O(1), garantindo uso constante de memória.
 */
export class FilaCircular<T> {
  private readonly buffer: (T | undefined)[];
  private inicio = 0;
  private quantidade = 0;
  private totalInseridos = 0;

  constructor(private readonly capacidade: number) {
    if (!Number.isInteger(capacidade) || capacidade < 1) {
      throw new RangeError('A capacidade da fila circular deve ser um inteiro positivo');
    }
    this.buffer = new Array<T | undefined>(capacidade);
  }

  get tamanho(): number {
    return this.quantidade;
  }

  get capacidadeMaxima(): number {
    return this.capacidade;
  }

  get cheia(): boolean {
    return this.quantidade === this.capacidade;
  }

  get totalHistorico(): number {
    return this.totalInseridos;
  }

  /** O(1): insere no fim; se cheia, sobrescreve o mais antigo e avança o início. */
  enfileirar(valor: T): void {
    const pos = (this.inicio + this.quantidade) % this.capacidade;
    this.buffer[pos] = valor;
    if (this.quantidade === this.capacidade) {
      this.inicio = (this.inicio + 1) % this.capacidade;
    } else {
      this.quantidade++;
    }
    this.totalInseridos++;
  }

  /** O(1): remove e devolve o elemento mais antigo. */
  desenfileirar(): T | undefined {
    if (this.quantidade === 0) return undefined;
    const valor = this.buffer[this.inicio];
    this.buffer[this.inicio] = undefined;
    this.inicio = (this.inicio + 1) % this.capacidade;
    this.quantidade--;
    return valor;
  }

  /** O(n): retorna os elementos em ordem cronológica (do mais antigo ao mais recente). */
  paraArray(): T[] {
    const saida: T[] = [];
    for (let i = 0; i < this.quantidade; i++) {
      const item = this.buffer[(this.inicio + i) % this.capacidade];
      if (item !== undefined) saida.push(item);
    }
    return saida;
  }
}
