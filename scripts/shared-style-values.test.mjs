import {runInNewContext} from 'node:vm';
import {expect,it} from 'vitest';
import {sharedStyleValues} from './shared-style-values.mjs';

it('preserva os valores de estilo durante a inicialização e os nomes das propriedades',()=>{
  // Espaça as referências como em componentes independentes do mesmo chunk.
  let seed=1245;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  const tokens=Array.from({length:80},(_,i)=>'var(--arcd-component-surface-emphasis-'+i+')');
  const token=()=>JSON.stringify(tokens[Math.floor(random()*tokens.length)]);
  const blocks=Array.from({length:4300},(_,i)=>
    'rows.push({color:'+token()+',background:'+token()+',label:"Registro '+i+'",'+
    'borderColor:'+token()+',order:'+Math.floor(random()*1000000)+'});').join('\n');
  const code='const rows=[];run();function run(){'+blocks+'}globalThis.styles=rows;globalThis.keys={"var(--arcd-text-primary)":true};';
  const transform=sharedStyleValues().renderChunk.handler;
  const result=transform(code,{fileName:'ui.js'},{sourcemap:true});
  expect(result?.map).toBeTruthy();
  const before={},after={};
  runInNewContext(code,before);
  runInNewContext(result.code,after);
  expect(after.styles).toEqual(before.styles);
  expect(after.keys).toEqual(before.keys);
});
