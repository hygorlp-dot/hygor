import {TaskDisclosure} from '../design-system/patterns/TaskDisclosure.jsx';
import {DialogSurface} from '../design-system/primitives/Dialog.jsx';
export {LoadingState} from '../design-system/patterns/LoadingState.jsx';
// Declarações extraídas literalmente da entrada legada; não importar LegacyApp aqui.
import { C, semanticToneFromLegacyColor } from "./palette.js";
import { compactNumber } from "./format.js";
import { digitsOnly as soDigitos } from "../domains/data/brazilian-documents";
import { consultarCNPJReceita } from "../api";
import { Children, useId } from "react";
import { Button as SharedUiButton } from "../components/ui/button.jsx";
import { legacyButtonRole } from "../design-system/primitives/button-contract.js";
import { Textarea as SharedTextarea } from "../design-system/primitives/Textarea.jsx";
import { Input as DesignSystemInput } from "../design-system/primitives/Input.jsx";
import { useState } from "react";
import { Select as DesignSystemSelect, SelectControl } from "../design-system/primitives/Select.jsx";
import { useRef } from "react";
import { useEffect } from "react";


// Consulta pública de CNPJ (BrasilAPI - gratuita, sem chave). Devolve os campos
// já normalizados para o app, ou lança erro com mensagem amigável. Não guarda
// nada; é só leitura da base pública da Receita.
export const buscarCNPJ = async (cnpjBruto) => {
  const cnpj = soDigitos(cnpjBruto);
  if (cnpj.length !== 14) throw new Error("CNPJ deve ter 14 dígitos.");
  const resp = await consultarCNPJReceita(cnpj);
  if (!resp.ok) throw new Error(resp.error || "Não consegui consultar o CNPJ agora. Tente novamente.");
  const d = resp.data || {};
  const cidade = d.municipio || "";
  const uf = d.uf || "";
  const enderecoPartes = [d.descricao_tipo_de_logradouro, d.logradouro, d.numero].filter(Boolean).join(" ");
  const bairro = d.bairro ? `, ${d.bairro}` : "";
  const cidadeUf = [cidade, uf].filter(Boolean).join(" - ");
  // CNAEs: o principal e os secundarios. E daqui que da pra deduzir o ramo
  // de fornecimento sem o usuario marcar na mao.
  const cnaes = [
    { codigo: String(d.cnae_fiscal || ""), descricao: d.cnae_fiscal_descricao || "" },
    ...(Array.isArray(d.cnaes_secundarios) ? d.cnaes_secundarios.map(c => ({
      codigo: String(c.codigo || ""), descricao: c.descricao || "",
    })) : []),
  ].filter(c => c.codigo || c.descricao);

  return {
    razaoSocial: d.razao_social || "",
    nomeFantasia: d.nome_fantasia || "",
    // Nome de exibição: fantasia se houver, senão razão social.
    nome: d.nome_fantasia || d.razao_social || "",
    telefone: d.ddd_telefone_1 || "",
    email: d.email || "",
    cidade, uf, cidadeUf,
    endereco: [enderecoPartes + bairro, cidadeUf, d.cep ? `CEP ${d.cep}` : ""].filter(Boolean).join(", "),
    // Partes separadas do endereco, para preencher campo a campo.
    logradouro: [d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(" ").trim(),
    numero: d.numero || "",
    complemento: d.complemento || "",
    bairro: d.bairro || "",
    cep: d.cep || "",
    situacao: d.descricao_situacao_cadastral || "",
    atividade: d.cnae_fiscal_descricao || "",
    cnaes,
    abertura: d.data_inicio_atividade || "",
  };
};


//
// UI base
//

/** @param {{n:string, s?:number, color?:string}} props */
export function Ic({ n, s = 16, color }) {
  // Icones em SVG (feather-style). Antes eram emojis, que o build do Vercel
  // apaga - por isso sumiam na tela. SVG e ASCII puro: aparece sempre, tem
  // contraste, herda a cor via --ic-color ou a prop color.
  const P = {
    // --- Navegação e objetos principais ---
    home:     "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10",  // casa (dashboard/painel)
    building: "M3 21h18 M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16 M9 7h1 M9 11h1 M9 15h1 M14 7h1 M14 11h1 M14 15h1", // prédio (obras)
    users:    "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75", // várias pessoas (equipe)
    user:     "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", // uma pessoa (cliente/lead)
    handshake:"M11 17l2 2a1 1 0 0 0 3-3 M14 14l2.5 2.5a1 1 0 0 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 0 1-1.41 0l-2.12-2.12a1 1 0 0 0-1.41 0L3 12 M18 3l3 3-3 3 M3 21l3-3", // parceria (parceiros)
    clock:    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2",
    half:     "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 2v20 M12 7h5 M12 12h7 M12 17h5", // meio período
    more:     "M3.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0 M10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0 M17.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0", // três pontos (menu "Mais ações")
    smartphone:"M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M12 18h.01", // celular (app de ponto da obra)
    refresh:  "M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0 1 14.85-3.36L23 10 M1 14l4.64 4.36A9 9 0 0 0 20.49 15",
    // --- Gráficos e dados ---
    chart:    "M18 20V10 M12 20V4 M6 20v-6",           // barras (dashboard)
    funnel:   "M3 4h18l-7 8v7l-4 2v-9z",               // funil (funil de vendas)
    trending: "M23 6l-9.5 9.5-5-5L1 18 M17 6h6v6",     // linha subindo (metas/KPIs/relatórios)
    target:   "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", // alvo (medição/metas)
    ruler:    "M3 15l6-6 M6 12l2 2 M9 9l2 2 M16 3l5 5L8 21l-5-5z", // régua/trena (medição de obra)
    // --- Dinheiro ---
    dollar:   "M12 1v22 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6", // cifrão (financeiro)
    wallet:   "M20 12V8H6a2 2 0 0 1 0-4h12v4 M4 6v12a2 2 0 0 0 2 2h14v-4 M18 12a2 2 0 0 0 0 4h4v-4z", // carteira (folha/caixa)
    receipt:  "M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1z M8 7h8 M8 11h8 M8 15h5", // recibo (pagamento/conciliação)
    // --- Documentos ---
    file:     "M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M13 2v7h7",       // arquivo (documento genérico)
    folder:   "M3 5h6l2 2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
    fileText: "M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M13 2v7h7 M8 13h8 M8 17h8 M8 9h2", // documento com texto (orçamento/proposta/contrato)
    clipboard:"M9 2h6a1 1 0 0 1 1 1v2H8V3a1 1 0 0 1 1-1z M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2 M9 13l2 2 4-4", // prancheta com check (diário de obra/tarefas)
    box:      "M21 8l-9-5-9 5 9 5 9-5z M3 8v8l9 5 9-5V8 M12 13v8", // caixa (estoque)
    cart:     "M9 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M20 22a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6", // carrinho (compras)
    // --- Ações ---
    plus:     "M12 5v14 M5 12h14",
    edit:     "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7 M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z",
    trash:    "M3 6h18 M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M10 11v6 M14 11v6",
    x:        "M18 6L6 18 M6 6l12 12",
    logout:   "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9", // porta com seta (sair do sistema)
    archive:  "M21 8v13H3V8 M1 3h22v5H1z M10 12h4", // caixa de arquivo (obras e pessoas arquivadas)
    sliders:  "M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6", // controles (ajustes)
    key:      "M21 2l-2 2 M15.5 7.5l3 3L22 7l-3-3 M11.39 11.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78z M11.39 11.61L15.5 7.5", // chave (integração)
    list:     "M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01", // lista (cadastros)
    check:    "M20 6L9 17l-5-5",
    mail:     "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6",
    lock:     "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M7 11V7a5 5 0 0 1 10 0v4",
    unlock:   "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M7 11V7a5 5 0 0 1 9.9-1",
    download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
    copy:     "M9 9h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2z M5 15H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1",
    search:   "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35",
    calendar: "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M16 2v4 M8 2v4 M3 10h18",
    alert:    "M12 2 1 21h22L12 2z M12 9v4 M12 17h.01",
    info:     "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 10v7 M12 7h.01",
    settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
    phone:    "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z",
    ia:       "M12 2a3 3 0 0 0-3 3 3 3 0 0 0-3 3v1a3 3 0 0 0 0 6v1a3 3 0 0 0 3 3 3 3 0 0 0 6 0 3 3 0 0 0 3-3v-1a3 3 0 0 0 0-6V8a3 3 0 0 0-3-3 3 3 0 0 0-3-3z M12 2v20", // cérebro (IA)
    briefcase:"M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M2 13h20", // maleta (rescisão/comercial)
    wrench:   "M14.7 6.3a4 4 0 0 1-5.4 5.4l-6 6a2 2 0 1 0 3 3l6-6a4 4 0 0 1 5.4-5.4l-2.7 2.7 1.4 1.4 2.7-2.7", // chave (equipamentos)
    eye:      "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    layers:   "M12 2L2 7l10 5 10-5-10-5z M2 12l10 5 10-5 M2 17l10 5 10-5",
    camera:   "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z M12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    upload:   "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M17 8l-5-5-5 5 M12 3v12",
    link:     "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.8 1.7 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
    chevL:    "M15 18l-6-6 6-6",
    chevR:    "M9 18l6-6-6-6",
    chevron:  "M6 9l6 6 6-6",
    chevUp:   "M18 15l-6-6-6 6",
    cornerDownRight: "M15 10l5 5-5 5 M4 4v7a4 4 0 0 0 4 4h12", // seta que desce e vira à direita (criar subnível)
    star:     "M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14 2 9.27l6.91-1.01z", // favorito
    // --- Clima (resumo diário) ---
    sun:      "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M12 1L12 3 M12 21L12 23 M4.22 4.22L5.64 5.64 M18.36 18.36L19.78 19.78 M1 12L3 12 M21 12L23 12 M4.22 19.78L5.64 18.36 M18.36 5.64L19.78 4.22",
    cloud:    "M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z",
    cloudRain:"M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25 M16 13L16 21 M8 13L8 21 M12 15L12 23",
    zap:      "M13 2L3 14L12 14L11 22L21 10L12 10L13 2Z",
    attach:   "M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48", // clipe de papel (anexar arquivo no chat)
  };
  // Aliases: nomes antigos que apontam para glifos do catálogo, para não quebrar
  // usos espalhados. money/pay = cifrão; brain = ia; terc = users; week = agenda;
  // medicoes = régua (medição de obra).
  P.money = P.dollar; P.pay = P.dollar; P.brain = P.ia; P.robot = P.ia;
  P.terc = P.users; P.week = P.calendar; P.medicoes = P.ruler; P.chevronRight = P.chevR;
  const d = P[n];
  if (!d) {
    // fallback discreto: um ponto, nao um traco solto
    return (
      <span aria-hidden="true" style={{
        width:s+4, height:s+4, display:"inline-flex", alignItems:"center",
        justifyContent:"center", color: color || "var(--ic-color, currentColor)",
      }}>
        <svg width={s*0.4} height={s*0.4} viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="currentColor"/></svg>
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="arcd-icon" data-icon-size={s<=13?"sm":s>=20?"lg":"md"} style={{
      width:s+4, height:s+4, display:"inline-flex", alignItems:"center",
      justifyContent:"center", color: color || "var(--ic-color, currentColor)",
      flexShrink:0,
    }}>
      <svg width={s} height={s} viewBox="0 0 24 24" fill="none"
           stroke="currentColor" strokeWidth="2"
           strokeLinecap="round" strokeLinejoin="round">
        {d.split(" M").map((seg, i) => (
          <path key={i} d={i === 0 ? seg : "M" + seg}/>
        ))}
      </svg>
    </span>
  );
}


export const SIGLAS_UI = new Set([
  "MARCELL", "BDI", "CBO", "CLT", "CEP", "CFO", "CNPJ", "CPF", "CUB", "DRE", "EBITDA", "FGTS", "IRRF",
  "FVM", "FVS", "IA", "INSS", "ISS", "MO", "NFS-E", "ORSE", "PDF",
  "PIN", "RDO", "RG", "SINAPI", "SLA", "UF", "URL", "VR", "VT", "PIS", "COFINS", "CSLL", "IR",
]);


export function textoUi(valor) {
  if (typeof valor !== "string") return valor;
  const letras = valor.match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g);
  if (!letras?.length || !letras.every(letra => letra === letra.toUpperCase())) return valor;

  let primeiraPalavra = true;
  return valor.toLowerCase().replace(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ]+)*/g, palavra => {
    const sigla = palavra.toUpperCase();
    if (SIGLAS_UI.has(sigla)) return sigla;
    if (primeiraPalavra) {
      primeiraPalavra = false;
      return palavra.charAt(0).toUpperCase() + palavra.slice(1);
    }
    return palavra;
  });
}


