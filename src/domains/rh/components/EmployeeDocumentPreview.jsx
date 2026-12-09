import {Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {employeeDocumentsRequest} from '../../../api.js';
import {Button} from '../../../design-system/primitives/Button.jsx';
import {LoadingState} from '../../../design-system/patterns/LoadingState.jsx';
import {lazyWithCssRetry} from '../../../lib/lazy-with-css-retry.js';
import './employee-document-preview.css';

const PdfDocumentPreview=lazyWithCssRetry(()=>import('../../../components/documents/PdfDocumentPreview.jsx'));

export function EmployeeDocumentPreview({id,employeeId,document,onClose}){
  const heading=useRef(null);
  const [attempt,setAttempt]=useState(0);
  const [resource,setResource]=useState(null);
  const [error,setError]=useState('');
  const [imageLoaded,setImageLoaded]=useState(false);
  const fail=useCallback(()=>setError('Não foi possível exibir o arquivo. Tente novamente ou use Abrir na lista.'),[]);

  useLayoutEffect(()=>{heading.current?.focus();},[]);
  useEffect(()=>{
    let current=true;
    employeeDocumentsRequest({employeeId,documentId:document.id,documentAction:'preview'}).then(result=>{
      if(!current)return;
      if(!result.ok){setError(result.error||'Não foi possível preparar a prévia. Tente novamente.');return;}
      const url=new URL(result.url);
      if(url.protocol!=='https:'||!['application/pdf','image/jpeg','image/png'].includes(result.mime))throw new Error('Prévia inválida');
      setResource({url:url.href,mime:result.mime});
    }).catch(()=>{if(current)fail();});
    return()=>{current=false;};
  },[employeeId,document.id,attempt,fail]);

  function retry(){
    setResource(null);
    setError('');
    setImageLoaded(false);
    setAttempt(value=>value+1);
    heading.current?.focus({preventScroll:true});
  }

  return <section id={id} className="rh-document-preview" aria-labelledby={`${id}-title`}>
    <div className="rh-document-preview__heading">
      <h4 id={`${id}-title`} ref={heading} tabIndex={-1}>Prévia de {document.name}</h4>
      <Button variant="secondary" onClick={onClose}>Fechar prévia</Button>
    </div>
    {error ? <div><p role="status">{error}</p><Button variant="secondary" onClick={retry}>Tentar novamente</Button></div>
      : !resource ? <LoadingState label="prévia do documento"/>
      : resource.mime==='application/pdf' ? <Suspense fallback={<LoadingState label="leitor de PDF"/>}>
        <PdfDocumentPreview url={resource.url} name={document.name} onError={fail}/>
      </Suspense> : <>
        {!imageLoaded&&<LoadingState label="imagem do documento"/>}
        <img className="rh-document-preview__image" src={resource.url} alt={document.name} referrerPolicy="no-referrer" onLoad={()=>setImageLoaded(true)} onError={fail}/>
      </>}
  </section>;
}
