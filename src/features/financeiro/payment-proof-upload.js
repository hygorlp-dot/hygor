import {enviarArquivoOneDrive} from '../../api.js';
import {arquivoComoDataUrl} from '../../legacy/files.js';
import {uid} from '../../legacy/format.js';

export const PROOF_ACCEPT='.pdf,image/jpeg,image/png,image/webp';
export const PROOF_TOO_LARGE='O comprovante deve ter no máximo 5,5 MB.';
export const proofFits=file=>file.size<=5.5*1024*1024;

// Envia o arquivo para a pasta de pagamentos da obra e devolve o documento
// no formato guardado em pagamento.comprovantes.
export async function uploadPaymentProof({file,work,folder,date,legend}){
 const response=await enviarArquivoOneDrive({dataUrl:await arquivoComoDataUrl(file),obraName:work?.name||'Obra',
  driveId:work?.oneDriveDriveId,folderId:work?.oneDriveFolderId,folders:work?.oneDriveFolders,
  category:'financeiro',subfolder:`Pagamentos/${folder}`,date,fileName:file.name});
 if(!response.ok&&!response.url)throw Error(response.error||'Não foi possível salvar o comprovante.');
 return {workspace:response.workspace||null,document:{id:response.item?.id||uid(),nome:file.name,legenda:legend||file.name,
  url:response.item?.webUrl||response.url,path:response.path||'',
  driveId:response.item?.id?(response.item?.parentReference?.driveId||response.workspace?.driveId):undefined,
  tipo:file.type,tamanho:file.size}};
}
