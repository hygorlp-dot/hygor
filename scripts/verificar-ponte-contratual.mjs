import { readFileSync, writeFileSync } from 'node:fs';
import { bridgeContractHistory } from './lib/contract-history-bridge.mjs';

const [extract,projection,output] = process.argv.slice(2);
if (!extract||!projection||!output) throw Error('Informe os arquivos JSON de extração contábil, projeção por origem e comparação de saída.');
const load = path=>JSON.parse(readFileSync(path,'utf8'));
const report = bridgeContractHistory(load(extract),load(projection));
writeFileSync(output,`${JSON.stringify(report,null,2)}\n`);
