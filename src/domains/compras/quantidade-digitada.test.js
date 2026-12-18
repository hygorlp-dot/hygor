import {describe, expect, it} from 'vitest';
import {quantidadeDigitada} from './quantidade-digitada.js';

describe('quantidade digitada em pt-BR', () => {
  it('lê o ponto de milhar', () => {
    expect(quantidadeDigitada('1.000')).toBe(1000);
    expect(quantidadeDigitada('1.000,5')).toBe(1000.5);
    expect(quantidadeDigitada('12.345.678')).toBe(12345678);
  });
  it('lê a casa decimal com vírgula ou ponto', () => {
    expect(quantidadeDigitada('1,5')).toBe(1.5);
    expect(quantidadeDigitada('1.5')).toBe(1.5);
    expect(quantidadeDigitada('0.125')).toBe(0.125);
    expect(quantidadeDigitada('10.50')).toBe(10.5);
    expect(quantidadeDigitada(' 20 ')).toBe(20);
  });
  it('devolve 0 para texto que não é número', () => {
    for (const valor of ['', 'abc', '1,000,0', '1.00.0', '-2', null]) expect(quantidadeDigitada(valor)).toBe(0);
  });
});
