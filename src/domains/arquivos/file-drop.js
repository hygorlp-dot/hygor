import {fileValidation} from './model.js';
export const isFileDrag = transfer => Array.from(transfer?.types||[]).includes('Files');
export function droppedFile(transfer) {
  if(Array.from(transfer?.items||[]).some(item=>item.webkitGetAsEntry?.()?.isDirectory))return {error:'Arraste um arquivo por vez. Pastas não são aceitas.'};
  const files=Array.from(transfer?.files||[]);
  if(files.length!==1)return {error:'Arraste um arquivo por vez e confira os dados antes de salvar.'};
  const error=fileValidation(files[0]);
  return error?{error}:{file:files[0]};
}
