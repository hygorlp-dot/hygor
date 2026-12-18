import { Suspense, useEffect, useMemo, useState } from "react";
import {listarPerfis,restaurarSessaoEmail} from "../api.js";
import LoginScreen from "../components/login/LoginScreen.jsx";
import {Spinner} from '../design-system/primitives/Spinner.jsx';
import {HelpProvider} from '../features/help/HelpContext.jsx';
import {activeCompany} from "../lib/company-scope.js";
import {portalLoginUrl} from "../client-portal/routes.js";
import { lazyWithCssRetry as lazy } from "../lib/lazy-with-css-retry.js";

// A área de trabalho só é importada depois que a API entrega uma sessão.
const LegacyApp = lazy(() => import("./legacy/LegacyApp.jsx"));

function RouteLoading() {
  const [visible,setVisible]=useState(false);
  useEffect(()=>{const timer=setTimeout(()=>setVisible(true),200);return()=>clearTimeout(timer);},[]);
  if(!visible)return null;
  return <main className="route-loading" aria-label="Carregamento do MARCELL">
    <img src="/brand/marcell/full-azul.svg" alt="MARCELL"/>
    <Spinner label="Carregando MARCELL"/>
    <p>Aguarde o carregamento do sistema…</p>
  </main>;
}

export default function OperationalApp() {
  const [companyId,setCompanyId] = useState(activeCompany);
  useEffect(() => {
    const tituloAnterior = document.title;
    document.title = "MARCELL";
    return () => { document.title = tituloAnterior; };
  }, []);

  return <CompanyApp key={companyId} onCompanyChanged={setCompanyId}/>;
}

function CompanyApp({onCompanyChanged}) {
  // O link antigo com token (?portal=) foi aposentado em 15/12/2026: quem o
  // abrir vai para o login individual do portal do cliente.
  const linkAntigoDoPortal = useMemo(()=>new URLSearchParams(window.location.search).has("portal"),[]);
  const [loading, setLoading] = useState(true);
  const [erroInicial, setErroInicial] = useState("");
  const [firstSetup, setFirstSetup] = useState(false);
  const [session, setSession] = useState(null);

  useEffect(() => {
    if (linkAntigoDoPortal) { window.location.replace(portalLoginUrl(window.location)); return; }
    let vivo = true;
    (async () => {
      try {
        const restaurada = await restaurarSessaoEmail();
        if (!vivo) return;
        if (restaurada.ok) {
          setSession({usuario:restaurada.usuario,data:restaurada.data});
          return;
        }
        const perfis = await listarPerfis();
        if (!vivo) return;
        if (perfis.erro) setErroInicial(perfis.erro);
        if (perfis.precisaSetup) setFirstSetup(true);
      } catch (err) {
        console.error(err);
      } finally {
        if (vivo) setLoading(false);
      }
    })();
    return () => { vivo = false; };
  }, [linkAntigoDoPortal]);

  if (linkAntigoDoPortal) return <RouteLoading/>;
  if (loading) return <RouteLoading/>;
  if (!session) return <LoginScreen
    onLogin={(usuario,data)=>setSession({usuario,data})}
    erroInicial={erroInicial}
    precisaSetup={firstSetup}
  />;
  return <Suspense fallback={<RouteLoading/>}>
    <HelpProvider>
      <LegacyApp key={session.usuario?.role} session={session} onProfileChanged={setSession} onCompanyChanged={onCompanyChanged} onSessionEnded={()=>setSession(null)}/>
    </HelpProvider>
  </Suspense>;
}
