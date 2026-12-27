import {portalApiUrl} from '../company.js';
import {useState} from 'react';
import {Button} from '../../design-system/primitives/Button.jsx';
import {Alert,AlertDescription} from '../../components/ui/alert.jsx';
import {ScopeNote} from '../../design-system/patterns/ScopeNote.jsx';
import {portalPeriod,PORTAL_FINANCE_CONTACT} from '../format.js';
import {usePortalPreview} from '../app/PortalPreviewContext.js';

export function ClientStatementActions({projectId,month,enabled=true,compact=false}){
 const preview=Boolean(usePortalPreview());
 if(preview)enabled=false;
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const download=async share=>{
  if(busy)return;setBusy(true);setError('');setMessage('');
  try{
   const query=new URLSearchParams({format:'pdf',...(month?{month}:{})});
   const response=await fetch(portalApiUrl(`/api/client/projects/${encodeURIComponent(projectId)}/statement?${query}`),{credentials:'same-origin'});
   if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||'Não foi possível preparar o arquivo. Tente novamente.');}
   const name=response.headers.get('Content-Disposition')?.match(/filename="?(prestacao-contas-\d{4}-(?:0[1-9]|1[0-2])\.pdf)"?/i)?.[1]||`prestacao-contas-${month||'atual'}.pdf`;
   const blob=await response.blob();
   const file=new File([blob],name,{type:blob.type});
   if(share&&navigator.canShare?.({files:[file]})){
    await navigator.share({files:[file],title:'Prestação de contas MARCELL',text:'Confira a prestação de contas da obra no PDF.'});
    setMessage('Arquivo entregue ao compartilhamento do aparelho. Confira o destinatário e conclua o envio no aplicativo escolhido.');
   }else{
    const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    setMessage(share?'Este aparelho não compartilha arquivos. O PDF foi baixado.':'PDF baixado.');
   }
  }catch(failure){if(failure.name!=='AbortError')setError(failure.message);}finally{setBusy(false);}
 };
 return <section className="arcd-client-section" aria-label="Prestação de contas"><h3>Prestação de contas em PDF</h3>
 <ScopeNote title="Período do arquivo">{month?portalPeriod(month):'Mês atual, até a data do download'}</ScopeNote>
 {!compact&&<p>O PDF reúne os dados financeiros liberados para esta obra.</p>}
 <div className="arcd-client-actions"><Button disabled={!enabled||busy} loading={busy} onClick={()=>download()}>Baixar prestação de contas</Button>{!compact&&<Button variant="secondary" disabled={!enabled||busy} onClick={()=>download(true)}>Compartilhar PDF</Button>}</div>
 {!compact&&<p className="arcd-client-muted">Baixe o PDF ou compartilhe pelo aparelho. {PORTAL_FINANCE_CONTACT}.</p>}
 {preview&&<p className="arcd-client-muted">Na prévia do administrador o arquivo não é gerado. O cliente baixa pelo próprio acesso.</p>}
 {error&&<Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}{message&&<p role="status">{message}</p>}
 </section>;
}
