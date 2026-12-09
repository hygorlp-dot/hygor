import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const evidence=[
  ['LOCAL_FINANCE_REVIEW_INTER_PROOF_SHA256','inter-ofx-overlap-v1.json','2026-12-01'],
  ['LOCAL_FINANCE_REVIEW_INTER_NOV30_PROOF_SHA256','inter-ofx-overlap-2026-11-30-v1.json','2026-11-30'],
];

export function loadLocalInterOverlapProofs(){
  return evidence.filter(([key])=>process.env[key]).map(([key,file,date])=>{
    const contents=readFileSync(join(process.env.LOCALAPPDATA,'MARCELL',file));
    if(createHash('sha256').update(contents).digest('hex')!==process.env[key]){
      throw new Error('A evidência local do Inter diverge do hash confirmado.');
    }
    const proof=JSON.parse(contents);
    if(proof.date!==date)throw new Error('A evidência local do Inter diverge da data confirmada.');
    return proof;
  });
}
