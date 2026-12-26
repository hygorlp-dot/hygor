import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import ErrorBoundary from "./ErrorBoundary";
import { ThemeProvider } from "./design-system/theme/ThemeProvider.jsx";
import {isClientPortalLocation} from "./client-portal/routes.js";
import { instalarCapturaGlobal } from "./observability/global-error-capture.js";
import "./index.css";
import "./design-system/themes/marcell-clean.css";
import "./design-system/themes/marcell-pilot.css";
import "./design-system/themes/marcell-workspaces.css";
import "./design-system/themes/operating-contract.css";
import "./design-system/patterns/kpi-strip.css";
import "./design-system/themes/noite.css";
import "./design-system/themes/vidro-erp.css";
import "./design-system/themes/box-contract.css";
import "./design-system/themes/plataforma.css";
import "./design-system/themes/module-standard.css";
import "./design-system/themes/material.css";
import "./design-system/data/styles.css";
import "./design-system/patterns/submenus.css";
import "./design-system/patterns/disclosure.css";

// Erros fora da renderização (clique, exportação, promessa sem catch) - o
// ErrorBoundary não os vê. Vão para o mesmo relatório ARCD-XXXX.
instalarCapturaGlobal(window);

// Sem AuthGate e sem Auth: não existe mais login de e-mail/senha do Supabase.
// O PIN do próprio app é a credencial, e ele é conferido no servidor, dentro
// de /api/data. O navegador não guarda chave de banco nenhuma.
//
// Escrito com React.createElement em vez de JSX de propósito: não há uma única
// tag "<" neste arquivo, então nada pode ser engolido ao copiar e colar.
// É exatamente no que o JSX vira depois de compilado — mesmo resultado.
//
// O ErrorBoundary fica por fora: assim ele segura até um erro na tela de login,
// em vez de deixar o usuário diante de uma tela branca sem explicação.

const root = ReactDOM.createRoot(document.getElementById("root"));

root.render(
  React.createElement(
    React.StrictMode,
    null,
    React.createElement(ThemeProvider, {themeOverride:isClientPortalLocation(window.location)?"vidro":undefined},
      React.createElement(
        ErrorBoundary,
        null,
        React.createElement(App, null)
      )
    )
  )
);

// Link de revisão exclusivo do servidor local; não integra o build publicado.
if(import.meta.env.DEV&&location.origin==='http://127.0.0.1:4192'&&new URLSearchParams(location.search).get('local-review')==='users'){
  import(/* @vite-ignore */ '/scripts/users-local-review-open.mjs').catch(()=>{});
}
if(import.meta.env.DEV&&location.origin==='http://127.0.0.1:4192'&&new URLSearchParams(location.search).get('local-review')==='account-cash'){
  import(/* @vite-ignore */ '/scripts/finance-account-cash-open.mjs').catch(()=>{});
}
