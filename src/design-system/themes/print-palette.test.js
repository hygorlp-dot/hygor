import {expect,it} from 'vitest';
import {PRINT_PALETTE,printPaletteCss} from './print-palette.js';
import {themeRegistry} from './themeRegistry.js';

it('paleta de impressão traz os valores do registro de temas, com o dourado da marca',()=>{
  const tokens=themeRegistry.marcell.tokens;
  expect(PRINT_PALETTE['--mrc-gold']).toBe(tokens['--mrc-gold']);
  expect(PRINT_PALETTE['--arcd-print-text-primary']).toBe(tokens['--arcd-print-text-primary']);
  expect(PRINT_PALETTE['--arcd-print-danger-text']).toBe(tokens['--arcd-print-danger-text']);
  // Impressão é clara em qualquer tema: o Noite não muda a paleta de impressão.
  for(const nome of Object.keys(PRINT_PALETTE))expect(themeRegistry.noite.tokens[nome]).toBe(PRINT_PALETTE[nome]);
  expect(printPaletteCss()).toContain(`--mrc-gold:${tokens['--mrc-gold']}`);
});