export function conteudoUi(children) {
  return Children.map(children, child => typeof child === "string" ? textoUi(child) : child);
}


/** @param {import("react").ButtonHTMLAttributes<HTMLButtonElement> & {v?:string, size?:string, full?:boolean, loading?:boolean|string, iconOnly?:boolean, ariaLabel?:string}} props */
export function Btn({ children, onClick, v = "primary", size = "md", full = false, disabled = false, loading = false, iconOnly = false, type = "button", style = {}, className = "", title, ariaLabel, ...props }) {
  return <SharedUiButton {...props} type={type} variant={legacyButtonRole(v)} size={iconOnly?"icon":size}
    className={`arcd-btn ${className}`.trim()} data-variant={v} data-size={size} data-icon-only={iconOnly}
    title={title} aria-label={ariaLabel||props['aria-label']||(iconOnly?title:undefined)} disabled={disabled} loading={loading}
    loadingLabel={typeof loading==="string"?textoUi(loading):"Processando…"} onClick={onClick}
    style={{width:full?"100%":"auto","--ic-color":"currentColor",...style}}>{conteudoUi(children)}</SharedUiButton>;
}


/** @param {{label?:string, value?:string|number|null, onChange:(value:string)=>void, type?:string, inputMode?:import("react").HTMLAttributes<HTMLInputElement>["inputMode"], placeholder?:string, max?:number|string, min?:number|string, disabled?:boolean, multiline?:boolean, inputRef?:import("react").Ref<HTMLInputElement|HTMLTextAreaElement>, error?:string, description?:string, autoComplete?:string}} props */
export function Inp({ label, value, onChange, type = "text", inputMode, placeholder = "", max, min, disabled = false, multiline = false, inputRef = null, error = "", description, autoComplete }) {
  const Control=multiline?SharedTextarea:DesignSystemInput;
  return <Control fieldClassName="arcd-legacy-field" className="arcd-field-control" label={label?textoUi(label):undefined}
    ref={inputRef} type={multiline?undefined:type} value={value??""} onChange={event=>onChange(event.target.value)}
    placeholder={placeholder} inputMode={inputMode} max={max} min={min} disabled={disabled} rows={multiline?3:undefined} error={error}
    description={description} autoComplete={autoComplete}/>;
}


