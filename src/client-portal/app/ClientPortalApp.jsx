import {useCallback, useEffect, useRef, useState} from "react";
import {ClientPortalLogin} from "../auth/ClientPortalLogin.jsx";
import {readClientPortalDashboard, readClientPortalSession, logoutClientPortal} from "../services/clientPortalApi.js";
import {ClientPortalLoading} from "./ClientPortalLoading.jsx";
import {ClientPortalRouter} from "./ClientPortalRouter.jsx";
import {usePortalLocation} from "./usePortalLocation.js";
import {navigatePortal, portalProjectPath} from "../routes.js";
import {HelpProvider} from "../../features/help/HelpContext.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";
import {ErrorState, EmptyState} from "../../design-system/patterns/FeedbackState.jsx";

export default function ClientPortalApp(props) {
  return <div className="arcd-themed-canvas"><HelpProvider><PortalSession {...props}/></HelpProvider></div>;
}

function PortalSession({session, portalData}) {
  const route=usePortalLocation();
  const [remoteSession,setRemoteSession]=useState(session || null);
  const [checking,setChecking]=useState(!session);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [result,setResult]=useState(null);
  const [revision,setRevision]=useState(0);
  const [logoutBusy,setLogoutBusy]=useState(false);
  const requestVersion=useRef(0);
  const current=useRef(remoteSession);
  current.current=remoteSession;
  const selectedProject=route.projectId || remoteSession?.projects?.[0]?.projectId || "";
  const membership=remoteSession?.projects?.find(item=>item.projectId===selectedProject);
  const hasMembership=Boolean(membership),hasSession=Boolean(remoteSession);
  const expire=useCallback(()=>{
    requestVersion.current++;
    setRemoteSession(null);setResult(null);setChecking(false);setNotice("");
    setError("Sua sessão terminou. Entre novamente para continuar.");
  },[]);
  // reload=false é a checagem periódica: só valida a sessão, sem refazer o painel.
  const refresh=useCallback(async({reload=true}={})=>{
    const version=++requestVersion.current;
    if(reload){setChecking(true);setError("");setNotice("");}
    try {
      const next=await readClientPortalSession();
      if(version!==requestVersion.current)return;
      const changed=JSON.stringify(next)!==JSON.stringify(current.current);
      setNotice("");
      if(changed)setRemoteSession(next);
      if(reload||changed)setRevision(value=>value+1);
    } catch(failure) {
      if(version!==requestVersion.current)return;
      if(failure.status!==401)setNotice(failure.message);
      else if(current.current)expire();
      else {setRemoteSession(null);setResult(null);}
    } finally {if(version===requestVersion.current)setChecking(false);}
  },[expire]);
  useEffect(()=>{
    if(!session)void refresh();
    return ()=>{requestVersion.current++;};
  },[session,refresh]);
  useEffect(()=>{
    if(session||!hasSession)return;
    const check=()=>{if(document.visibilityState==="visible")void refresh({reload:false});};
    window.addEventListener("focus",check);
    const timer=setInterval(check,60000);
    return ()=>{window.removeEventListener("focus",check);clearInterval(timer);};
  },[session,hasSession,refresh]);
  useEffect(()=>{
    if(remoteSession && !route.projectId && selectedProject && route.page==="home")navigatePortal(portalProjectPath(selectedProject),{replace:true});
  },[remoteSession,route.projectId,route.page,selectedProject]);
  useEffect(()=>{
    if(portalData||!hasMembership)return;
    let active=true;
    setError("");
    readClientPortalDashboard(selectedProject).then(response=>{
      if(active)setResult({projectId:selectedProject,portal:response.portal});
    }).catch(failure=>{
      if(!active)return;
      if(failure.status===401)expire();
      else setError(failure.message);
    });
    return ()=>{active=false;};
  },[selectedProject,hasMembership,portalData,revision,expire]);
  const logout=async()=>{
    if(logoutBusy)return;
    setLogoutBusy(true);setError("");
    try {
      await logoutClientPortal();
      requestVersion.current++;
      setRemoteSession(null);setResult(null);
      navigatePortal("/cliente",{replace:true});
    } catch(failure) {setError(failure.message);}
    finally {setLogoutBusy(false);}
  };
  if(checking&&!remoteSession)return <ClientPortalLoading/>;
  const panel=(Feedback,title,description,actions)=><main className="arcd-client-loading"><div className="arcd-material-panel"><Feedback title={title} description={description} action={<div className="arcd-client-actions">{actions}{remoteSession&&<Button variant="secondary" onClick={logout} disabled={logoutBusy}>Sair do portal</Button>}</div>}/></div></main>;
  if(!remoteSession)return notice?panel(ErrorState,"Não foi possível abrir o portal",notice,<Button onClick={()=>refresh()}>Tentar novamente</Button>):<ClientPortalLogin onAuthenticated={()=>refresh()} initialError={error}/>;
  const reload=()=>setRevision(value=>value+1);
  const common={projects:remoteSession.projects||[],selectedProject,onSelectProject:id=>{setResult(null);setError("");navigatePortal(portalProjectPath(id));},onLogout:logout,logoutBusy,onRefresh:reload};
  const others=skip=>common.projects.filter(project=>project.projectId!==skip).map(project=><Button key={project.projectId} variant={skip?"secondary":undefined} onClick={()=>common.onSelectProject(project.projectId)}>Abrir {project.name||project.projectId}</Button>);
  if(!portalData && (!selectedProject||!membership||route.page==="unknown"))return panel(EmptyState,!selectedProject?"Nenhuma obra disponível":"Obra indisponível","Peça à equipe responsável para conferir seu vínculo e a publicação da obra.",others());
  const data=portalData || (result?.projectId===selectedProject ? result.portal : null);
  if(error&&!data)return panel(ErrorState,"Não foi possível abrir sua obra",error,<><Button onClick={reload}>Tentar novamente</Button>{others(selectedProject)}</>);
  if(!data)return <ClientPortalLoading/>;
  return <ClientPortalRouter key={selectedProject} portalData={data} permissions={membership?.permissions || session?.permissions || {}} {...common} error={error||notice}/>;
}
