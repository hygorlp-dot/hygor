import {createContext,useContext} from "react";

// Prévia do administrador dentro do ERP: não existe sessão de cliente, então
// as telas do portal consultam o servidor pelo carregador recebido aqui e não
// oferecem ações que dependem do login do cliente (conta, PDF, saída).
export const PortalPreviewContext=createContext(null);
export const usePortalPreview=()=>useContext(PortalPreviewContext);
