import {PortalPageContent} from "./PortalPageContent.jsx";
import {ClientPortalShell} from "./ClientPortalShell.jsx";
import {usePortalLocation} from "./usePortalLocation.js";
import {PORTAL_PAGES,canOpenPortalPage,portalPageByPath} from "../navigation.js";
import {navigatePortal,portalProjectPath} from "../routes.js";
import {useHelpTopic} from "../../features/help/HelpContext.jsx";

export function ClientPortalRouter({portalData,permissions={},...sessionProps}) {
  const route=usePortalLocation();
  const page=portalPageByPath(route.page);
  const allowed=canOpenPortalPage(page,permissions);
  const active=page?.id || "unknown";
  useHelpTopic("cliente",page?.help || "cliente_inicio");
  const navigate=id=>{
    const next=PORTAL_PAGES.find(item=>item.id===id);
    if(!canOpenPortalPage(next,permissions))return;
    navigatePortal(portalProjectPath(sessionProps.selectedProject||route.projectId||portalData.project.id,next.path));
  };
  const content=<PortalPageContent active={active} allowed={allowed} portalData={portalData} permissions={permissions} navigate={navigate} onLogout={sessionProps.onLogout}/>;
  // Sem dado liberado, Administração e equipe sai do menu; o endereço direto continua explicando.
  const hidden=portalData.administrationTeam?.[0]||active==="administration"?[]:["administration"];
  return <ClientPortalShell project={portalData.project} active={active} permissions={permissions} onNavigate={navigate} hiddenPages={hidden} {...sessionProps}>{content}</ClientPortalShell>;
}
