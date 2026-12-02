
import { FilaCircular } from '../src/aed';

describe('AED - FilaCircular (Ring Buffer)', () => {
  test('respeita capacidade fixa e sobrescreve elementos mais antigos ao lotar', () => {
    const fila = new FilaCircular<number>(3);
    expect(fila.tamanho).toBe(0);
    expect(fila.cheia).toBe(false);

    fila.enfileirar(10);
    fila.enfileirar(20);
    fila.enfileirar(30);
    expect(fila.tamanho).toBe(3);
    expect(fila.cheia).toBe(true);
    expect(fila.paraArray()).toEqual([10, 20, 30]);

    // Insere além da capacidade: deve descartar 10 e manter [20, 30, 40]
    fila.enfileirar(40);
    fila.enfileirar(50);
    expect(fila.tamanho).toBe(3);
    expect(fila.totalHistorico).toBe(5);
    expect(fila.paraArray()).toEqual([30, 40, 50]);

    expect(fila.desenfileirar()).toBe(30);
    expect(fila.tamanho).toBe(2);
    expect(fila.paraArray()).toEqual([40, 50]);
  });
});
