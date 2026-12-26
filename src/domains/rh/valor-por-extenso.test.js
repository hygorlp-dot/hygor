import {expect,it} from 'vitest';
import {valorPorExtenso} from './valor-por-extenso.js';

it.each([
  [0,'zero reais'],[1,'um real'],[0.01,'um centavo'],[0.5,'cinquenta centavos'],
  [19,'dezenove reais'],[21,'vinte e um reais'],[100,'cem reais'],[101,'cento e um reais'],[150,'cento e cinquenta reais'],
  [1000,'mil reais'],[1100,'mil e cem reais'],[1150,'mil cento e cinquenta reais'],[3000,'três mil reais'],
  [3000.5,'três mil reais e cinquenta centavos'],[3050,'três mil e cinquenta reais'],[2001,'dois mil e um reais'],
  [123456.78,'cento e vinte e três mil quatrocentos e cinquenta e seis reais e setenta e oito centavos'],
  [1.999,'dois reais'],[-150,'menos cento e cinquenta reais'],
])('%s por extenso é "%s"',(valor,texto)=>expect(valorPorExtenso(valor)).toBe(texto));