export function CampoCNPJ({ label = "CNPJ", value, onChange, onEncontrado, disabled = false, error = "", description = "14 dígitos, com ou sem pontuação. Ao sair do campo, os dados da Receita são buscados." }) {
  const errorId = useId();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState(false);

  const consultar = async () => {
    setErro(""); setOk(false);
    if (soDigitos(value).length !== 14) { setErro("Digite os 14 digitos do CNPJ."); return; }
    setCarregando(true);
    try {
      const dados = await buscarCNPJ(value);
      onEncontrado && onEncontrado(dados);
      setOk(true);
      if (dados.situacao && dados.situacao.toUpperCase() !== "ATIVA")
        setErro(`Atenção: situação cadastral "${dados.situacao}".`);
    } catch (e) {
      setErro(e.message || "Não foi possível consultar.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div>
      <div className="arcd-lookup-field__row">
        <DesignSystemInput label={label?textoUi(label):undefined} value={value==null?"":value}
          onChange={e=>{onChange(e.target.value);setOk(false);setErro("");}}
          onBlur={()=>{if(soDigitos(value).length===14)consultar();}}
          disabled={disabled||carregando} aria-invalid={Boolean(erro||error)}
          aria-describedby={[description?`${errorId}-formato`:"",error?errorId:""].filter(Boolean).join(" ")||undefined}/>
        <SharedUiButton type="button" variant="secondary" onMouseDown={e=>e.preventDefault()} onClick={consultar} disabled={carregando||disabled}>
          {carregando?"Buscando...":"Buscar"}
        </SharedUiButton>
      </div>
      {description && <div id={`${errorId}-formato`} className="arcd-field__description">{description}</div>}
      {error && <div id={errorId} className="arcd-field__error" role="alert">{error}</div>}
      {erro && <span style={{ fontSize:"var(--arcd-type-label)", color: erro.startsWith("Atencao") ? C.orange : C.red }}>{erro}</span>}
      {ok && !erro && <span style={{ fontSize:"var(--arcd-type-label)", color: C.green }}>Dados preenchidos pela Receita.</span>}
    </div>
  );
}


/** @param {{label?:string, value?:string|number|null, onChange:(value:string)=>void, options?:{v:string|number,l:string,disabled?:boolean}[], disabled?:boolean, error?:string, description?:string, "aria-label"?:string}} props */
export function Sel({ label, value, onChange, options = [], disabled = false, error = "", description, 'aria-label': ariaLabel }) {
  return <DesignSystemSelect fieldClassName="arcd-legacy-field" className="arcd-field-control" label={label?textoUi(label):undefined} description={description}
    aria-label={ariaLabel||(label?textoUi(label):undefined)} value={value??""} onChange={event=>onChange(event.target.value)} disabled={disabled} error={error}>
    {options.map(option=><option key={String(option.v)} value={option.v} disabled={option.disabled}>{option.l}</option>)}
  </DesignSystemSelect>;
}


// Botão que abre um menu de opções, para listas longas onde o <select> nativo
// fica pouco legível (ex.: etapas do funil comercial).
export function SelBtn({ label, value, onChange, options = [], disabled = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const aoClicarFora = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", aoClicarFora);
    return () => document.removeEventListener("mousedown", aoClicarFora);
  }, [open]);
  const atual = options.find(o => String(o.v) === String(value ?? ""));
  return (
    <div ref={ref} style={{ position: "relative", display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)" }}>
      {label && <span className="arcd-field__label" style={{
        color: "var(--arcd-text-primary)", fontSize:"var(--arcd-type-label)", fontWeight:600, letterSpacing: 0.1,
        fontFamily: "var(--arcd-font-sans)",
      }}>{textoUi(label)}</span>}
      <button type="button" disabled={disabled} onClick={() => setOpen(v => !v)}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--arcd-space-2)",
          background: disabled ? "var(--arcd-surface-card)" : "var(--arcd-surface-page)", border: `1.5px solid var(--arcd-border-subtle)`, color: "var(--arcd-text-primary)",
          padding: "var(--arcd-space-2) var(--arcd-space-2)", borderRadius: "var(--arcd-radius-control)", fontSize: "var(--arcd-type-control)", cursor: disabled ? "default" : "pointer",
          fontFamily: "var(--arcd-font-sans)", textAlign: "left",
        }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{atual?.l || "Selecione"}</span>
        <Ic n="chevron" s={12} color={C.muted}/>
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0, marginTop: "var(--arcd-space-1)", zIndex: 20,
          background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius: "var(--arcd-box-radius)",
          boxShadow: "var(--arcd-shadow-hairline)", maxHeight: 260, overflowY: "auto", padding: "var(--arcd-space-1)",
        }}>
          {options.map(o => {
            const selecionada = String(o.v) === String(value ?? "");
            return (
              <button key={String(o.v)} type="button" onClick={() => { onChange(o.v); setOpen(false); }}
                style={{
                  width: "100%", textAlign: "left", padding: "var(--arcd-space-2) var(--arcd-space-2)", borderRadius: "var(--arcd-radius-control)", border: 0,
                  background: selecionada ? `${C.blue}14` : "transparent",
                  color: selecionada ? C.blue : "var(--arcd-text-primary)", fontWeight: selecionada ? 600 : 500,
                  fontSize: "var(--arcd-type-control)", cursor: "pointer", fontFamily: "var(--arcd-font-sans)",
                }}>
                {o.l}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}


// tone (neutral, info, success, warning, danger) usa os tokens de estado do tema, com
// superfície própria em cada tema. Sem tone, a cor recebida segue como antes; uma cor
// por variável CSS ganha fundo por color-mix, já que var(...) não aceita sufixo de opacidade.
export const BADGE_TONES = Object.freeze(["neutral", "info", "success", "warning", "danger"]);
/** @param {{tone?: string, color?: string}} [options] */
export function badgeColors({ tone, color = C.yellow } = {}) {
  if (BADGE_TONES.includes(tone)) return { color: `var(--arcd-${tone}-text)`, background: `var(--arcd-${tone}-surface)` };
  const background = String(color).startsWith("var(") ? `color-mix(in srgb, ${color} 12%, transparent)` : `${color}1F`;
  return { color, background };
}
/** @param {{children?: any, color?: string, tone?: "neutral"|"info"|"success"|"warning"|"danger"}} props */
export function Badge({ children, color = C.yellow, tone }) {
  const cores = badgeColors({ tone, color });
  return (
    <span data-tone={BADGE_TONES.includes(tone) ? tone : undefined} style={{
      display: "inline-flex",
      alignItems: "center",
      gap: "var(--arcd-space-1)",
      padding: "var(--arcd-space-half) var(--arcd-space-2)",
      border: 0,
      background: cores.background,
      color: cores.color,
      fontSize:"var(--arcd-type-caption)",
      fontWeight:400,
      letterSpacing: 0,
      marginTop: "var(--arcd-space-half)",
      marginRight: "var(--arcd-space-half)",
      borderRadius: "var(--arcd-radius-pill)",
    }}>
      {conteudoUi(children)}
    </span>
  );
}


export function ArcdChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="arcd-chart-tooltip">
      <p>{label}</p>
      {payload.filter(p=>p.value!==undefined).map((p,i)=><div key={`${p.dataKey}-${i}`}>
        <span><i aria-hidden="true" style={{background:p.color||p.fill}}/>{p.name}</span>
        <b>{formatter?formatter(p.value,p.name):compactNumber(p.value)}</b>
      </div>)}
    </div>
  );
}


export function ChartLegend({ items=[] }) {
  return <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-3)",flexWrap:"wrap"}}>{items.map(i=><span key={i.label} style={{display:"inline-flex",alignItems:"center",gap:"var(--arcd-space-1)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:600}}><i data-shape={i.shape==="bar"?"bar":"line"} style={i.shape==="bar"
    // Gráfico de barras: a legenda é um quadrado, como a barra; linha fica para gráfico de linhas.
    ?{width:"var(--arcd-space-2)",height:"var(--arcd-space-3)",borderRadius:"calc(var(--arcd-radius-control) / 3) calc(var(--arcd-radius-control) / 3) 0 0",background:i.color,display:"block"}
    :{width:14,height:3,borderRadius:"var(--arcd-radius-pill)",background:i.color,display:"block"}}/>{i.label}</span>)}</div>;
}


