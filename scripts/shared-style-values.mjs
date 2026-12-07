import MagicString from 'magic-string';
import ts from 'typescript';
import {gzipSync} from 'node:zlib';

// Só literais usados como valores de propriedades. Nomes, imports, strings
// interpoladas e texto visível permanecem intocados. Declarações de função
// podem ser chamadas inclusive durante a avaliação de um ciclo de módulos.
export function sharedStyleValues(){
  return {name:'shared-style-values',apply:'build',enforce:'post',renderChunk:{
    order:'post',
    handler(code,chunk,output){
      if(code.length<350_000||!code.includes('var(--arcd-')||code.includes('$mrcT'))return;
      const file=ts.createSourceFile(chunk.fileName,code,ts.ScriptTarget.Latest,false,ts.ScriptKind.JS);
      const occurrences=new Map();
      function collect(node){
        if(ts.isPropertyAssignment(node)&&ts.isStringLiteralLike(node.initializer)){
          const value=node.initializer.text;
          if(/^var\(--arcd-[\w-]+\)$/.test(value)){
            if(!occurrences.has(value))occurrences.set(value,[]);
            occurrences.get(value).push(node.initializer);
          }
        }
        ts.forEachChild(node,collect);
      }
      collect(file);
      const result=new MagicString(code);
      let index=0;
      for(const [value,nodes] of occurrences){
        if(nodes.length<8)continue;
        const name='$mrcT'+(index++).toString(36);
        result.append('\nfunction '+name+'(){return '+JSON.stringify(value)+'}');
        for(const node of nodes)result.overwrite(node.getStart(file),node.end,name+'()');
      }
      if(!index)return;
      const compact=result.toString();
      if(gzipSync(compact).length>=gzipSync(code).length)return;
      return {code:compact,map:output.sourcemap?result.generateMap({hires:true}):null};
    },
  }};
}
