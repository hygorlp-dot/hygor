import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {gerenciarAcessoPortalCliente} from "../../api";
import {ClientPortalShell} from "../../client-portal/app/ClientPortalShell.jsx";
import {PortalPageContent} from "../../client-portal/app/PortalPageContent.jsx";
import {PortalPreviewContext} from "../../client-portal/app/PortalPreviewContext.js";
import {PORTAL_PAGES,canOpenPortalPage} from "../../client-portal/navigation.js";
import {PORTAL_PROFILE_OPTIONS} from "../../client-portal/profiles.js";
import {Alert,AlertDescription} from "../../components/ui/alert.jsx";
import {EmptyState,ErrorState,LoadingState} from "../../design-system/patterns/FeedbackState.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";
import {Select} from "../../design-system/primitives/Select.jsx";
import "../../client-portal/styles/portal.css";

// Áreas que dependem do login do próprio cliente e não entram na prévia.
const HIDDEN_PAGES=["account"];

/**
 * Prévia do Portal do Cliente para o administrador, dentro da obra. Usa as
 * mesmas telas do portal e a mesma montagem de dados do servidor
 * (operação "view" de client-portal-admin), sem criar acesso nem sessão.
 */
export function ClientPortalPreview({obraId,onClose}) {
  const [profile,setProfile]=useState("owner");
  const [page,setPage]=useState("home");
  const [state,setState]=useState({status:"loading"});
  const [revision,setRevision]=useState(0);
  const headingRef=useRef(null);
  const consultar=useCallback(async(projectId,{month}={})=>{
    const resposta=await gerenciarAcessoPortalCliente({operation:"view",obraId:projectId,profile,...(month?{month}:{})});
    if(resposta.status!==200){
      const failure=new Error(resposta.error||"Não foi possível montar a prévia do portal.");
      failure.code=resposta.code;throw failure;
    }
    return resposta;
  },[profile]);
  useEffect(()=>{
    let active=true;
    setState({status:"loading"});
    consultar(obraId).then(resposta=>{if(active)setState({status:"ready",portal:resposta.portal,permissions:resposta.permissions||{}});})
      .catch(failure=>{if(active)setState({status:"error",error:failure.message,code:failure.code});});
    return ()=>{active=false;};
  },[obraId,consultar,revision]);
  useEffect(()=>{headingRef.current?.focus();},[]);
  const preview=useMemo(()=>({loadDashboard:consultar}),[consultar]);
  const permissions=state.permissions||{};
  const current=PORTAL_PAGES.find(item=>item.id===page);
  const allowed=!HIDDEN_PAGES.includes(page)&&canOpenPortalPage(current,permissions);
  const navigate=id=>{
    const next=PORTAL_PAGES.find(item=>item.id===id);
    if(!HIDDEN_PAGES.includes(id)&&canOpenPortalPage(next,permissions))setPage(id);
  };
  const profileLabel=PORTAL_PROFILE_OPTIONS.find(item=>item.value===profile)?.label||"";
  return <section className="arcd-client-preview" aria-labelledby="arcd-client-preview-title">
    <div className="arcd-client-preview__bar">
      <div className="arcd-client-preview__intro">
        <h2 id="arcd-client-preview-title" ref={headingRef} tabIndex={-1}>Prévia do portal do cliente</h2>
        <p>É o que um cliente com o perfil escolhido consulta nesta obra agora, com os dados já publicados.</p>
      </div>
      <Select label="Ver como" value={profile} options={PORTAL_PROFILE_OPTIONS} onChange={event=>{setProfile(event.target.value);setPage("home");}}/>
      <Button variant="secondary" onClick={onClose}>Voltar à configuração</Button>
    </div>
    <Alert><AlertDescription>Somente consulta. Fotos, anexos e a prestação de contas em PDF abrem apenas no acesso do cliente. Registros liberados para uma pessoa específica não aparecem na prévia.</AlertDescription></Alert>
    {state.status==="loading"&&<LoadingState label="prévia do portal"/>}
    {state.status==="error"&&(state.code==="PORTAL_NOT_PUBLISHED"||state.code==="PORTAL_SUSPENDED"
      ?<EmptyState title={state.code==="PORTAL_SUSPENDED"?"Portal desativado":"Nada publicado ainda"} description={state.error}/>
      :<ErrorState title="Não foi possível montar a prévia" description={state.error} action={<Button onClick={()=>setRevision(value=>value+1)}>Tentar novamente</Button>}/>)}
    {state.status==="ready"&&<PortalPreviewContext.Provider value={preview}>
      <div className="arcd-client-preview__frame" aria-label={`Portal como ${profileLabel}`}>
        <ClientPortalShell project={state.portal.project} active={allowed?page:"unknown"} permissions={permissions} onNavigate={navigate} hiddenPages={HIDDEN_PAGES}
          projects={[]} selectedProject={obraId} onRefresh={()=>setRevision(value=>value+1)}>
          <PortalPageContent active={page} allowed={allowed} portalData={state.portal} permissions={permissions} navigate={navigate}/>
        </ClientPortalShell>
      </div>
    </PortalPreviewContext.Provider>}
  </section>;
}