export function ChartPanel({ title, subtitle, legend=[], action, children, height=240 }) {
  return <section className="mrc-box arcd-chart-panel">
    <header className="mrc-box__header arcd-chart-panel__header">
      <div>
        <h3>{title}</h3>
        {subtitle&&<p>{subtitle}</p>}
      </div>
      {action&&<div className="no-print">{action}</div>}
    </header>
    {!!legend.length&&<div className="arcd-chart-panel__legend"><ChartLegend items={legend}/></div>}
    <div className="arcd-chart-panel__content" style={{height}}>{children}</div>
  </section>;
}


// Cabeçalho padrão de tela: substitui os heroes "artesanais" de cada módulo
// (gradiente escuro, cor e padding diferentes por tela) por um único
// componente flat, no mesmo sistema do dashboard. Sem alterar o
// conteúdo de cada tela — só o invólucro visual.
/** @typedef {import("react").ReactNode} ReactNode */
/** @param {{title:ReactNode, description?:ReactNode, alert?:{tone?:string,text:ReactNode}, stats?:{label:string,value:ReactNode,detail?:ReactNode,color?:string}[], actions?:ReactNode, headingLevel?:number, statsDisclosure?:boolean}} props */
export function PageHero({title,description,alert,stats,actions,headingLevel=1,statsDisclosure=false}){
  const Heading=headingLevel===3?"h3":headingLevel===2?"h2":"h1";
  const statistics=!!stats?.length&&<div className="page-hero__stats">
    {stats.map(s=><div key={s.label} className="page-hero__stat">
      <p className="page-hero__stat-label">{s.label}</p>
      <p className="page-hero__stat-value" data-tone={semanticToneFromLegacyColor(s.color)}>{s.value}</p>
      {s.detail&&<p className="page-hero__stat-detail">{s.detail}</p>}
    </div>)}
  </div>;
  return <section className="page-hero mrc-screen-header">
    <div className="page-hero__main">
      <div className="page-hero__copy">

        <Heading className="page-hero__title" data-heading-level={headingLevel}>{title}</Heading>
        {description&&<p className="page-hero__description">{description}</p>}
        {alert&&<div className="page-hero__alert" data-tone={alert.tone||"danger"}><Ic n={alert.tone==="success"?"check":"alert"} s={13}/>{alert.text}</div>}
      </div>
      {actions&&<div className="page-hero-actions">{actions}</div>}
    </div>
    {statistics&&(statsDisclosure?<TaskDisclosure summary="Indicadores da área">{statistics}</TaskDisclosure>:statistics)}
  </section>;
}


