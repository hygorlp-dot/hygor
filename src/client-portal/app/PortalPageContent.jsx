import {ClientDashboard} from "../pages/ClientDashboard.jsx";
import {ClientDecisionsPage} from "../pages/ClientDecisionsPage.jsx";
import {ClientFinancialPage} from "../pages/ClientFinancialPage.jsx";
import {ClientProgressPage} from "../pages/ClientProgressPage.jsx";
import {ClientDocumentsPage} from "../pages/ClientDocumentsPage.jsx";
import {ClientTransparencyPage} from "../pages/ClientTransparencyPage.jsx";
import {ClientPhotosPage} from "../pages/ClientPhotosPage.jsx";
import {ClientCostsPage} from "../pages/ClientCostsPage.jsx";
import {ClientBudgetPage} from "../pages/ClientBudgetPage.jsx";
import {ClientAdministrationTeamPage} from '../pages/ClientAdministrationTeamPage.jsx';
import {ClientInvoicesPage,ClientPurchasesPage} from "../pages/ClientPurchasesPage.jsx";
import {ClientCashPage} from "../pages/ClientTransparencyPage.jsx";
import {ClientAccountPage} from "../pages/ClientAccountPage.jsx";
import {EmptyState} from "../../design-system/patterns/FeedbackState.jsx";
import {Button} from "../../design-system/primitives/Button.jsx";

/** Tela do portal para a aba ativa. Usada pelo portal do cliente e pela prévia do administrador. */
export function PortalPageContent({active,allowed,portalData,permissions={},navigate,onLogout}) {
  return !allowed ? <EmptyState title="Área indisponível" description="Seu acesso não permite consultar esta área. Escolha uma das opções disponíveis." action={<Button onClick={()=>navigate("home")}>Voltar ao início</Button>}/>
    : active==="photos" ? <ClientPhotosPage data={portalData}/>
    : active==="costs" ? <ClientCostsPage data={portalData}/>
    : active==="budget" ? <ClientBudgetPage data={portalData}/>
    : active==='administration' ? <ClientAdministrationTeamPage data={portalData} permissions={permissions}/>
    : active==="cash" ? <ClientCashPage data={portalData}/>
    : active==="purchases" ? <ClientPurchasesPage data={portalData} onNavigate={navigate}/>
    : active==="invoices" ? <ClientInvoicesPage data={portalData}/>
    : active==="home" ? <ClientDashboard data={portalData} permissions={permissions} onNavigate={navigate}/>
      : active==="progress" ? <ClientProgressPage data={portalData}/>
        : active==="decisions" ? <ClientDecisionsPage data={portalData}/>
          : active==="documents" ? <ClientDocumentsPage data={portalData}/>
            : active==="transparency" ? <ClientTransparencyPage data={portalData} permissions={permissions}/>
              : active==="account" ? <ClientAccountPage onSessionEnded={onLogout}/>
                : <ClientFinancialPage data={portalData} permissions={permissions}/>;
}
