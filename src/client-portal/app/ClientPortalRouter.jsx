import {PortalPageContent} from "./PortalPageContent.jsx";
import {ClientPortalShell} from "./ClientPortalShell.jsx";
import {usePortalLocation} from "./usePortalLocation.js";
import {PORTAL_PAGES,canOpenPortalPage} from "../navigation.js";
import {navigatePortal,portalProjectPath} from "../routes.js";
import {useHelpTopic} from "../../features/help/HelpContext.jsx";

export function ClientPortalRouter({portalData,permissions={},...sessionProps}) {
  const route=usePortalLocation();
  const page=PORTAL_PAGES.find(item=>item.path===route.page||(route.page==="fotos"&&item.id==="photos"));
  const allowed=canOpenPortalPage(page,permissions);
  const active=page?.id || "unknown";
  useHelpTopic("cliente",page?.help || "cliente_inicio");
  const navigate=id=>{
    const next=PORTAL_PAGES.find(item=>item.id===id);
    if(!canOpenPortalPage(next,permissions))return;
    navigatePortal(portalProjectPath(sessionProps.selectedProject||route.projectId||portalData.project.id,next.path));
  };
  const content=<PortalPageContent active={active} allowed={allowed} portalData={portalData} permissions={permissions} navigate={navigate} onLogout={sessionProps.onLogout}/>;
  return <ClientPortalShell project={portalData.project} active={active} permissions={permissions} onNavigate={navigate} {...sessionProps}>{content}</ClientPortalShell>;
}