// Barra de abas internas (troca de visão dentro de uma mesma tela) - um único
// padrão de tipografia/tamanho/espaçamento para os ~16 lugares do app que
// antes reinventavam essa mesma peça com fontSize/fontWeight próprios.
// tabs aceita duas formas por item:
//   - array [value, label] ou [value, label, extra], onde extra é uma string
//     (subtítulo, ex.: DRE) ou um número (badge de contagem, ex.: Compras);
//   - objeto {v, l, icon, detail, count} quando também precisa de ícone.
// equal=true usa colunas de largura igual (poucas abas, rótulos parecidos);
// o padrão (false) é uma fileira que rola na horizontal sem quebrar linha -
// evita o efeito "serrilhado" de abas com rótulos de tamanhos muito diferentes.
export function TabRow({ tabs, active, onChange, equal = false, label = "Selecionar visão" }) {
  const itens = tabs.map(t => Array.isArray(t)
    ? { v:t[0], l:t[1], detail: typeof t[2]==="string" ? t[2] : null, count: typeof t[2]==="number" ? t[2] : null }
    : t);
  return (
    <div className="tab-row" data-equal={equal} style={equal ? { "--arcd-tab-count": itens.length } : undefined}>
      <label className="tab-row__mobile"><span>{label}</span><SelectControl aria-label={label} value={itens.some(item=>item.v===active)?active:""} onChange={event=>onChange(event.target.value)}>{!itens.some(item=>item.v===active)&&<option value="" disabled>Selecione uma tela</option>}{itens.map(({v,l,count})=><option key={v} value={v}>{l}{count>0?` · ${count}`:""}</option>)}</SelectControl></label>
      {itens.map(({v,l,icon,detail,count}) => {
        const isActive = active === v;
        return (
            <SharedUiButton key={v} variant="ghost" type="button" className="tab-row__tab" data-active={isActive} data-detail={Boolean(detail)} aria-pressed={isActive} onClick={() => onChange(v)}>
            <span className="tab-row__label">
              {icon && <Ic n={icon} s={13}/>}
              {l}
              {count>0 && <b className="tab-row__count">{count}</b>}
            </span>
            {detail && <small className="tab-row__detail">{detail}</small>}
            </SharedUiButton>
        );
      })}
    </div>
  );
}


