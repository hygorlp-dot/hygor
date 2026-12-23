import { describe, expect, it } from 'vitest';
import { caminhosInvalidosNoWindows } from './check-tracked-paths.mjs';

describe('trava de caminhos versionados', () => {
  it('rejeita a pasta "C:" criada por captura de teste rodando em Linux', () => {
    expect(caminhosInvalidosNoWindows(['C:/tmp/dre-reconciliation-desktop.png', 'src/main.jsx']))
      .toEqual(['C:/tmp/dre-reconciliation-desktop.png']);
  });

  it('rejeita nome reservado, barra invertida e final com ponto ou espaço', () => {
    const invalidos = ['docs/nul.txt', 'C:\\tmp\\a.png', 'docs/relatorio.', 'docs /a.md'];
    expect(caminhosInvalidosNoWindows(invalidos)).toEqual(invalidos);
  });

  it('aceita acento, espaço no meio e arquivos ocultos', () => {
    expect(caminhosInvalidosNoWindows(['docs/visão geral.md', '.githooks/pre-push', 'src/console.js', '.env.example']))
      .toEqual([]);
  });
});
