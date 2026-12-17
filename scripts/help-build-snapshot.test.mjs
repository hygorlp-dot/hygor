// @vitest-environment node
import {expect,it} from 'vitest';
import {pathToFileURL,fileURLToPath} from 'node:url';
import * as help from '../src/features/help/help-content.js';
import {renderHelpSnapshot} from './help-build-snapshot.mjs';
it('preserva guias, índice, vocabulário, tópicos e resultados da busca',async()=>{
 const topics=pathToFileURL(fileURLToPath(new URL('../src/features/help/help-topics.js',import.meta.url))).href;
 const code=renderHelpSnapshot(help).replace("'./help-topics.js'",JSON.stringify(topics)).replace("'fflate'",JSON.stringify(import.meta.resolve('fflate')));
 const built=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
 expect(Object.keys(built).sort()).toEqual(Object.keys(help).sort());
 for(const key of Object.keys(help).filter(key=>typeof help[key]!=='function'))expect(built[key]).toEqual(help[key]);
 for(const item of built.HELP_GUIDES)expect(built.HELP_BY_ID[item.id]).toBe(item);
 for(const query of ['', 'ARQUIVOS', 'revisão', 'MEDIÇÃO', 'contábil', 'lote documentos', 'permissões', ...help.HELP_GUIDES.map(item=>item.title)])expect(built.searchHelp(built.HELP_GUIDES,query)).toEqual(help.searchHelp(help.HELP_GUIDES,query));
});