export function Divider() {
  return <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${C.line}, transparent)`, margin: "var(--arcd-space-3) 0" }} />;
}


/** @param {{title:ReactNode,children:ReactNode,onClose:()=>void,wide?:boolean,panelClass?:string,footer?:ReactNode,guardEdits?:boolean}} props */
export function Modal({ title, children, onClose, wide = false, panelClass = "", footer = null, guardEdits = true }) {
  return <DialogSurface open legacy size={wide?"wide":"compact"} title={textoUi(title)}
    onOpenChange={()=>onClose?.()} className={panelClass} footer={footer} guardEdits={guardEdits}>
    {children}
  </DialogSurface>;
}

// A tela de Planejamento (Gantt editável, com QuestionarioPlanejamento,
// CurvaSGrafico, MiniFF, ModalTarefa, ModalCalendario, ModalMarco) foi
// extraída para src/domains/planejamento/components/PlanejamentoView.jsx
// em 2026-08-16 - importada como `Planejamento` abaixo, mesmo nome de
// sempre. MiniKpi continua aqui porque é usado por vários outros módulos.

/** @param {{ label: React.ReactNode, value: React.ReactNode, cor: string, sub?: React.ReactNode }} props */
export function MiniKpi({ label, value, cor, sub }) {
  return (
    <div className="mrc-mini-kpi" data-tone={semanticToneFromLegacyColor(cor)} style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`,
                  borderTop: `3px solid ${cor}`, borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-2) var(--arcd-space-3)" }}>
      <p style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, color: "var(--arcd-text-secondary)", textTransform: "uppercase", letterSpacing: .6 }}>{label}</p>
      <p style={{ fontSize: "var(--arcd-type-section-title)", fontWeight:600, color: cor, marginTop: "var(--arcd-space-half)",
                  fontFamily: "var(--arcd-font-sans)" }}>{value}</p>
      {sub && <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>{sub}</p>}
    </div>
  );
}



// Bloco visual reutilizado no diario.
export function Bloco({ id, titulo, acao, children }) {
  return (
    <section id={id} className="rdo-block mrc-form-section">
      <div className="mrc-section-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--arcd-space-2)" }}>
        <h2>{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}
