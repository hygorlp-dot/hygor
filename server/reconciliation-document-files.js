import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {COMPANY_FILE_BUCKET} from '../src/domains/arquivos/company-file-reference.js';
import {
  canDocumentMovement,canReadMovementDocument,canReadMovementDocuments,movementDocumentFilePath,
  movementDocumentTransaction,movementDocuments,movementFileMatchesTransaction,
  MOVEMENT_DOCUMENT_MIME,MOVEMENT_DOCUMENT_MAX_BYTES,
} from '../src/domains/conciliacao/movement-documents.js';

async function privateBucketAvailable(storage,{create=false}={}){
  const existing=await storage.getBucket(COMPANY_FILE_BUCKET);
  if(existing.data)return existing.data.public===false;
  if(!create||String(existing.error?.statusCode)!=='404')return false;
  const created=await storage.createBucket(COMPANY_FILE_BUCKET,{public:false});
  if(!created.error)return true;
  const checked=await storage.getBucket(COMPANY_FILE_BUCKET);
  return checked.data?.public===false;
}

const failure=(status,error)=>({status,body:{ok:false,error}});
const result=body=>({status:200,body:{ok:true,...body}});
const sign=(secret,company,actorId,transactionId,kind,file)=>createHmac('sha256',secret)
  .update(JSON.stringify(['bank-document-v1',company,actorId,transactionId,kind,file.path,file.digest,file.name,file.mime,file.size]))
  .digest('hex');

export function verifyMovementFileProof({payload,user,company,secret}){
  if(!['receipt','invoiceFile'].includes(payload?.kind))return true;
  const {transactionId,kind,file,proof}=payload;
  if(!secret||!user.id||!movementFileMatchesTransaction(file,transactionId)||!/^[a-f0-9]{64}$/.test(proof||''))return false;
  return timingSafeEqual(Buffer.from(proof,'hex'),Buffer.from(sign(secret,company,user.id,transactionId,kind,file),'hex'));
}

function fileInput(dataUrl){
  if(typeof dataUrl!=='string'||dataUrl.length>4*Math.ceil(MOVEMENT_DOCUMENT_MAX_BYTES/3)+100)return null;
  const match=/^data:(application\/pdf|image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if(!match)return null;
  const [,mime,source]=match;
  const bytes=Buffer.from(source,'base64');
  if(bytes.length> MOVEMENT_DOCUMENT_MAX_BYTES||bytes.toString('base64')!==source)return null;
  const signature={'application/pdf':'255044462d','image/jpeg':'ffd8ff','image/png':'89504e470d0a1a0a'}[mime];
  return bytes.toString('hex',0,8).startsWith(signature)?{mime,bytes}:null;
}

export async function handleMovementDocumentFile({data,user,body,company,storage,secret}){
  if(!canReadMovementDocuments(user))return failure(403,'Seu perfil não tem acesso aos documentos bancários.');
  const {transactionId,operation,kind,documentId}=body;
  const transaction=movementDocumentTransaction(data,transactionId);
  if(!transaction)return failure(404,'Movimento indisponível.');
  if(operation==='open'){
    const document=movementDocuments(data,transactionId).find(item=>item.id===documentId);
    if(!document?.file||!canReadMovementDocument(user,document.kind)||!movementFileMatchesTransaction(document.file,transactionId))
      return failure(404,'Arquivo indisponível neste movimento.');
    if(!await privateBucketAvailable(storage))return failure(503,'O armazenamento privado está indisponível.');
    const {data:signed,error}=await storage.from(COMPANY_FILE_BUCKET).createSignedUrl(`${company}/${document.file.path}`,300);
    if(error||!signed?.signedUrl)return failure(404,'Arquivo indisponível neste movimento.');
    return result({url:signed.signedUrl});
  }
  if(operation!=='upload'||!['receipt','invoiceFile'].includes(kind))return failure(400,'Informe o tipo de arquivo.');
  if(!canReadMovementDocument(user,kind))return failure(403,'Seu perfil não pode anexar notas fiscais.');
  if(!canDocumentMovement(transaction))return failure(409,'Este movimento foi revertido ou está indisponível.');
  const input=fileInput(body.dataUrl);
  if(!input)return failure(400,'Selecione um PDF ou uma imagem JPEG/PNG válida de até 3 MB.');
  if(!secret)return failure(503,'O armazenamento de documentos está indisponível.');
  const {bytes,mime}=input;
  const name=String(body.fileName||'Documento').replace(/[\u0000-\u001f/\\]/g,' ').trim().slice(0,160)||'Documento';
  const digest=createHash('sha256').update(bytes).digest('hex');
  if(movementDocuments(data,transactionId).some(item=>item.kind===kind&&item.file?.digest===digest))
    return failure(409,'Esse arquivo já está anexado nesta categoria.');
  const path=movementDocumentFilePath(transactionId,digest,MOVEMENT_DOCUMENT_MIME[mime]);
  const file={name,digest,mime,path,size:bytes.length};
  if(!await privateBucketAvailable(storage,{create:true}))return failure(503,'O armazenamento privado está indisponível.');
  const {error}=await storage.from(COMPANY_FILE_BUCKET).upload(`${company}/${path}`,bytes,{contentType:mime,upsert:false});
  if(error&&!['409','Duplicate'].includes(String(error.statusCode||error.error||'')))
    return failure(503,'Não foi possível enviar o arquivo. Tente novamente.');
  return result({file,proof:sign(secret,company,user.id,transactionId,kind,file)});
}
