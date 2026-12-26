import { RecordMore } from "../../../design-system/primitives/RecordMore.jsx";
import {budgetWorkDefaults} from '../work-defaults.js';
import {openReportPreview} from '../../../reports/report-preview.js';
import {activeCompany} from '../../../lib/company-scope.js';
import {contar} from '../../../design-system/copy.js';
import {confirmar} from '../../../design-system/confirmacao.js';
import {EmptyState} from '../../../design-system/patterns/FeedbackState.jsx';
import {FormSection} from '../../../design-system/patterns/FormSection.jsx';
import {Alert,AlertDescription} from '../../../components/ui/alert.jsx';
import {budgetHierarchyError} from '../hierarchy.js';
import {applyBudgetImport,budgetImportHierarchyError} from '../budget-import.js';
import {useHelpTopic} from '../../../features/help/HelpContext.jsx';
import {HelpButton} from '../../../features/help/HelpButton.jsx';
import {Checkbox} from '../../../design-system/primitives/Checkbox.jsx';
import {FilePicker} from '../../../design-system/patterns/FilePicker.jsx';
import {Input as StandardInput} from '../../../components/ui/input.jsx';
import {Button as StandardButton} from '../../../components/ui/button.jsx';
import {Select,SelectControl} from '../../../design-system/primitives/Select.jsx';
import {ChoiceControl} from '../../../design-system/primitives/ChoiceControl.jsx';
import {RecordAction} from '../../../design-system/primitives/RecordAction.jsx';
import {TextareaControl} from '../../../design-system/primitives/Textarea.jsx';
import {useWorkspaceState,useWorkspaceScroll} from "../../../navigation/workspace-session.jsx";
import {useRememberWorkflowScope,useWorkflow} from "../../../features/workflow/WorkflowNavigation.jsx";
import {podeAcessarAba} from "../../administracao/abas-acesso.js";
import {setWorkContextObra,useWorkContextObra,useWorkContextScreen} from "../../../features/workflow/work-context.js";
import { WorkspaceNavigation } from "../../../design-system/patterns/WorkspaceNavigation";
import { copiedFloorRecoveries, recoverCopiedFloor } from '../copied-floor-recovery';
import ItemMemoryPanel from './ItemMemoryPanel';
import BoxMemoryPanel from './BoxMemoryPanel';
import { saveItemMemory, syncItemMemories } from '../item-memory';
import { saveBoxElement, removeBoxElement } from '../box-memory';
import { structuralImportTargets, validateImportTargets, remapImportSources, mergeImportSummaries } from '../structural-import-targets';
import BudgetAuditPanel from './BudgetAuditPanel';
import BudgetImportComparison from './BudgetImportComparison.jsx';
import BudgetRevisionComparison from './BudgetRevisionComparison.jsx';
import ApplyBudgetCompositionDialog from './ApplyBudgetCompositionDialog.jsx';
import {componentSnapshot} from '../budget-own-composition-details.js';
import {budgetRevisionFamily} from '../budget-revision-comparison.js';
import {budgetCompletion,changeBudgetScopeExclusion,budgetScopeExclusion} from '../budget-pending.js';
import {ScopeNote} from '../../../design-system/patterns/ScopeNote.jsx';
import { budgetChangeReceipt, undoBudgetChange, repositionBudgetItem, auditWholeBudget } from '../budget-workflow';
import { mergeStructuralImportSources, extractStructuralSources, quantitativeSourcePages, trackManualStructuralChanges } from '../structural-provenance';
import BudgetFloorEditor from './BudgetFloorEditor';
import { reconcileOptimisticSnapshot } from '../../sync/optimistic-merge';
import { syncStructuralQuantities, undoStructuralChange, auditStructuralLinks } from '../structural-auto-sync';
import { memoryFloors, addBudgetFloor, updateBudgetFloor, reconcileBudgetFloors } from '../budget-floors';
import AddFloorForm from './AddFloorForm';
import { aplicarCriterioEstrutural } from "../structural-quantity-policy";
import { structuralBudgetRows, applyStructuralBudgetLinks } from "../structural-budget-apply";
import { correspondeBuscaComposicao, composicaoComoReferencia } from "../composition-search";
import { recuperarGeometriaSapatas } from "../sapata-geometria-recovery";
import StructuralBudgetLinks from "./StructuralBudgetLinks";
import { extrairProjetoEstrutural, aplicarQuantitativosEstruturais } from "../structural-import";
// ===================================================================
// OrcamentoView — tela de Orçamento extraída de LegacyApp.jsx
//
// Extraído verbatim (mesmo corpo, mesma lógica) de src/LegacyApp.jsx em
// 2026-08-16, seguindo o mesmo padrão da extração de Terceiros — mesma
// camada de dados, sem nova migration/RLS. Ver
// docs/PLANO_REDUCAO_LEGACYAPP_SUPABASE.md, item #1 da fila de extração.
// ===================================================================

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "../../../components/charts/LazyRecharts";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { PageHeader, ConfirmDialog } from "../../../design-system/patterns";
import { TaskDisclosure } from "../../../design-system/patterns/TaskDisclosure.jsx";
import { LoadingState, Btn, Ic, Inp, Modal, Sel } from "../../../legacy/ui.jsx";
import { Badge } from "../../../design-system/primitives/Badge.jsx";
import { C } from "../../../legacy/palette.js";
import { XLSX, carregarXLSX } from "../../../legacy/files.js";
import { budgetOwnCompositionPrintHtml, budgetOwnCompositionRows, budgetOwnCompositionWorkbook, loadBudgetOwnCompositionRows } from "../budget-own-compositions-export.js";
import { jsonDaRespostaIA } from "../../../features/financeiro/LegacyDocumentTools.jsx";
import { obraContextoSalvo, maiusculoOrcamento, proximoCodigoArcd, escapeHtml, fmt, fmtMesAno, today, uid } from "../../../legacy/format.js";
import { ETAPAS_PADRAO, MAX_NIVEL, CLASSE_ABC, calcControleCustosOrcamento } from "../legacy-reference.js";
import {
  calculateBudget as calcularOrcamentoCanonico,
  projectBudgetABC,
  projectBudgetExport,
  getActiveBudgetBaseline,
  budgetIsImmutable,
  createBudgetRevision,
  adoptBudgetBaseline,
  bdiEfetivo as bdiEfetivoCanonico,
} from "../calculations";
import { auditBudgetDimensions as conferenciaDimensional } from "../dimensional-audit";
import {
  BDI_TCU, BDI_COMPONENTES_EDIF,
  calculateBdi as calcBDI, classifyBdi as situacaoBDI, formatBdiPercent as f2p,
} from "../bdi";
import {
  consolidateReferenceBases as consolidarBasesReferencia,
} from "../reference-bases";
import { BudgetTextCell as CelulaTexto } from "../BudgetTextCell";
import "./budget-sheet.css";

// Ícones da planilha do orçamento: desenhados aqui para herdar `currentColor`
// e manter o mesmo traço em alça, dobra de etapa, menu e preço editado.
const IconeMais = () => <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg>;
const IconeAlca = () => <svg width="10" height="14" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true"><circle cx="2.5" cy="3" r="1.2"/><circle cx="7.5" cy="3" r="1.2"/><circle cx="2.5" cy="8" r="1.2"/><circle cx="7.5" cy="8" r="1.2"/><circle cx="2.5" cy="13" r="1.2"/><circle cx="7.5" cy="13" r="1.2"/></svg>;
const IconeSeta = ({aberta}) => <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">{aberta?<path d="M1 3l4 4 4-4z"/>:<path d="M3 1l4 4-4 4z"/>}</svg>;
const IconeEditado = () => <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{marginRight:"var(--arcd-space-1)",flexShrink:0}}><path d="M1.5 10.5l.7-2.8 6.3-6.3 2.1 2.1-6.3 6.3z"/></svg>;
import {
  detectarColunasImportacao, detectarFormatoBdi, importacaoComPendencia, indexarReferenciasImportacao, montarLinhasImportacao, referenceFonteOficial,
} from "../budget-import-mapping";
import { ETAPA_SEM_ETAPA, clonarCronogramaPlano, clonarEstruturaOrcamento } from "../budget-clone";
import { selectBudgetWorkContext } from "../budget-work-context.js";
import { entradasParaDetalheAnalitico } from "../abc-detail-entries";
import { auditBudgetTechnicalScope } from "../technical-audit";
import {
  moveBudgetStage,
  reorderBudgetStage,
  flattenBudgetTree as achatarArvore,
  budgetSubtreeIds as idsDaSubarvore,
  budgetStageLevel as nivelDaEtapa,
  calculateBudgetTree as calcOrcamento,
} from "../tree";
import {
  chamarIA,
  listarBasesReferencia, pesquisarBasesReferencia, pesquisarInsumosReferencia,
  resolverCodigosReferencia, detalharComposicoesReferencia,
} from "../../../api";
import {
  BITOLAS_ACO, FOLGA_ESCAVACAO_PADRAO_M, MALHAS_TELA_SOLDADA, PESO_TELA_SOLDADA_KG_M2, PROFUNDIDADE_ESCAVACAO_PADRAO_M,
  alturasReferenciaSapata, calcularAcoVigotaLaje, calcularAreaConcretoMagroViga, calcularConcretoMagroViga, calcularSapataTipo, novaLajePavimento, novaPilarPavimento, novaSapataTipo, novaVigaPavimento,
  resumoSapatas, somaAcoPorBitola,
} from "../memoria-calculo-estrutural";
import {
  CHAVE_PAVIMENTO, extrairQuantitativosPavimentos,
} from "../estrutural-pdf-extrator";
import {
  novaLinhaCaixa, novaLinhaConexao, novaLinhaContagem, novaLinhaPeca, novaLinhaTuboFlexivel, novaLinhaTuboRigido,
  novoHidrossanitario, somaComprimento, somaQuantidade,
} from "../memoria-calculo-hidrossanitario";
import { extrairTabelasHidrossanitario } from "../hidrossanitario-pdf-extrator";
import {
  candidatoCompativel, categoriaDoItem, classificarItem, termoNucleoApenas, termosBuscaParaItem,
} from "../hidrossanitario-matching";

// Total de um item com BDI. Se o item tiver BDI proprio (it.bdi), ele prevalece
// sobre o BDI global do orcamento - permite uma linha com BDI diferente.
const bdiDoItem = (it, bdiGlobal) =>
  bdiEfetivoCanonico(it,bdiGlobal);
const itemTotal = (it, bdi) =>
  Number(it.quantidade||0) * Number(it.precoUnit||0) * (1 + bdiDoItem(it, bdi)/100);

// Formulario zerado de composicao propria. O codigo entra vazio de proposito:
// quem preenche e o efeito de numeracao automatica, ja com a serie da empresa.
const compFormVazio = (extra = {}) => ({ id:"", codigo:"", descricao:"", unidade:"UN",
  origemFonte:"PRÓPRIA", origemCodigo:"", origemDataBase:"", origemUf:"", itens:[], ...extra });

// Densidade altera o espaçamento sem sacrificar a leitura dos valores.
const DENSIDADE_TABELA_SAPATAS = {
  compacto: { pad:"6px 5px", padHeader:"8px 5px", fonte:12, fonteHeader:10, fonteGrupo:10 },
  normal: { pad:"9px 6px", padHeader:"10px 6px", fonte:12, fonteHeader:10, fonteGrupo:10 },
  confortavel: { pad:"12px 7px", padHeader:"12px 7px", fonte:13, fonteHeader:11, fonteGrupo:11 },
};

// Larguras mínimas também protegem configurações antigas e o redimensionamento.
const COLUNAS_SAPATAS = [
  { chave:"tipo", rotulo:"Pilares", largura:180, grupo:null },
  { chave:"qtd", rotulo:"Peças", largura:80, grupo:null },
  { chave:"largura", rotulo:"Largura (m)", largura:80, grupo:"DIMENSÕES" },
  { chave:"comprimento", rotulo:"Compr. (m)", largura:80, grupo:"DIMENSÕES" },
  { chave:"alturaBase", rotulo:"Base (m)", largura:80, grupo:"DIMENSÕES" },
  { chave:"alturaTronco", rotulo:"Tronco (m)", largura:80, grupo:"DIMENSÕES" },
  { chave:"folgaEscavacao", rotulo:"Folga (m)", largura:80, grupo:"ESCAVAÇÃO" },
  { chave:"profundidadeEscavacao", rotulo:"Profund. (m)", largura:80, grupo:"ESCAVAÇÃO" },
  { chave:"volEscavacao", rotulo:"Volume (m³)", largura:80, grupo:"ESCAVAÇÃO" },
  { chave:"concMagro", rotulo:"Lastro (m²)", largura:80, grupo:"CONCRETO" },
  { chave:"formas", rotulo:"Fôrma (m²)", largura:80, grupo:"CONCRETO" },
  { chave:"concrBase", rotulo:"Base (m³)", largura:80, grupo:"CONCRETO" },
  { chave:"concrTronco", rotulo:"Tronco (m³)", largura:80, grupo:"CONCRETO" },
  { chave:"concrSapata", rotulo:"Sapata (m³)", largura:80, grupo:"CONCRETO" },
  { chave:"reaterro", rotulo:"Reaterro (m³)", largura:80, grupo:"CONCRETO" },
  { chave:"armXBitola", rotulo:"Ø (mm)", largura:80, grupo:"ARMADURA X" },
  { chave:"armXQtd", rotulo:"Barras", largura:80, grupo:"ARMADURA X" },
  { chave:"armXCompr", rotulo:"Compr. (m)", largura:80, grupo:"ARMADURA X" },
  { chave:"armYBitola", rotulo:"Ø (mm)", largura:80, grupo:"ARMADURA Y" },
  { chave:"armYQtd", rotulo:"Barras", largura:80, grupo:"ARMADURA Y" },
  { chave:"armYCompr", rotulo:"Compr. (m)", largura:80, grupo:"ARMADURA Y" },
  { chave:"pesoAco", rotulo:"Aço (kg)", largura:80, grupo:null },
  { chave:"acoes", rotulo:"Ações", largura:100, grupo:null },
];
// Agrupa colunas consecutivas do mesmo grupo (Dimensões/Escavação/Concreto/
// Armadura X/Armadura Y) para a linha de cabeçalho superior - calculado uma
// vez a partir de COLUNAS_SAPATAS, nunca hardcoded, para nunca dessincronizar
// se uma coluna for adicionada/removida.
const GRUPOS_CABECALHO_SAPATAS = COLUNAS_SAPATAS.reduce((grupos, col) => {
  const ultimo = grupos[grupos.length - 1];
  if (ultimo && ultimo.nome === col.grupo) ultimo.span++;
  else grupos.push({ nome: col.grupo, span: 1 });
  return grupos;
}, []);

// Nome acessível de cada campo numérico da tabela de sapatas (memória de
// cálculo) - achado da crítica Impeccable: inputs soltos em <td>, sem
// aria-label, não têm nome nenhum para leitor de tela.
const ROTULO_CAMPO_SAPATA = {
  qtd: "Quantidade de peças", largura: "Largura", comprimento: "Comprimento",
  alturaBase: "Altura da base", alturaTronco: "Altura do tronco",
  folgaEscavacao: "Folga de escavação", profundidadeEscavacao: "Profundidade da escavação",
};

// Os três pavimentos com Pilares/Vigas (a Fundação só tem sapatas - não
// existe "Vigas Baldrame" separado no projeto, é a própria Vigas do
// Térreo, confirmado com o usuário). Só 1º Pavimento/Cobertura têm laje -
// o Térreo se apoia direto nas vigas/sapatas, sem laje entre eles.
const PAVIMENTOS_ESTRUTURA = [["terreo","TÉRREO"],["pavimento1","1º PAVIMENTO"],["cobertura","COBERTURA"],["reservatorio","RESERVATÓRIO"]];
// A Memória de Cálculo é organizada por projeto (disciplina) e, dentro de
// cada uma, por pavimento - a estrutura deixa lugar pronto para as
// próximas disciplinas (Elétrica etc.) sem precisar reorganizar de novo.
// Hidrossanitário (28/08/2026) é a primeira depois de Estrutural - o
// projeto real não quebra os quantitativos por pavimento (a folha "Tabelas
// e Detalhes" já consolida a obra inteira), por isso não usa o mesmo
// aninhamento por pavimento do Estrutural.
const DISCIPLINAS_MEMORIA = [["itens","ITEM A ITEM"],["caixas","CAIXAS E RESERVATÓRIOS"],["estrutural","ESTRUTURAL"],["hidrossanitario","HIDROSSANITÁRIO"]];

// ===================================================================
// Design system da Memória de Cálculo Navegável (28/08/2026, pedido
// detalhado do usuário) - componentes pequenos e reutilizados por
// Sapatas/Pilares/Vigas/Laje, com UMA linguagem visual consistente para
// cada tipo de dado:
//   Metric          - leitura compacta (resumo de cabeçalho/topo)
//   EditableField   - o usuário edita isto (aparência de formulário)
//   CalculatedValue - o sistema calculou isto (fundo cinza, sem chrome
//                     de input, nunca editável)
//   ResultValue     - o resultado principal de uma seção (destaque)
//   Warning         - alerta técnico (âmbar) ou erro (vermelho)
//   CalculationDetails - fórmula, secundária ao resultado, sob demanda
//   FloorSection / StructuralElementSection - blocos de layout
// Nenhum destes muda regra de negócio - só como o mesmo dado já existente
// é apresentado.
// ===================================================================
const Metric = ({ label, value, unit }) => (
  <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-0)"}}>
    <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>{label}</span>
    <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",fontVariantNumeric:"tabular-nums"}}>{value}{unit&&<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",marginLeft:"var(--arcd-space-half)"}}>{unit}</span>}</span>
  </div>
);

const EditableField = ({ label, value, onChange, unit, ariaLabel, width }) => (
  <label style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)",width}}>
    <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>{label}</span>
    <span style={{position:"relative",display:"flex"}}>
      <StandardInput type="number" min="0" step="any" aria-label={ariaLabel||label} value={value}
        onChange={e=>onChange(e.target.value.replace(",","."))}
        style={{width:"100%",boxSizing:"border-box",padding:unit?"var(--arcd-space-2) var(--arcd-space-6) var(--arcd-space-2) var(--arcd-space-2)":"var(--arcd-space-2) var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-card)",color:"var(--arcd-text-primary)",textAlign:"right",fontSize:"var(--arcd-type-control)",fontVariantNumeric:"tabular-nums"}}/>
      {unit&&<span style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-muted)",pointerEvents:"none"}}>{unit}</span>}
    </span>
  </label>
);

const CalculatedValue = ({ label, value, unit }) => (
  <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)",background:"var(--arcd-surface-muted)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)"}}>
    <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>{label}</span>
    <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",fontVariantNumeric:"tabular-nums"}}>{value}{unit&&<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",marginLeft:"var(--arcd-space-half)"}}>{unit}</span>}</span>
  </div>
);

const ResultValue = ({ label, value, unit, tone="purple" }) => {
  const cor = tone==="blue" ? C.blue : C.purple;
  return (
    <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)",background:`${cor}0c`,border:`var(--arcd-border-width) solid ${cor}33`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
      <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor}}>{label}</span>
      <span style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor,fontVariantNumeric:"tabular-nums"}}>{value}{unit&&<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",marginLeft:"var(--arcd-space-half)"}}>{unit}</span>}</span>
    </div>
  );
};

const Warning = ({ children, tone="warn" }) => {
  const cor = tone==="error" ? C.red : C.orange;
  return (
    <div style={{background:`${cor}0d`,border:`var(--arcd-border-width) solid ${cor}44`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
      <p style={{fontSize:"var(--arcd-type-caption)",color:cor,fontWeight:"var(--arcd-font-weight-semibold)",lineHeight:"var(--arcd-line-height-normal)"}}>⚠ {children}</p>
    </div>
  );
};

// "Ver memória do cálculo" - a fórmula fica secundária, escondida até o
// usuário pedir (pedido explícito: resultado antes do detalhe).
const CalculationDetails = ({ formula }) => (
  <details>
    <summary style={{cursor:"pointer",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Ver memória do cálculo</summary>
    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:"var(--arcd-line-height-normal)"}}>{formula}</p>
  </details>
);

// Âncora de rolagem: compensa a altura do cabeçalho sticky do app (~64px)
// mais uma folga, para o topo da seção não ficar escondido atrás dele.
const SCROLL_MARGIN = 84;
// Nível 3 da hierarquia visual (Resumo/Parâmetros/Aço por bitola/Áreas...)
// dentro de um elemento estrutural - mais discreto que o título do elemento
// (nível 2), mais forte que o rótulo de um campo (nível 4).
const LABEL_GRUPO = { fontSize:"var(--arcd-type-body)", fontWeight:600, color:C.subtle, marginBottom:6 };
const fmtNum = (n,casas=2) => Number(n||0).toLocaleString("pt-BR",{maximumFractionDigits:casas});
const fmtPct = (n,casas=1) => `${Number(n||0).toLocaleString("pt-BR",{minimumFractionDigits:casas,maximumFractionDigits:casas})}%`;

const FloorSection = ({ id, sectionRef, title, resumo, children }) => (
  <section ref={sectionRef} id={id} style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",scrollMarginTop:SCROLL_MARGIN}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",flexWrap:"wrap",gap:"var(--arcd-space-1) var(--arcd-space-4)",paddingBottom:"var(--arcd-space-2)",borderBottom:"2px solid var(--arcd-border-default)"}}>
      <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",letterSpacing:"var(--arcd-letter-spacing-body)"}}>{title}</p>
      {resumo&&<div style={{display:"flex",gap:"var(--arcd-space-4)",flexWrap:"wrap"}}>{resumo}</div>}
    </div>
    {children}
  </section>
);

const StructuralElementSection = ({ id, sectionRef, title, subtitle, open, onToggle, resumo, warning, children }) => (
  <div ref={sectionRef} id={id} style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",scrollMarginTop:SCROLL_MARGIN,overflow:"hidden"}}>
    <StandardButton variant="secondary" onClick={onToggle} aria-expanded={open} className="w-full justify-between flex-wrap text-left">
      <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",minWidth:0}}>
        <span style={{display:"flex",flexShrink:0,transform:open?"rotate(90deg)":"none",transition:"transform 120ms ease-out"}}><Ic n="chevR" s={12} color={C.muted}/></span>
        <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",whiteSpace:"nowrap"}}>{title}</span>
        {subtitle&&<span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{subtitle}</span>}
      </div>
      {resumo&&<div style={{display:"flex",gap:"var(--arcd-space-3)",flexWrap:"wrap",justifyContent:"flex-end"}}>{resumo}</div>}
    </StandardButton>
    {open&&<div style={{padding:"var(--arcd-space-half) var(--arcd-space-3) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
      {warning}
      {children}
    </div>}
  </div>
);

// Tabela editável genérica (hidrossanitário: 8 tabelas com colunas
// diferentes, mesmo esqueleto visual do editor de aço por bitola do
// estrutural - cabeçalho de coluna, "+ adicionar linha", lixeira discreta,
// total explícito no rodapé). `colunas`: [{chave,rotulo,largura,numero,
// opcoes}] - `opcoes` (array) vira <select>, senão <input> (number se
// `numero`, senão texto).
const TabelaEditavel = ({ colunas, linhas, onChange, onAdd, onRemove, totalLabel, totalValor }) => {
  const grid = `${colunas.map(c => c.largura || "1fr").join(" ")} 22px`;
  return (
    <div style={{display:"flex",flexDirection:"column",gap:0}}>
      {linhas.length>0&&(
        <div style={{display:"grid",gridTemplateColumns:grid,gap:"var(--arcd-space-1)",padding:"var(--arcd-space-0) var(--arcd-space-half) var(--arcd-space-1)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",marginBottom:"var(--arcd-space-1)"}}>
          {colunas.map(c=><span key={c.chave} style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-muted)",textAlign:c.numero?"right":"left"}}>{c.rotulo}</span>)}
          <span/>
        </div>
      )}
      {linhas.map((linha,i)=>(
        <div key={i} style={{display:"grid",gridTemplateColumns:grid,gap:"var(--arcd-space-1)",alignItems:"center",padding:"var(--arcd-space-half) var(--arcd-space-0)"}}>
          {colunas.map(c=>(
            <span key={c.chave}>
              {c.opcoes ? (
                <SelectControl aria-label={c.rotulo} value={linha[c.chave]||""} onChange={e=>onChange(i,{[c.chave]:e.target.value})}
                 >
                  <option value="">-</option>
                  {c.opcoes.map(o=><option key={o} value={o}>{o}</option>)}
                </SelectControl>
              ) : (
                <StandardInput type={c.numero?"number":"text"} min={c.numero?0:undefined} step={c.numero?"any":undefined} aria-label={c.rotulo} value={linha[c.chave]}
                  onChange={e=>onChange(i,{[c.chave]:c.numero?e.target.value.replace(",","."):e.target.value})}
                  style={{width:"100%",boxSizing:"border-box",padding:"var(--arcd-space-1) var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-card)",color:"var(--arcd-text-primary)",textAlign:c.numero?"right":"left",fontSize:"var(--arcd-type-control)"}}/>
              )}
            </span>
          ))}
          <StandardButton variant="secondary" aria-label="Remover esta linha" title="Remover" onClick={()=>onRemove(i)} style={{display:"flex",justifyContent:"center"}}><Ic n="trash" s={13}/></StandardButton>
        </div>
      ))}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}>
        <StandardButton variant="secondary" onClick={onAdd}>+ Adicionar linha</StandardButton>
        {totalLabel&&linhas.length>0&&<span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{totalLabel}: <b style={{color:"var(--arcd-action-primary)",fontSize:"var(--arcd-type-body)"}}>{totalValor}</b></span>}
      </div>
    </div>
  );
};

export default function Orcamento({ data, update, showToast, obraIdFixo="", currentUser=null, todasObras=null, todosOrcamentosGlobais=null, todosPlanosGlobais=null }) {
  // Quando aberta de dentro de uma obra (ObraDetalhe), `data` chega ISOLADA
  // por obra (dadosDaObraIsolados) - data.obras/orcamentos/planos só têm os
  // registros da obra atual. "Copiar de outra obra" precisa enxergar as
  // OUTRAS obras para funcionar; os três props acima trazem as listas
  // completas só para esse recurso, sem alterar o isolamento existente (nem
  // um único outro uso de data.obras/orcamentos/planos neste arquivo muda -
  // todos já só olham para a obra atual, que sobrevive ao isolamento).
  const obrasParaCopia = todasObras || data.obras || [];
  const orcamentosParaCopia = todosOrcamentosGlobais || data.orcamentos || [];
  const planosParaCopia = todosPlanosGlobais || data.planos || [];
  const { cols, formGrid, isMobile } = useBreakpoint();
  const ehAdmin = currentUser?.role === "admin";
  const {intent,navigate}=useWorkflow();
  const useSessionState=(key,initial)=>useWorkspaceState("orc",key,initial,obraIdFixo);
  useWorkspaceScroll("orc",obraIdFixo);
  const dataAtualRef = useRef(data);
  const [memorySave, setMemorySave] = useState(null);
  const [memoryReceipt, setMemoryReceipt] = useState(null);
  const [budgetReceipt, setBudgetReceipt] = useState(null);
  const [floorEditorOpen, setFloorEditorOpen] = useState(false);
  const [draggedStage, setDraggedStage] = useState(null);
  const [stageDrop, setStageDrop] = useState(null);
  const [itemPosition, setItemPosition] = useState(null);
  const [auditTarget, setAuditTarget] = useState(null);
  useEffect(()=>{
    if(!auditTarget)return;
    document.getElementById(auditTarget)?.scrollIntoView({block:'center',behavior:'smooth'});
  },[auditTarget]);
  const memorySaveSequence = useRef(0);
  const scrollAlvoRef = useRef(null);   // posicao a preservar durante um salvamento
  // Abrir uma versão é navegação. A aprovação é um comando separado.
  const versoesDaObra = obraIdFixo ? (data.orcamentos || []).filter(budget => budget.obraId === obraIdFixo) : [];
  const versaoUnica = versoesDaObra.length === 1 ? versoesDaObra[0] : null;
  // Keep the automatic choice separate from an explicit return to the list.
  const [viewChoice, setView] = useSessionState("view", obraIdFixo ? null : "lista");
  const [buscaPlanilha, setBuscaPlanilha] = useState({ budgetId: null, texto: "" });
  const [exportandoComposicoes, setExportandoComposicoes] = useState(false);
  const [orcAba,    setOrcAba]    = useSessionState("orcAba","orcamento"); // orçamento | insumos | próprias | memoria
  const [disciplinaMemoria,setDisciplinaMemoria]=useSessionState("disciplinaMemoria","estrutural"); // estrutural (única disciplina por enquanto)
  // Memória de Cálculo Navegável (28/08/2026, pedido detalhado do usuário):
  // índice lateral com destaque de leitura atual (scroll-spy) + accordion
  // por elemento estrutural, pra responder "em que pavimento/elemento eu
  // estou" sem depender só de rolar a página inteira.
  const [secaoAtivaMemoria,setSecaoAtivaMemoria]=useSessionState("secaoAtivaMemoria","");
  const [elementoAbertoMemoria,setElementoAbertoMemoria]=useSessionState("elementoAbertoMemoria",{}); // "<pav>-<elemento>": bool
  const secoesMemoriaRef=useRef({}); // id -> nó DOM, populado durante o render
  const registrarSecaoMemoria = id => no => { if(no)secoesMemoriaRef.current[id]=no; else delete secoesMemoriaRef.current[id]; };
  const elementoEstaAberto = (chave, padraoAberto) => elementoAbertoMemoria[chave] ?? padraoAberto;
  const alternarElementoMemoria = (chave, padraoAberto) => setElementoAbertoMemoria(atual => ({
    ...atual, [chave]: !elementoEstaAberto(chave, padraoAberto),
  }));
  // rAF duplo: se a seção acabou de abrir agora (accordion fechado antes do
  // clique), o layout ainda não assentou no primeiro frame - rolar cedo
  // demais mira na altura de ANTES do conteúdo abrir.
  const navegarParaSecaoMemoria = (id, chaveElemento) => {
    if (chaveElemento) setElementoAbertoMemoria(atual => ({ ...atual, [chaveElemento]: true }));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      secoesMemoriaRef.current[id]?.scrollIntoView({ behavior:"smooth", block:"start" });
    }));
  };
  useEffect(() => {
    if (orcAba!=="memoria"||disciplinaMemoria!=="estrutural") return;
    const nos = Object.entries(secoesMemoriaRef.current);
    if (!nos.length) return;
    const observador = new IntersectionObserver(entradas => {
      const visiveis = entradas.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
      if (visiveis.length) setSecaoAtivaMemoria(visiveis[0].target.id);
    }, { rootMargin:`-${SCROLL_MARGIN}px 0px -65% 0px`, threshold:0 });
    nos.forEach(([,no])=>observador.observe(no));
    return () => observador.disconnect();
  }, [orcAba, disciplinaMemoria]);
  const [selectedBudgetId, setSelOrc] = useSessionState("selOrc", () =>
    obraIdFixo ? null : getActiveBudgetBaseline(data,obraContextoSalvo(),"controle").budget?.id || null);
  const selOrc = viewChoice === null ? versaoUnica?.id ?? null : selectedBudgetId;
  const view = viewChoice ?? (selOrc ? "editor" : "lista");
  useRememberWorkflowScope(obraIdFixo?"obras":"orc",{obraId:obraIdFixo||(data.orcamentos||[]).find(b=>b.id===selOrc)?.obraId||""});
  useEffect(()=>{
    if(intent?.tabId!=="orc"||intent.action==="resume"||!intent.scope?.obraId)return;
    if(obraIdFixo&&!(intent.action==="review-budget-request-origin"&&obraIdFixo===intent.scope.obraId))return;
    if(intent.action==="review-budget-request-origin"){
      const record=intent.record;
      const budget=(data.orcamentos||[]).find(entry=>entry.id===record?.budgetId&&entry.obraId===intent.scope.obraId&&
        (entry.versionId||entry.id)===record.budgetVersionId);
      if(!budget?.itens?.some(item=>item.id===record.itemId)){
        showToast("O item e a versão de origem não estão disponíveis nesta obra.","warn");return;
      }
      setWorkContextObra(budget.obraId);setSelOrc(budget.id);setView("editor");setOrcAba("orcamento");setEtapasFechadas({});
      setBuscaPlanilha({budgetId:budget.id,texto:""});
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        const trigger=document.getElementById(`budget-menu-item-${record.itemId}`);
        trigger?.scrollIntoView({block:"nearest"});trigger?.focus({preventScroll:true});
      }));
      return;
    }
    if(intent.action==="review-supply-origin")setWorkContextObra(intent.scope.obraId);
    if((data.orcamentos||[]).find(b=>b.id===selOrc)?.obraId===intent.scope.obraId)return;
    const budget=getActiveBudgetBaseline(data,intent.scope.obraId,"controle").budget||(data.orcamentos||[]).find(b=>b.obraId===intent.scope.obraId);
    if(budget){setSelOrc(budget.id);setView("editor");}
    else if(intent.action==="review-supply-origin"){setSelOrc(null);setView("lista");}
  },[intent?.sequence,obraIdFixo]);
  const [basesRemotas, setBasesRemotas] = useState([]);
  const [basesCarregando, setBasesCarregando] = useState(false);
  const [baseParaVincular, setBaseParaVincular] = useState("");
  const [resultadosRemotos, setResultadosRemotos] = useState([]);
  const [buscaRemotaLoading, setBuscaRemotaLoading] = useState(false);
  const [buscaRemotaAviso, setBuscaRemotaAviso] = useState("");
  const [atualizandoPrecos, setAtualizandoPrecos] = useState(false);
  const [basesPainelAberto,setBasesPainelAberto]=useState(false);
  const [codigoAtualizando, setCodigoAtualizando] = useState("");
  const [componentesDetalhados,setComponentesDetalhados]=useState([]);
  const [detalhesLoading,setDetalhesLoading]=useState(false);
  const [detalhesAviso,setDetalhesAviso]=useState("");
  const [abcTipo,setAbcTipo]=useState("insumos");
  const [abcInsumoFiltro,setAbcInsumoFiltro]=useState("todas");
  const [abcInsumoTipo,setAbcInsumoTipo]=useState("TODOS");   // INSUMO | COMPOSICAO | TODOS
  const [compForm,setCompForm]=useState(compFormVazio());
  const [clonandoComposicao,setClonandoComposicao]=useState("");
  const [compBusca,setCompBusca]=useState("");
  const [novoInsumo,setNovoInsumo]=useState(null); // {descricao,unidade,preco,erro,salvando}
  const [copiando,setCopiando]=useState(false);
  const [buscaComposicoesSalvas,setBuscaComposicoesSalvas]=useState("");
  const buscaCompRef=useRef(null);   // foco no campo ao clicar em "importar da base"
  const [compBuscaDebounced,setCompBuscaDebounced]=useState("");
  const [compResultados,setCompResultados]=useState([]);
  const [compBuscaLoading,setCompBuscaLoading]=useState(false);
  const [compBuscaAviso,setCompBuscaAviso]=useState("");
  const [compTipoBusca,setCompTipoBusca]=useState("TODOS");
  const [compItemSubstituirId,setCompItemSubstituirId]=useState("");
  const [analiseReferencia,setAnaliseReferencia]=useState(null);
  const [analiseComponentes,setAnaliseComponentes]=useState([]);
  const [analiseReferenciaLoading,setAnaliseReferenciaLoading]=useState(false);
  const [analiseReferenciaAviso,setAnaliseReferenciaAviso]=useState("");
  const [buscaModal,setBuscaModal]= useState(false);
  const [busca,     setBusca]     = useSessionState("busca","");
  const [selecaoLinhaVersao,setSelecaoLinhaVersao]=useState({});
  const [buscaLinha, setBuscaLinha] = useState({itemId:"", termo:""});
  // Colunas visiveis da planilha do orcamento. O usuario liga/desliga cada uma.
  // Fonte, descricao e quantidade sao fixas (sempre visiveis). As demais podem
  // ser ocultadas para deixar a grade mais limpa no celular.
  const COLS_ORC_DEF = { codigo:true, unidade:true, custoUnit:true, bdi:false, unitBdi:true, total:true };
  const [colsOrc, setColsOrc] = useSessionState("colsOrc",COLS_ORC_DEF);
  const [colsOrcAberto, setColsOrcAberto] = useState(false);
  // Id do menu "⋯" aberto (linha, etapa ou orçamento); só um por vez.
  const [menuAberto, setMenuAberto] = useState("");
  // Item sendo arrastado para reordenar (drag-and-drop), e sobre qual linha esta.
  const [arrastandoItem, setArrastandoItem] = useState(null);
  const [sobreItem, setSobreItem] = useState(null);
  const [buscaLinhaDebounced, setBuscaLinhaDebounced] = useState("");
  const [resultadosLinhaRemotos, setResultadosLinhaRemotos] = useState([]);
  const [buscaLinhaLoading, setBuscaLinhaLoading] = useState(false);
  const [buscaLinhaAviso, setBuscaLinhaAviso] = useState("");
  // O campo responde na hora; a filtragem dos 17 mil itens espera a digitação
  // parar. Sem isso, cada tecla dispara uma varredura completa e o input trava.
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [etapaAlvo, setEtapaAlvo] = useState("");
  const [novoModal, setNovoModal] = useState(false);
  const [ajudaModal, setAjudaModal] = useState(false);
  // Confirmação de exclusão (orçamento/etapa) via ConfirmDialog do design
  // system, em vez de window.confirm nativo - consistente com o resto da
  // interface e permite descrever o impacto real da exclusão.
  const [confirmDelOrc, setConfirmDelOrc] = useState(null); // {id, nome}
  const [confirmDelEtapa, setConfirmDelEtapa] = useState(null); // {ids, aviso}
  // Desfazer exclusão - janela curta para reverter sem precisar reconstruir
  // etapas/itens na mão. Guarda o estado ANTES da exclusão, não um diff.
  const [undoOrc, setUndoOrc] = useState(null); // {orc}
  const [undoEtapa, setUndoEtapa] = useState(null); // {etapasAntes, itensAntes, nome}
  const undoOrcTimeoutRef = useRef(null);
  const undoEtapaTimeoutRef = useRef(null);
  // Copiar orçamento (e cronograma, se a obra de origem já tiver um) de
  // outra obra - pedido do usuário em 26/08/2026, em vez de montar tudo do
  // zero a cada obra parecida.
  const [copiarModal, setCopiarModal] = useState(null); // {obraOrigemId, orcOrigemId}
  const [editMetaModal, setEditMetaModal] = useState(false);
  // Conferencia dimensional (IA): painel aberto e resposta da IA.
  const [confAberta, setConfAberta] = useState(false);
  const [confIA,      setConfIA]     = useState(null);   // resposta estruturada da IA
  const [confIALoad,  setConfIALoad] = useState(false);
  const [checkFiltro, setCheckFiltro]= useState("pendente");
  const [checkEdit,   setCheckEdit]  = useState(null);
  const [itemMemoryFocus, setItemMemoryFocus] = useState(null);
  const [qtdModal,  setQtdModal]  = useState(null);      // item selecionado p/ informar qtd
  const [qtd,       setQtd]       = useState("");
  const [editItem,  setEditItem]  = useState(null);
  const [compositionTarget,setCompositionTarget]=useState(null);
  const compositionTrigger=useRef(null);
  const [externoModal, setExternoModal] = useState(false);
  const [externoForm, setExternoForm] = useState({codigo:"",fonte:"EXTERNO",descricao:"",unidade:"UN",quantidade:"",precoUnit:"",composicao:""});
  const [etapaModal,setEtapaModal]= useState(null);   // {modo:"novo"|"sub"|"editar", paiId, etapa}
  const [etapaNome, setEtapaNome] = useState("");
  const [stageSaving,setStageSaving]=useState(false);
  const [etapasFechadas, setEtapasFechadas] = useState({});
  // Curva ABC: painel aberto, agrupamento por codigo e classe filtrada.
  const [abcAberta,  setAbcAberta]  = useState(false);
  const [ferramentasOrcAberto,setFerramentasOrcAberto]=useState(false);
  // Fechado por padrão: a crítica de design apontou 5 painéis empilhados
  // antes da planilha aparecer - este era o mais pesado (tabela por etapa
  // de 1º nível) e o único que abria sozinho.
  const [controleCustosAberto,setControleCustosAberto]=useState(false);
  const [abcAgrupar, setAbcAgrupar] = useState(true);
  const [abcFiltro,  setAbcFiltro]  = useState("todas");   // "todas" | "A" | "B" | "C"
  // Importacao do orcamento (codigo + qtd) cruzada com a base.
  const [impModal, setImpModal] = useState(null);   // {linhas, stats, substituir, incluirPend}
  const [impLoad,  setImpLoad]  = useState(false);
  const [impSaving,setImpSaving]=useState(false);
  // Confirmação humana de onde estão as colunas antes de importar - a
  // detecção automática por nome de cabeçalho é só um palpite inicial
  // (achado real: uma planilha com "Nome" em vez de "Descrição" perdia o
  // nome de toda etapa e de todo item sem código, em silêncio, 26/08/2026).
  const [colMapModal, setColMapModal] = useState(null); // {headerRow, rows, hIdx, col}
  const [comparisonBudgetId,setComparisonBudgetId]=useState(null);
  useHelpTopic('orc',comparisonBudgetId?'orc_revisoes':etapaModal||colMapModal||impModal?'orc_estrutura':'orc');
  const [bdiModal,  setBdiModal]  = useState(false);
  const [bdiAba,    setBdiAba]    = useState("faixa");   // "faixa" | "detalhado"
  const [bdiTipo,   setBdiTipo]   = useState("edificios");
  const [bdiP,      setBdiP]      = useState(null);      // parâmetros em edição

  useEffect(() => {
    const t = setTimeout(() => setBuscaDebounced(busca), 140);
    return () => clearTimeout(t);
  }, [busca]);
  useEffect(() => {
    const t = setTimeout(() => setBuscaLinhaDebounced(buscaLinha.termo), 180);
    return () => clearTimeout(t);
  }, [buscaLinha.termo]);
  useEffect(() => {
    const t=setTimeout(()=>setCompBuscaDebounced(compBusca),220);
    return()=>clearTimeout(t);
  },[compBusca]);
  useEffect(() => { dataAtualRef.current = data; }, [data]);

  // Rede de seguranca do scroll: a posicao e anotada no instante do salvamento
  // e conferida DEPOIS que o React aplicou o novo estado no DOM, antes de o
  // navegador pintar. Se algo encolheu a pagina e o scroll escorregou, ele
  // volta sem piscar. Se nao escorregou, nada acontece - o efeito nao briga
  // com a rolagem de quem esta lendo.
  useLayoutEffect(() => {
    const alvo = scrollAlvoRef.current;
    if (alvo == null) return;
    scrollAlvoRef.current = null;
    if (Math.abs(window.scrollY - alvo) > 1) window.scrollTo({ top: alvo, behavior: "auto" });
  }, [data]);

  const carregarBasesRemotas = useCallback(async () => {
    setBasesCarregando(true);
    const result = await listarBasesReferencia();
    if (result.ok) setBasesRemotas(result.bases || []);
    else if (result.status !== 401) showToast(result.error || "Não foi possível carregar as bases do Supabase.", "warn");
    setBasesCarregando(false);
  }, [showToast]);

  useEffect(() => { carregarBasesRemotas(); }, [carregarBasesRemotas]);

  const emptyOrc = {
    nome:"", descricao:"", obraId:obraIdFixo, cliente:"", local:"", areaM2:"",
    fonte:"SINAPI", dataBase:"", uf:"PE", referencias:[], desonerado:true, bdi:"23.25",
  };
  const [form, setForm] = useState(emptyOrc);
  const F = k => v => setForm(f=>({...f,[k]:v}));
  const selectWork = obraId => setForm(f=>budgetWorkDefaults(f,obraId,data.obras||[]));

  const todosOrcamentos=data.orcamentos||[];
  const carimboObra=useWorkContextObra();
  const {orcamentos,gruposOrcamento,orc}=selectBudgetWorkContext(todosOrcamentos,data.obras||[],{
    fixedWorkId:obraIdFixo,focusedWorkId:carimboObra,selectedBudgetId:selOrc,
  });
  // A lista só lê o carimbo (destaca a obra em foco): o topo mostra o carimbo como está.
  useWorkContextScreen(obraIdFixo?{mode:"locked",obraId:obraIdFixo,allowAll:false}:{mode:"passthrough"});
  const [addFloorOpen, setAddFloorOpen] = useState(false);
  const floors = memoryFloors(orc?.memoriaCalculo);
  const floorPairs = floors.map(f => [f.id, f.nome]);
  const floorsWithSlab = floors.filter(f => f.temLaje).map(f => f.id);
  const ITENS_NAV_MEMORIA = [
    {id:'fundacao',label:'FUNDAÇÃO',elementos:[{id:'fundacao',label:'Sapatas'}]},
    ...floors.map(f => ({id:f.id,label:f.nome,elementos:[
      {id:`${f.id}-pilares`,label:'Pilares'}, {id:`${f.id}-vigas`,label:'Vigas'},
      ...(f.temLaje ? [{id:`${f.id}-laje`,label:'Laje'}] : []),
      {id:`${f.id}-alvenaria`,label:'Alvenaria'},
    ]})),
  ];
  const baselineAtiva = orc?.obraId ? getActiveBudgetBaseline(data,orc.obraId,"controle") : {budget:null,case:"baseline_ausente"};
  const calc = useMemo(() => orc ? calcOrcamento(orc) : null, [orc]);
  const completion=useMemo(()=>budgetCompletion(orc),[orc]);
  const totalLabel=completion.partial?'Total parcial':'Total geral';
  const controleCustos=useMemo(()=>calcControleCustosOrcamento(data,orc),[data.solicitacoesCompra,data.pedidos,data.movEstoque,data.transacoes,orc]);
  const composicoesEmpresa = useMemo(()=>{
    const mapa=new Map();
    [...(orc?.composicoesProprias||[]),...(data.composicoesEmpresa||[])].forEach(comp=>mapa.set(comp.id||`${comp.codigo}`,comp));
    return[...mapa.values()];
  },[data.composicoesEmpresa,orc?.composicoesProprias]);
  // Insumos e composições compartilham a série interna ARCD001, ARCD002...
  const proximoCodigoProprio = useCallback(() => proximoCodigoArcd(data),
    [data.materiais,data.composicoes,data.composicoesEmpresa]);

  const referenciaKey = (orc?.referencias || []).join("|");
  const basesConsolidadas = useMemo(() => consolidarBasesReferencia(basesRemotas), [basesRemotas]);
  const basesVinculadas = useMemo(() => {
    const ids = new Set(orc?.referencias || []);
    return basesConsolidadas.filter(base => base.idsEquivalentes.some(id => ids.has(id)));
  }, [basesConsolidadas, referenciaKey]);
  const basesDisponiveis = useMemo(() => {
    const ids = new Set(orc?.referencias || []);
    return basesConsolidadas.filter(base => !base.idsEquivalentes.some(id => ids.has(id)) && base.status === "ready");
  }, [basesConsolidadas, referenciaKey]);
  const totalBasesDuplicadas = basesRemotas.length - basesConsolidadas.length;

  useEffect(() => {
    let ativo = true;
    const term = buscaDebounced.trim();
    if (!buscaModal || !orc || term.length < 2 || !(orc.referencias || []).length) {
      setResultadosRemotos([]); setBuscaRemotaAviso(""); setBuscaRemotaLoading(false);
      return () => { ativo = false; };
    }
    setBuscaRemotaLoading(true);
    const timer = window.setTimeout(async () => {
      const result = await pesquisarBasesReferencia(orc.referencias || [], term);
      if (!ativo) return;
      if (result.ok) { setResultadosRemotos(result.items || []); setBuscaRemotaAviso(result.warning || ""); }
      else { setResultadosRemotos([]); setBuscaRemotaAviso(result.error || "Falha na pesquisa das bases cadastradas."); }
      setBuscaRemotaLoading(false);
    }, 280);
    return () => { ativo = false; window.clearTimeout(timer); };
  }, [buscaDebounced, buscaModal, referenciaKey, selOrc]);

  // A curva so e recalculada quando o orcamento ou o agrupamento mudam -
  // ordenar milhares de itens a cada render travaria a tela.
  const abc = useMemo(
    () => orc ? projectBudgetABC(orc, { group:abcAgrupar }) : null,
    [orc, abcAgrupar]
  );

  // Area de referencia para a conferencia dimensional: a do orcamento; se ela
  // nao existir, cai na area construida da obra vinculada.
  const areaRef = useMemo(() => {
    if (!orc) return 0;
    if (Number(orc.areaM2) > 0) return Number(orc.areaM2);
    const obra = (data.obras || []).find(o => o.id === orc.obraId);
    return Number(obra?.areaM2 || 0);
  }, [orc, data.obras]);

  // Roda a conferencia dimensional (local, sem IA).
  const confResultado = useMemo(
    () => orc ? conferenciaDimensional(orc, areaRef) : null,
    [orc, areaRef]
  );
  const auditoriaResultado = useMemo(
    () => orc ? auditBudgetTechnicalScope(orc, areaRef) : null,
    [orc, areaRef]
  );
  const checklistAuditoria = useMemo(()=>{
    if(!orc)return[];
    const atuais=[
      ...(auditoriaResultado?.achados||[]).map(a=>({...a,id:`sys-${a.id}`,origem:"sistema"})),
      ...(confResultado?.alertas||[]).map(a=>({id:`dim-${a.chave}`,titulo:`Quantitativo de ${a.nome}`,detalhe:`Lançado ${fmtNum(a.qtd,1)} m²; referência aproximada ${fmtNum(a.esperado,1)} m²; desvio ${fmtPct(a.difPct,0)}. ${a.obs||""}`,nivel:a.status==="alto"?"critico":"atencao",acaoSugerida:"Conferir a memória de cálculo e o projeto antes de alterar a quantidade.",origem:"dimensional"})),
      ...(confIA?.achados||[]).map(a=>({...a,id:a.id.startsWith("ai-")?a.id:`ai-${a.id}`,origem:"ia"})),
    ];
    const salvos=new Map((orc.auditoriaChecklist||[]).map(item=>[item.id,item]));
    const mesclados=atuais.map(item=>({...item,...(salvos.get(item.id)||{}),titulo:item.titulo,detalhe:item.detalhe,nivel:item.nivel,acaoSugerida:item.acaoSugerida,origem:item.origem,ativo:true,status:salvos.get(item.id)?.status||"pendente"}));
    const ids=new Set(atuais.map(item=>item.id));
    (orc.auditoriaChecklist||[]).filter(item=>!ids.has(item.id)).forEach(item=>mesclados.push({...item,ativo:false}));
    return mesclados;
  },[orc,auditoriaResultado,confResultado,confIA]);

  // Pede a IA uma segunda leitura dos achados locais e do escopo real.
  // A resposta nao pode inventar quantitativos nem transformar ausencia de
  // texto em certeza: itens especiais entram como perguntas de escopo.
  const analisarDimensionalIA = async () => {
    if (!orc || !(orc.itens||[]).some(item=>item.tipo!=="titulo")) return;
    setConfIALoad(true);
    setConfIA(null);
    try {
      const locais=(auditoriaResultado?.achados||[]).map(a=>`- [${a.nivel}] ${a.titulo}: ${a.detalhe}`).join("\n");
      const dimensionais=(confResultado?.alertas||[]).map(a=>
        `- ${a.nome}: ${a.qtd.toFixed(1)} m2 lançado; referência ~${a.esperado.toFixed(1)} m2; desvio ${a.difPct.toFixed(0)}%`).join("\n");
      const itens=(orc.itens||[]).filter(item=>item.tipo!=="titulo").slice(0,140).map((item,i)=>
        `${i+1}. [${item.fonte||"SEM FONTE"}] ${item.codigo||"S/C"} | ${item.descricao||"SEM DESCRIÇÃO"} | ${item.quantidade||0} ${item.unidade||""} | R$ ${Number(item.precoUnit||0).toFixed(2)}`).join("\n");
      const prompt = `Atue como engenheiro civil orçamentista sênior, humano e colaborativo, auditando um orçamento executivo privado em Caruaru/PE. `
        + `Faça uma revisão crítica realista, sem inventar projeto, quantidade, preço ou obrigação contratual. `
        + `Ausência na planilha não prova que o serviço faça parte do contrato: classifique como FALHA PROVÁVEL, `
        + `RISCO/INCONSISTÊNCIA, CONFIRMAR ESCOPO ou EXIGE COTAÇÃO. Priorize impacto em custo, prazo, desempenho, `
        + `segurança e retrabalho. Verifique interfaces e complementos, não apenas nomes soltos.\n\n`
        + `DADOS: orçamento "${orc.nome}"; área ${areaRef||"não informada"} m2; BDI ${Number(orc.bdi||0)}%; `
        + `base ${orc.fonte||"não informada"} ${orc.dataBase||"sem competência"}; ${(orc.itens||[]).length} linhas.\n\n`
        + `ACHADOS OBJETIVOS DO SISTEMA:\n${locais||"Nenhum."}\n\n`
        + `DIVERGÊNCIAS DIMENSIONAIS:\n${dimensionais||"Nenhuma ou sem área para conferir."}\n\n`
        + `ITENS DA PLANILHA:\n${itens}\n\n`
        + `Entregue: (1) resumo executivo; (2) falhas prováveis com evidência na lista; (3) itens a confirmar, incluindo `
        + `hidromassagem/SPA, ar-condicionado, bancadas/pedras, esquadrias/vidros, impermeabilizações, instalações e entrega; `
        + `(4) itens que devem ser cotados no mercado, explicando escopo mínimo da cotação; (5) perguntas objetivas ao projetista/cliente. `
        + `Para bancadas de granito/quartzo, esquadrias, vidros, marcenaria, climatização e equipamentos especiais, não trate `
        + `preço SINAPI/ORSE como proposta comercial: recomende cotação quando aplicável. Cite o item que motivou cada alerta. `
        + `Não cite norma específica sem ter certeza; indique validação pelo responsável técnico. `
        + `Retorne SOMENTE JSON válido, sem markdown, no formato {"resumo":"curto e claro","achados":[{"id":"ai-identificador-curto","titulo":"ação verificável","detalhe":"evidência e motivo","nivel":"critico|atencao|cotacao|escopo","acaoSugerida":"o que o operador deve verificar ou corrigir","itemRelacionado":"código ou descrição, se houver"}],"perguntas":["pergunta objetiva"]}. Cada achado deve poder ser revisado individualmente como checklist.`;
      const j = await chamarIA({ modulo:"orcamento", prompt, contexto:{obra:(data.obras||[]).find(o=>o.id===orc.obraId)?.name||"",orcamentoId:orc.id,orcamento:orc.nome} });
      if (!j.ok) throw new Error(j.error || `IA respondeu ${j.status}`);
      const resposta=jsonDaRespostaIA(j.reply||j.answer||"");
      const resultadoIA={resumo:String(resposta.resumo||""),perguntas:Array.isArray(resposta.perguntas)?resposta.perguntas.filter(Boolean):[],achados:(Array.isArray(resposta.achados)?resposta.achados:[]).map((a,i)=>({id:String(a.id||`ai-${i+1}`).replace(/[^a-zA-Z0-9_-]/g,"-").slice(0,80),titulo:String(a.titulo||"Verificação sugerida pela IA"),detalhe:String(a.detalhe||""),nivel:["critico","atencao","cotacao","escopo"].includes(a.nivel)?a.nivel:"atencao",acaoSugerida:String(a.acaoSugerida||"Revisar o item e registrar a decisão."),itemRelacionado:String(a.itemRelacionado||""),origem:"ia"}))};
      setConfIA(resultadoIA);
      const existentes=orc.auditoriaChecklist||[],idsExistentes=new Set(existentes.map(item=>item.id));
      const novos=resultadoIA.achados.map(item=>({...item,id:item.id.startsWith("ai-")?item.id:`ai-${item.id}`,status:"pendente",observacao:"",ativo:true,atualizadoEm:new Date().toISOString(),atualizadoPor:"IA · aguardando revisão"})).filter(item=>!idsExistentes.has(item.id));
      if(novos.length)salvarOrc({auditoriaChecklist:[...existentes,...novos]});
    } catch (e) {
      setConfIA({resumo:"Não foi possível concluir a segunda análise agora. A auditoria local permanece disponível para revisão.",achados:[],perguntas:[]});
    } finally {
      setConfIALoad(false);
    }
  };

  // Usado pelo mapeamento manual de colunas ao importar uma planilha de
  // ORÇAMENTO (não de base de referência - isso agora é só admin, ver
  // src/domains/administracao/components/BasesPrecoAdmin.jsx), mais
  // abaixo em montarLinhasImportacao/colMapModal.
  // "1.234,56" | 1234.56 | "" → number
  const parseBR = (v) => {
    if (typeof v === "number") return v;
    const s = String(v ?? "").trim();
    if (!s) return 0;
    const limpo = s.replace(/[^\d,.-]/g, "");
    const ultimaVirgula = limpo.lastIndexOf(",");
    const ultimoPonto = limpo.lastIndexOf(".");
    let normalizado = limpo;
    if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
      normalizado = ultimaVirgula > ultimoPonto
        ? limpo.replace(/\./g, "").replace(",", ".")
        : limpo.replace(/,/g, "");
    } else if (ultimaVirgula >= 0) {
      normalizado = limpo.replace(/\./g, "").replace(",", ".");
    }
    const n = Number(normalizado);
    return isNaN(n) ? 0 : n;
  };


  //  Preço efetivo de uma composição
  // Favoritos já vêm com preço congelado (precoUnit). Itens vindos da base
  // trazem as duas colunas; escolhemos conforme o orçamento (desonerado ou
  // não) e caímos na outra se a preferida estiver vazia - comum, já que
  // muitas planilhas de referência só preenchem uma das duas.
  const precoDoItem = (it, orcAtual) => {
    if (it.precoUnit != null && it.precoUnit > 0) return it.precoUnit;   // favorito
    const des = Number(it.precoDes || 0);
    const nao = Number(it.precoNao || 0);
    const querDes = orcAtual?.desonerado !== false;
    if (querDes) return des > 0 ? des : nao;
    return nao > 0 ? nao : des;
  };

  // Indica se o preço usado veio da coluna oposta à escolhida no orçamento
  const precoFoiSubstituido = (it, orcAtual) => {
    if (it.precoUnit != null && it.precoUnit > 0) return false;
    const des = Number(it.precoDes || 0);
    const nao = Number(it.precoNao || 0);
    const querDes = orcAtual?.desonerado !== false;
    return querDes ? (des <= 0 && nao > 0) : (nao <= 0 && des > 0);
  };

  //  Base de busca: favoritos (curadoria da empresa, ver data.baseFavoritos)
  const baseBusca = useMemo(() => {
    const mapa=new Map();
    [...(data.baseFavoritos||[]),...composicoesEmpresa.map(composicaoComoReferencia)].forEach(item=>mapa.set(`${item.fonte||""}|${item.codigo}`,{...item,_fav:true}));
    return [...mapa.values()];
  }, [data.baseFavoritos,composicoesEmpresa]);

  // Busca sem acento: ninguém digita "VEDAÇÃO" na barra de pesquisa.
  // Normaliza os dois lados (NFD + remove diacríticos) antes de comparar.
  const semAcento = (s) =>
    String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // Índice de busca pré-computado - evita normalizar 17k descrições a cada tecla
  const baseIndexada = useMemo(
    () => baseBusca.map(i => ({ ...i, _q: semAcento(i.codigo + " " + i.descricao) })),
    [baseBusca]
  );

  const resultadosLocais = useMemo(() => {
    const q = semAcento(buscaDebounced.trim());
    if (!q) return baseIndexada.filter(i => i._fav).slice(0, 50);

    // Todos os termos precisam aparecer ("alvenaria vedacao" acha os dois)
    const termos = q.split(/\s+/).filter(Boolean);
    const achados = baseIndexada.filter(i => termos.every(t => i._q.includes(t)));

    // Ranking por relevância. As descrições do SINAPI são longas e citam
    // vários materiais de passagem, então sem ranking a busca por "alvenaria"
    // devolve composições de armação que só mencionam alvenaria no fim.
    const score = (i) => {
      let s = 0;
      // 1. Código exato → topo absoluto
      if (i.codigo.toLowerCase() === q) s -= 10000;
      // 2. Expressão inteira aparece junta
      const junto = i._q.indexOf(q);
      if (junto >= 0) s -= 3000 - Math.min(junto, 2000);
      // 3. Quanto mais cedo o 1º termo aparece, melhor
      s += Math.min(i._q.indexOf(termos[0]), 400);
      // 4. Descrição curta é mais específica
      s += Math.min(i.descricao.length / 20, 40);
      // 5. Favoritos ganham um empurrão
      if (i._fav) s -= 500;
      return s;
    };

    // Pré-computa o score UMA vez por item. Chamar score() dentro do
    // comparador o executaria ~nlog(n) vezes - com 17 mil itens isso
    // domina o custo da busca.
    const comScore = achados.map(i => ({ i, s: score(i) }));
    comScore.sort((a, b) => a.s - b.s);
    return comScore.slice(0, 60).map(x => x.i);
  }, [buscaDebounced, baseIndexada]);

  const resultados = useMemo(() => {
    const out = [], seen = new Set();
    [...resultadosLocais, ...resultadosRemotos].forEach(item => {
      const key = `${item.fonte || "SINAPI"}:${String(item.codigo || "").replace(/^0+(?=\d)/, "")}`;
      if (!item.codigo || seen.has(key)) return;
      seen.add(key); out.push(item);
    });
    return out.slice(0, 80);
  }, [resultadosLocais, resultadosRemotos]);
  const temBasePesquisa = baseBusca.length > 0 || basesVinculadas.length > 0;

  // Pesquisa acionada dentro da propria coluna Descricao do orcamento.
  const resultadosLinhaLocais = useMemo(() => {
    const q = semAcento(buscaLinhaDebounced.trim());
    if (!buscaLinha.itemId || q.length < 2) return [];
    const termos = q.split(/\s+/).filter(Boolean);
    return baseIndexada
      .filter(item => termos.every(termo => item._q.includes(termo)))
      .map(item => {
        const pos = item._q.indexOf(q);
        const codigoExato = semAcento(item.codigo) === q;
        return {item, score:(codigoExato ? -10000 : 0) + (pos >= 0 ? pos - 3000 : 0) + Math.min(item.descricao.length / 20, 40) - (item._fav ? 500 : 0)};
      })
      .sort((a,b) => a.score - b.score)
      .slice(0, 30)
      .map(resultado => resultado.item);
  }, [buscaLinha.itemId, buscaLinhaDebounced, baseIndexada]);

  const resultadosLinha = useMemo(() => {
    const lista = [], vistos = new Set();
    [...resultadosLinhaLocais, ...resultadosLinhaRemotos].forEach(item => {
      const codigo = String(item.codigo || "").trim().toUpperCase().replace(/^0+(?=\d)/, "");
      const chave = `${item.fonte || "SINAPI"}:${codigo}`;
      if (!item.codigo || vistos.has(chave)) return;
      vistos.add(chave);
      lista.push(item);
    });
    return lista.slice(0, 40);
  }, [resultadosLinhaLocais, resultadosLinhaRemotos]);

  useEffect(() => {
    let ativo = true;
    const termo = buscaLinhaDebounced.trim();
    if (!buscaLinha.itemId || termo.length < 2 || !orc || !(orc.referencias || []).length) {
      setResultadosLinhaRemotos([]);
      setBuscaLinhaLoading(false);
      setBuscaLinhaAviso("");
      return () => { ativo = false; };
    }
    setBuscaLinhaLoading(true);
    setBuscaLinhaAviso("");
    const timer = window.setTimeout(async () => {
      const resposta = await pesquisarBasesReferencia(orc.referencias, termo);
      if (!ativo) return;
      if (resposta.ok) {
        setResultadosLinhaRemotos(resposta.items || []);
        setBuscaLinhaAviso(resposta.warning || "");
      } else {
        setResultadosLinhaRemotos([]);
        setBuscaLinhaAviso(resposta.error || "Falha ao pesquisar as bases vinculadas.");
      }
      setBuscaLinhaLoading(false);
    }, 120);
    return () => { ativo = false; window.clearTimeout(timer); };
  }, [buscaLinha.itemId, buscaLinhaDebounced, referenciaKey, selOrc]);

  useEffect(()=>{
    let ativo=true;
    const termo=compBuscaDebounced.trim();
    if(!["proprias","insumos"].includes(orcAba)||!orc||termo.length<2){
      setCompResultados([]);setCompBuscaLoading(false);setCompBuscaAviso("");
      return()=>{ativo=false;};
    }
    const materiaisLocais=compTipoBusca==="COMPOSICAO"?[]:(data.materiais||[]).filter(item=>item.ativo!==false&&
      correspondeBuscaComposicao(item,termo)).map(item=>({
        fonte:"PRÓPRIA",tipoItem:"INSUMO",codigo:item.codigo,descricao:item.descricao,
        unidade:maiusculoOrcamento(item.unidade||"UN"),precoUnit:Number(item.precoMedio||0),_local:true,
      }));
    const propriasLocais=compTipoBusca==="INSUMO"?[]:composicoesEmpresa.map(composicaoComoReferencia).filter(item=>correspondeBuscaComposicao(item,termo));
    const locais=[...materiaisLocais,...propriasLocais];
    if(!(orc.referencias||[]).length){setCompResultados(locais);setCompBuscaLoading(false);setCompBuscaAviso("");return()=>{ativo=false;};}
    setCompBuscaLoading(true);setCompBuscaAviso("");
    const timer=window.setTimeout(async()=>{
      const resposta=await pesquisarInsumosReferencia(orc.referencias,termo,compTipoBusca);
      if(!ativo)return;
      if(resposta.ok){setCompResultados([...locais,...(resposta.items||[])]);setCompBuscaAviso(resposta.warning||"");}
      else{setCompResultados(locais);setCompBuscaAviso(resposta.error||"Falha ao pesquisar insumos e composicoes.");}
      setCompBuscaLoading(false);
    },120);
    return()=>{ativo=false;window.clearTimeout(timer);};
  },[compBuscaDebounced,compTipoBusca,orcAba,referenciaKey,selOrc,data.materiais,composicoesEmpresa]);

  //  CRUD orçamento
  const criarOrc = () => {
    if (!form.nome.trim()) { showToast("Informe o nome do orçamento.","error"); return; }
    const id=uid(), agora=new Date().toISOString();
    const novo = {
      id, versionId:id, versionNumber:1, revisionOf:"", versionStatus:"rascunho",
      ...form,
      areaM2: Number(form.areaM2||0),
      bdi:    Number(form.bdi||0),
      createdAt: agora, updatedAt:agora, createdById:currentUser?.id||"", createdBy:currentUser?.nome||"",
      status: "rascunho",
      auditoriaChecklist: [],
      etapas: ETAPAS_PADRAO.map(nome => ({ id:uid(), nome, parentId:"" })),
      itens: [],
    };
    update({ ...data, orcamentos:[...todosOrcamentos, novo] });
    setNovoModal(false);
    setForm(emptyOrc);
    setSelOrc(novo.id);
    setView("editor");
    showToast("Orçamento criado com as 16 etapas padrão.");
  };

  // Copia o orçamento (etapas + itens) de uma obra de origem para a obra de
  // destino, com ids novos. Se a obra de origem já tiver um cronograma
  // (plano) montado, copia junto - remapeado para as novas etapas e com as
  // datas deslocadas para começar hoje.
  const copiaRef = useRef({});
  // Grava e só devolve true com a confirmação; a falha é avisada aqui.
  const gravar = async mudar => {
    let salvo;
    try { salvo = await update(mudar); } catch (error) { salvo = {reason:error?.message}; }
    if (!salvo?.ok) showToast(salvo?.reason||"Ainda sem confirmação do servidor. A edição está guardada e será enviada; confira antes de repetir.","error");
    return Boolean(salvo?.ok);
  };
  const confirmarCopiaDeObra = async () => {
    if(copiando)return;
    const obraDestinoId = obraIdFixo || form.obraId;
    if (!copiarModal?.orcOrigemId) { showToast("Selecione o orçamento de origem.","error"); return; }
    if (!obraDestinoId) { showToast("Selecione a obra de destino.","error"); return; }
    const orcOrigem = orcamentosParaCopia.find(o => o.id === copiarModal.orcOrigemId);
    if (!orcOrigem) { showToast("Orçamento de origem não encontrado.","error"); return; }

    const planoOrigem = planosParaCopia.find(p => p.obraId === copiarModal.obraOrigemId);
    const planoDestinoExistente = planosParaCopia.find(p => p.obraId === obraDestinoId);
    if (planoDestinoExistente?.tarefas?.length && planoOrigem?.tarefas?.length
        && !await confirmar({title:`Substituir o cronograma de ${(data.obras||[]).find(o=>o.id===obraDestinoId)?.name||"destino"}?`,
          description:`${contar(planoDestinoExistente.tarefas.length,"tarefa sai","tarefas saem")} do cronograma atual, com as datas e o progresso, e as da obra de origem entram no lugar.`,confirmLabel:"Substituir cronograma",tone:"danger"})) {
      return;
    }

    const agora = new Date().toISOString();
    // Repetir a mesma cópia depois de uma resposta perdida usa o mesmo id.
    const chave = JSON.stringify([copiarModal.orcOrigemId,obraDestinoId,!!copiarModal.repetirQuantidades,form.nome]);
    const id = copiaRef.current.chave===chave ? copiaRef.current.id : uid();
    copiaRef.current = {chave,id};
    // A cópia tolera item sem etapa; ciclo e id duplicado continuam barrados aqui.
    let copia;
    try { copia = clonarEstruturaOrcamento(orcOrigem, uid, { zerarQuantidades: !copiarModal.repetirQuantidades }); }
    catch (error) { showToast(error?.message || "O orçamento de origem não pôde ser copiado.","error"); return; }
    const { etapas, itens, etapaIdMap, itensSemEtapa } = copia;
    const novo = {
      id, versionId:id, versionNumber:1, revisionOf:"", versionStatus:"rascunho",
      nome: String(form.nome||"").trim() || `Cópia de ${orcOrigem.nome}`,
      descricao: orcOrigem.descricao||"", cliente: orcOrigem.cliente||"", local: orcOrigem.local||"",
      areaM2: orcOrigem.areaM2||0, fonte: orcOrigem.fonte||"SINAPI", uf: orcOrigem.uf||"PE",
      dataBase: orcOrigem.dataBase||"", desonerado: orcOrigem.desonerado!==false, bdi: orcOrigem.bdi||0,
      obraId: obraDestinoId,
      createdAt: agora, updatedAt:agora, createdById:currentUser?.id||"", createdBy:currentUser?.nome||"",
      status: "rascunho",
      auditoriaChecklist: [],
      etapas, itens,
    };

    let planoNovo = null;
    if (planoOrigem?.tarefas?.length) {
      const { tarefas, marcos } = clonarCronogramaPlano(planoOrigem, etapaIdMap, { hoje: today(), gerarId: uid });
      planoNovo = {
        id: uid(), obraId: obraDestinoId, budgetId: id, budgetVersionId: id,
        inicio: today(), tarefas, marcos,
        diasSemana: planoOrigem.diasSemana||[1,2,3,4,5,6],
        pularFeriados: planoOrigem.pularFeriados!==false,
        usarFeriadosCadastrados: planoOrigem.usarFeriadosCadastrados||false,
        feriados: planoOrigem.feriados||[],
      };
    }

    setCopiando(true);
    const salvo = await gravar(atual => {
      if ((atual.orcamentos||[]).some(o=>o.id===id)) return atual;
      const planos = atual.planos||[];
      return { ...atual, orcamentos:[...(atual.orcamentos||[]), novo], planos: !planoNovo ? planos
        : planos.some(p=>p.obraId===obraDestinoId) ? planos.map(p => p.obraId===obraDestinoId ? planoNovo : p) : [...planos, planoNovo] };
    });
    setCopiando(false);
    if (!salvo) return;
    copiaRef.current = {};
    setCopiarModal(null);
    setForm(emptyOrc);
    setSelOrc(novo.id);
    setView("editor");
    const avisoSemEtapa = itensSemEtapa ? ` ${contar(itensSemEtapa,"item estava sem etapa na origem e foi reunido","itens estavam sem etapa na origem e foram reunidos")} em "${ETAPA_SEM_ETAPA}": mova para a etapa correta.` : "";
    showToast((planoNovo
      ? `Orçamento e cronograma copiados de "${obrasParaCopia.find(o=>o.id===copiarModal.obraOrigemId)?.name||"outra obra"}".`
      : `Orçamento copiado de "${obrasParaCopia.find(o=>o.id===copiarModal.obraOrigemId)?.name||"outra obra"}". A obra de origem não tinha cronograma para copiar.`)+avisoSemEtapa, itensSemEtapa?"warn":undefined);
  };

  const salvarOrc = (patch) => {
    if (budgetIsImmutable(orc)) { showToast("Esta versão está aprovada e imutável. Crie uma revisão para alterá-la.","warn"); return; }
    scrollAlvoRef.current = window.scrollY;
    const latest = dataAtualRef.current;
    const merged = reconcileOptimisticSnapshot({latest,rendered:data,intended:{...data,orcamentos:todosOrcamentos.map(o=>o.id===selOrc?{...o,...patch}:o)}});
    const before = (latest.orcamentos || []).find(o=>o.id===selOrc) || orc;
    let next = merged.orcamentos.find(o=>o.id===selOrc);
    next = reconcileBudgetFloors(next);
    const structural = !!patch.memoriaCalculo;
    if(structural)next=trackManualStructuralChanges(before,next);
    const sync = structural ? syncStructuralQuantities(before,next) : null;
    if (sync) next = sync.budget;
    next = syncItemMemories(next).budget;
    if(patch.etapas||patch.itens){const error=budgetHierarchyError(next);if(error){showToast(error,'error');return Promise.resolve({ok:false,reason:error});}}
    const receipt=budgetChangeReceipt(before,next);
    if(receipt.keys.length)setBudgetReceipt(receipt);
    const sequence = ++memorySaveSequence.current;
    setMemorySave({id:selOrc,state:'saving'});
    if(structural) {
      setMemoryReceipt(patch.itens || patch.etapas ? null : {budgetId:selOrc,beforeMemory:before.memoriaCalculo,afterMemory:next.memoriaCalculo,changes:sync.changes});
    }
    const nextData = {...merged,orcamentos:merged.orcamentos.map(o=>o.id===selOrc?{...next,updatedAt:new Date().toISOString()}:o)};
    dataAtualRef.current = nextData;
    const pending = update(nextData);
    Promise.resolve(pending).then(result=>{
      if(!result?.ok&&dataAtualRef.current===nextData)dataAtualRef.current=latest;
      if(sequence===memorySaveSequence.current) setMemorySave({id:selOrc,state:result?.ok?'saved':'error',message:result?.reason});
    }).catch(error=>{
      if(dataAtualRef.current===nextData)dataAtualRef.current=latest;
      if(sequence===memorySaveSequence.current) setMemorySave({id:selOrc,state:'error',message:error.message});
    });
    return pending;
  };
  const desfazerAlteracaoOrcamento = async () => {
    const current=dataAtualRef.current;
    try {
      const restored=undoBudgetChange(current.orcamentos.find(o=>o.id===selOrc),budgetReceipt);
      const sequence=++memorySaveSequence.current;
      setMemorySave({id:selOrc,state:'saving'});
      const next={...current,orcamentos:current.orcamentos.map(o=>o.id===selOrc?{...restored,updatedAt:new Date().toISOString()}:o)};
      dataAtualRef.current=next;
      const saved=await update(next);
      if(sequence===memorySaveSequence.current){
        setMemorySave({id:selOrc,state:saved?.ok?'saved':'error',message:saved?.reason});
        if(saved?.ok){setBudgetReceipt(null);setMemoryReceipt(null);setUndoEtapa(null);}
      }
    } catch(error){showToast(error.message,'warn');setMemorySave({id:selOrc,state:'error',message:error.message});}
  };
  const desfazerAtualizacaoMemoria = async () => {
    const current=dataAtualRef.current;
    const budget=(current.orcamentos || []).find(o=>o.id===selOrc);
    try {
      const restored=undoStructuralChange(budget,memoryReceipt);
      const sequence=++memorySaveSequence.current;
      setMemorySave({id:selOrc,state:'saving'});
      const nextData={...current,orcamentos:current.orcamentos.map(o=>o.id===selOrc?{...restored,updatedAt:new Date().toISOString()}:o)};
      dataAtualRef.current=nextData;
      const result=await update(nextData);
      if(sequence===memorySaveSequence.current){
        setMemorySave({id:selOrc,state:result?.ok?'saved':'error',message:result?.reason});
        if(result?.ok)setMemoryReceipt(null);
      }
    } catch(error) { showToast(error.message,'warn'); }
  };

  // Memória de cálculo estrutural - painel de referência por pavimento
  // Medidas vinculadas atualizam as quantidades no mesmo salvamento.
  const sapatasFundacao = useMemo(() => recuperarGeometriaSapatas(orc?.memoriaCalculo?.fundacao?.sapatas || []), [orc?.memoriaCalculo?.fundacao?.sapatas]);
  const avisosMemoria = (orc?.memoriaCalculo?.avisosImportacao || []).filter(aviso => !/pilares usam o quadro-resumo|aço de laje no quadro-resumo/.test(aviso)).filter(aviso => !(sapatasFundacao.length && sapatasFundacao.every(s=>!s.geometriaPendente) && aviso.startsWith("Fundação: alturas preservadas")));
  const resumoSapatasFundacao = useMemo(() => resumoSapatas(sapatasFundacao), [sapatasFundacao]);
  const salvarSapatasFundacao = (novaLista) => salvarOrc({
    memoriaCalculo: { ...(orc?.memoriaCalculo || {}), fundacao: { ...(orc?.memoriaCalculo?.fundacao || {}), sapatas: novaLista } },
  });
  // Achado da crítica Impeccable (27/08/2026): o padrão de folga/profundidade
  // de escavação era só estado local da tela - um valor específico do
  // canteiro (ex.: 25cm em vez de 20cm) se perdia ao recarregar a página.
  // Agora vive no próprio orçamento e vale também para tipos novos.
  const padraoEscavacaoFundacao = orc?.memoriaCalculo?.fundacao?.padraoEscavacao
    || { folga: FOLGA_ESCAVACAO_PADRAO_M, profundidade: PROFUNDIDADE_ESCAVACAO_PADRAO_M };
  const salvarPadraoEscavacaoFundacao = patch => salvarOrc({
    memoriaCalculo: { ...(orc?.memoriaCalculo || {}), fundacao: { ...(orc?.memoriaCalculo?.fundacao || {}), padraoEscavacao: { ...padraoEscavacaoFundacao, ...patch } } },
  });
  const adicionarSapataTipo = () => salvarSapatasFundacao([...sapatasFundacao, novaSapataTipo({
    id: uid(), folgaEscavacao: padraoEscavacaoFundacao.folga, profundidadeEscavacao: padraoEscavacaoFundacao.profundidade,
  })]);

  // Pilares/Vigas/Lajes (Térreo/1º Pavimento/Cobertura) - mesmo painel de
  // referência dentro do orçamento, guardado por pavimento
  // (memoriaCalculo.<pavimento>.pilar/viga/laje). Os três são um objeto
  // único por pavimento, não uma lista por tipo/elemento - achado real,
  // pedido direto do usuário (27/08/2026): o orçamento só usa o total do
  // pavimento inteiro (mesmo formato SINAPI de vigas/lajes), nunca o
  // detalhe por pilar - ver novaPilarPavimento/novaVigaPavimento/
  // novaLajePavimento em memoria-calculo-estrutural.js.
  //
  // Mescla com os padrões em vez de "tudo ou nada" (`||`) - um objeto já
  // salvo ANTES do aço virar `acoPorBitola` (achado real, produção,
  // 27/08/2026: "Cannot read properties of undefined (reading 'map')" ao
  // abrir a Memória de Cálculo) é um objeto de verdade, então o `||` nunca
  // cai no padrão novo - ficava sem `acoPorBitola` nenhum, e o editor
  // quebrava tentando `.map` num `undefined`.
  const pilarDoPavimento = pav => ({ ...novaPilarPavimento(), ...(aplicarCriterioEstrutural(orc?.memoriaCalculo)?.[pav]?.pilar || {}) });
  const salvarPilarDoPavimento = (pav, patch) => salvarOrc({
    memoriaCalculo: { ...(orc?.memoriaCalculo || {}), [pav]: { ...(orc?.memoriaCalculo?.[pav] || {}), pilar: { ...pilarDoPavimento(pav), ...patch, precisaRevisar: false } } },
  });
  const vigaDoPavimento = pav => ({ ...novaVigaPavimento(), ...(aplicarCriterioEstrutural(orc?.memoriaCalculo)?.[pav]?.viga || {}) });
  const salvarVigaDoPavimento = (pav, patch) => salvarOrc({
    memoriaCalculo: { ...(orc?.memoriaCalculo || {}), [pav]: { ...(orc?.memoriaCalculo?.[pav] || {}), viga: { ...vigaDoPavimento(pav), ...patch } } },
  });
  const lajeDoPavimento = pav => ({ ...novaLajePavimento(), ...(aplicarCriterioEstrutural(orc?.memoriaCalculo)?.[pav]?.laje || {}) });
  const salvarLajeDoPavimento = (pav, patch) => salvarOrc({
    memoriaCalculo: { ...(orc?.memoriaCalculo || {}), [pav]: { ...(orc?.memoriaCalculo?.[pav] || {}), laje: { ...lajeDoPavimento(pav), ...patch } } },
  });
  // Concreto/fôrma/aço somados de Pilares+Vigas+Laje de UM pavimento - usado
  // tanto no resumo do cabeçalho do próprio pavimento quanto no resumo geral
  // da memória inteira (mesma conta, dois lugares, uma função só).
  const totaisDoPavimento = pav => {
    const pilar = pilarDoPavimento(pav), viga = vigaDoPavimento(pav);
    let concreto = Number(pilar.concretoM3||0) + Number(viga.concretoM3||0);
    let forma = Number(pilar.formaM2||0) + Number(viga.formaM2||0);
    let aco = somaAcoPorBitola(pilar.acoPorBitola) + somaAcoPorBitola(viga.acoPorBitola);
    if (floorsWithSlab.includes(pav)) {
      const laje = lajeDoPavimento(pav);
      concreto += Number(laje.volumeM3||0);
      aco += laje.acoSemBitolas ? Number(laje.acoTotalProjetoKg||0) : somaAcoPorBitola(laje.acoPorBitola) + calcularAcoVigotaLaje(laje);
    }
    return { concreto, forma, aco };
  };
  // Resumo geral do topo (pedido do usuário: leitura rápida antes de entrar
  // na memória detalhada) - soma Fundação + os três pavimentos.
  const resumoGeralMemoria = (() => {
    const t = resumoSapatasFundacao.totais;
    let concreto = t.volumeSapata, forma = t.formaArea, aco = t.pesoAco;
    for (const [pav] of floorPairs) {
      const tp = totaisDoPavimento(pav);
      concreto += tp.concreto; forma += tp.forma; aco += tp.aco;
    }
    return { concreto, forma, aco, escavacao: t.volumeEscavacao };
  })();

  const linhasEstruturais = structuralBudgetRows(orc);
  const memoryIssues = auditStructuralLinks(orc);
  const budgetIssues = auditWholeBudget(orc);
  const changeItemScope=async (itemId,exclude,reason)=>{
    const latest=(dataAtualRef.current.orcamentos||[]).find(budget=>budget.id===selOrc);
    if(!latest||budgetIsImmutable(latest)||!currentUser?.id)throw new Error('Abra uma versão editável com seu perfil para alterar o escopo.');
    const item=latest.itens.find(row=>row.id===itemId);
    if(!item||!exclude&&!budgetScopeExclusion(item))throw new Error('O item mudou. Feche e abra novamente a conferência.');
    const next=changeBudgetScopeExclusion(item,{exclude,reason,actorId:currentUser.id,actorName:currentUser.nome||currentUser.email,now:new Date().toISOString()});
    const saved=await salvarOrc({itens:latest.itens.map(row=>row.id===itemId?next:row)});
    if(!saved?.ok)throw new Error(saved?.reason||'Não foi possível salvar a decisão. Tente novamente.');
  };
  const copiedFloorsToRecover = copiedFloorRecoveries(orc);
  const abrirOcorrenciaOrcamento = issue => {
    if(issue.floorId){setFloorEditorOpen(true);return;}
    setAuditTarget(null);
    if(issue.destination==='item-memory'){
      setOrcAba('memoria');setDisciplinaMemoria('itens');setItemMemoryFocus(issue.itemId);
    } else if(issue.destination==='memory'){
      setOrcAba('memoria');setDisciplinaMemoria('estrutural');
      setElementoAbertoMemoria(current=>({...current,[issue.scope]:true}));
      requestAnimationFrame(()=>setAuditTarget(issue.scope));
    } else {
      setOrcAba('orcamento');setEtapasFechadas({});
      if(!(orc.etapas || []).some(s=>s.id===issue.stageId))setItemPosition({id:issue.itemId,stageId:'',position:1});
      requestAnimationFrame(()=>setAuditTarget(`budget-item-${issue.itemId}`));
    }
  };
  const aplicarDestinosMemoria = async scope => {
    const atual = dataAtualRef.current;
    const vigente = (atual.orcamentos || []).find(o=>o.id===selOrc);
    if (!vigente) return false;
    const resultado = applyStructuralBudgetLinks(vigente, scope);
    if (!resultado.ok) { showToast(resultado.reason,"warn"); return false; }
    scrollAlvoRef.current = window.scrollY;
    try {
      const salvo = await salvarOrc({itens:resultado.budget.itens,memoriaCalculo:resultado.budget.memoriaCalculo});
      if (!salvo?.ok) { showToast(salvo?.reason||"Não foi possível confirmar o salvamento das quantidades.","error"); return false; }
      showToast(`${contar(resultado.count,"item atualizado","itens atualizados")} com os quantitativos da memória.`);
      return true;
    } catch (error) { showToast(error?.message||"Falha ao aplicar quantitativos.","error"); return false; }
  };
  const renderDestinosMemoria = scope => <StructuralBudgetLinks scope={scope} rows={linhasEstruturais[scope]} budget={orc}
    onNavigateTarget={item=>abrirOcorrenciaOrcamento({destination:'budget',itemId:item.id,stageId:item.etapaId})}
    onApply={()=>aplicarDestinosMemoria(scope)} readOnly={budgetIsImmutable(orc)} onChange={(key, itemId) => salvarOrc({ memoriaCalculo: {
      ...(orc.memoriaCalculo || {}), vinculosEstruturais: { ...(orc.memoriaCalculo?.vinculosEstruturais || {}), [key]: itemId },
    } })}/>;

  // Hidrossanitário (28/08/2026) - não quebra por pavimento como o
  // estrutural (a folha "Tabelas e Detalhes" do projeto já consolida a obra
  // inteira), então vive direto em memoriaCalculo.hidrossanitario, sem
  // chave de pavimento.
  const hidrossanitarioDoOrc = () => ({ ...novoHidrossanitario(), ...(orc?.memoriaCalculo?.hidrossanitario || {}) });
  const salvarHidrossanitario = patch => salvarOrc({
    memoriaCalculo: { ...(orc?.memoriaCalculo || {}), hidrossanitario: { ...hidrossanitarioDoOrc(), ...patch } },
  });
  const salvarTabelaHidrossanitario = (chave, lista) => salvarHidrossanitario({ [chave]: lista });

  // Editor de aço por bitola, reaproveitado pelo cartão de Vigas, de Laje e
  // pelo resumo de Pilares - cada bitola é uma linha (∅ + kg), igual ao
  // "Resumo Aço" que o próprio projeto imprime por folha. Uma lista vazia
  // mostra só o botão de adicionar.
  const renderEditorAcoPorBitola = (listaOuIndefinida, salvarLista, totalLabel="Total") => {
    const lista = listaOuIndefinida || []; // defesa extra - ver achado real no vigaDoPavimento/lajeDoPavimento acima
    const atualizarLinha = (indice, patch) => salvarLista(lista.map((l, i) => i === indice ? { ...l, ...patch } : l));
    const removerLinha = indice => salvarLista(lista.filter((_, i) => i !== indice));
    const adicionarLinha = () => salvarLista([...lista, { bitola: BITOLAS_ACO[0], kg: 0 }]);
    return (
      <div style={{display:"flex",flexDirection:"column",gap:0}}>
        {lista.length>0&&(
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 22px",gap:"var(--arcd-space-1)",padding:"var(--arcd-space-0) var(--arcd-space-half) var(--arcd-space-1)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",marginBottom:"var(--arcd-space-1)"}}>
            <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-muted)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Bitola</span>
            <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-muted)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",textAlign:"right"}}>Peso</span>
            <span/>
          </div>
        )}
        {lista.map((l,i)=>(
          <div key={i} style={{display:"grid",gridTemplateColumns:"1fr 1fr 22px",gap:"var(--arcd-space-1)",alignItems:"center",padding:"var(--arcd-space-half) var(--arcd-space-0)"}}>
            <SelectControl aria-label="Bitola" value={l.bitola} onChange={e=>atualizarLinha(i,{bitola:e.target.value})}>
              {BITOLAS_ACO.map(b=><option key={b} value={b}>∅{b}</option>)}
            </SelectControl>
            <div style={{position:"relative"}}>
              <StandardInput type="number" min="0" step="any" aria-label="Peso em kg" value={l.kg} onChange={e=>atualizarLinha(i,{kg:e.target.value.replace(",",".")})} style={{width:"100%",boxSizing:"border-box",padding:"var(--arcd-space-1) var(--arcd-space-6) var(--arcd-space-1) var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)",textAlign:"right",fontSize:"var(--arcd-type-control)"}}/>
              <span style={{position:"absolute",right:7,top:"50%",transform:"translateY(-50%)",fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-muted)",pointerEvents:"none"}}>kg</span>
            </div>
            <StandardButton variant="secondary" aria-label="Remover esta bitola" title="Remover" onClick={()=>removerLinha(i)} style={{display:"flex",justifyContent:"center"}}><Ic n="trash" s={13}/></StandardButton>
          </div>
        ))}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)"}}>
          <StandardButton variant="secondary" onClick={adicionarLinha}>+ Adicionar bitola</StandardButton>
          {lista.length>0&&<span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>{totalLabel}: <b style={{color:"var(--arcd-action-primary)",fontSize:"var(--arcd-type-body)"}}>{somaAcoPorBitola(lista).toFixed(1)} kg</b></span>}
        </div>
      </div>
    );
  };

  // Tabela de pilares reaproveita a mesma densidade da tabela de sapatas
  // (é ajuste de leitura da tela inteira, não específico de um elemento) -
  // mas SEM o sistema de largura de coluna ajustável/arrastável: só 9
  // colunas, bem menos cramped que as 23 das sapatas, não precisa disso.
  const renderCardAlvenaria = pav => {
    const key = `${pav}-alvenaria`;
    return <StructuralElementSection id={key} sectionRef={registrarSecaoMemoria(key)} title="ALVENARIA"
      open={elementoEstaAberto(key,false)} onToggle={()=>alternarElementoMemoria(key,false)}>
      <EditableField label="ÁREA LÍQUIDA DE ALVENARIA (M²)" value={orc?.memoriaCalculo?.[pav]?.alvenaria?.areaM2 || 0}
        onChange={areaM2=>salvarOrc({memoriaCalculo:{...orc.memoriaCalculo,[pav]:{...orc.memoriaCalculo?.[pav],alvenaria:{areaM2}}}})}/>
      <p>Informe a área de paredes descontando os vãos. Vincule à composição correspondente do pavimento.</p>
      {renderDestinosMemoria(key)}
    </StructuralElementSection>;
  };
  const renderCardPilar = pav => {
    const pilar = pilarDoPavimento(pav);
    const chave = `${pav}-pilares`;
    const aberto = elementoEstaAberto(chave, false);
    const acoPilares = somaAcoPorBitola(pilar.acoPorBitola);
    return (
      <StructuralElementSection id={chave} sectionRef={registrarSecaoMemoria(chave)}
        title={<span style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}>PILARES{pilar.precisaRevisar&&<span title="Importado do PDF - ainda não revisado. Editar qualquer campo aqui remove este aviso." style={{width:7,height:7,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-warning-text)",display:"inline-block"}}/>}</span>}
        open={aberto} onToggle={()=>alternarElementoMemoria(chave,false)}
        resumo={<>
          <Metric label="Concreto" value={fmtNum(pilar.concretoM3)} unit="m³"/>
          <Metric label="Fôrma" value={fmtNum(pilar.formaM2)} unit="m²"/>
          <Metric label="Aço" value={fmtNum(acoPilares,1)} unit="kg"/>
        </>}>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:-4}}>Total do pavimento inteiro (o orçamento sempre orça pilares assim, nunca pilar a pilar) - quando disponível, a importação usa o quadro-resumo do projeto. O quadro-resumo prevalece sobre os detalhamentos.</p>
        <div>
          <p style={LABEL_GRUPO}>Parâmetros</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,190px))",gap:"var(--arcd-space-2)"}}>
            <EditableField label="CONCRETO (M³)" ariaLabel="Concreto dos pilares" value={pilar.concretoM3} onChange={v=>salvarPilarDoPavimento(pav,{concretoM3:v})}/>
            <EditableField label="FÔRMA (M²)" ariaLabel="Fôrma dos pilares" value={pilar.formaM2} onChange={v=>salvarPilarDoPavimento(pav,{formaM2:v})}/>
          </div>
        </div>
        <div>
          <p style={LABEL_GRUPO}>Aço por bitola</p>
          {renderEditorAcoPorBitola(pilar.acoPorBitola, lista=>salvarPilarDoPavimento(pav,{acoPorBitola:lista}), "Total aço dos pilares")}
        </div>
        {renderDestinosMemoria(chave)}
      </StructuralElementSection>
    );
  };

  // Vigas/lajes não têm tabela - o próprio projeto só entrega um total
  // pronto por pavimento inteiro (ver novaVigaPavimento/novaLajePavimento).
  const renderCardViga = pav => {
    const viga = vigaDoPavimento(pav);
    const chave = `${pav}-vigas`;
    const aberto = elementoEstaAberto(chave, false);
    const acoVigas = somaAcoPorBitola(viga.acoPorBitola);
    const magro = calcularConcretoMagroViga(viga);
    const areaMagro = calcularAreaConcretoMagroViga(viga);
    const comprimento = viga.larguraVigaM>0 ? viga.areaPlantaVigasM2/viga.larguraVigaM : 0;
    return (
      <StructuralElementSection id={chave} sectionRef={registrarSecaoMemoria(chave)}
        title="VIGAS" subtitle={viga.avisoConcretoIncorreto ? "⚠ Volume pendente de conferência" : undefined} open={aberto} onToggle={()=>alternarElementoMemoria(chave,false)}
        resumo={<>
          <Metric label="Concreto" value={fmtNum(viga.concretoM3)} unit="m³"/>
          <Metric label="Fôrma" value={fmtNum(viga.formaM2)} unit="m²"/>
          <Metric label="Aço" value={fmtNum(acoVigas,1)} unit="kg"/>
        </>}
        warning={viga.avisoConcretoIncorreto&&<Warning>O próprio projeto avisa que não conseguiu calcular o volume de concreto das vigas deste pavimento com segurança ("por não dispor dos dados necessários"). Confira antes de confiar neste número.</Warning>}>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:-4}}>O projeto detalha viga a viga (armadura), mas só entrega concreto/fôrma como total do pavimento inteiro - por isso é um valor só, não uma tabela por viga.</p>
        <div>
          <p style={LABEL_GRUPO}>Parâmetros</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,190px))",gap:"var(--arcd-space-2)"}}>
            <EditableField label="CONCRETO (M³)" ariaLabel="Concreto das vigas" value={viga.concretoM3} onChange={v=>salvarVigaDoPavimento(pav,{concretoM3:v})}/>
            <EditableField label="FÔRMA (M²)" ariaLabel="Fôrma das vigas" value={viga.formaM2} onChange={v=>salvarVigaDoPavimento(pav,{formaM2:v})}/>
          </div>
        </div>
        {(pav==="terreo" || floors.find(f=>f.id===pav)?.origem==="terreo")&&(
          <div>
            <p style={LABEL_GRUPO}>Concreto magro (lastro sob a viga baldrame)</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,190px))",gap:"var(--arcd-space-2)"}}>
              <EditableField label="LARGURA DA VIGA (M)" ariaLabel="Largura da viga" value={viga.larguraVigaM} onChange={v=>salvarVigaDoPavimento(pav,{larguraVigaM:v})}/>
              <EditableField label="ACRÉSCIMO DE CADA LADO (M)" ariaLabel="Largura a acrescer no magro, de cada lado" value={viga.magroLarguraAcrescidaM} onChange={v=>salvarVigaDoPavimento(pav,{magroLarguraAcrescidaM:v})}/>
              <EditableField label="ESPESSURA DO LASTRO" unit="cm" ariaLabel="Espessura do lastro de concreto magro em centímetros" value={viga.magroEspessuraCm} onChange={v=>salvarVigaDoPavimento(pav,{magroEspessuraCm:v})}/>
            </div>
            <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)"}}>Informe a espessura do lastro em centímetros. O volume vinculado ao orçamento é a área do lastro × espessura em metros (cm ÷ 100).</p>
            <div style={{marginTop:"var(--arcd-space-2)"}}><CalculatedValue label="Volume do magro" value={Number(viga.magroEspessuraCm)>0?fmtNum(magro,4):"Informe a espessura"} unit={Number(viga.magroEspessuraCm)>0?"m³":undefined}/><CalculatedValue label="Área do lastro" value={fmtNum(areaMagro)} unit="m²"/></div>
            <CalculationDetails formula={`Comprimento = ${Number(viga.areaPlantaVigasM2||0).toFixed(2)} m² em planta ÷ ${Number(viga.larguraVigaM||0).toFixed(3)} m = ${comprimento.toFixed(2)} m. Área do magro = ${comprimento.toFixed(2)} m × (${Number(viga.larguraVigaM||0).toFixed(3)} m largura + 2 × ${Number(viga.magroLarguraAcrescidaM||0).toFixed(3)} m de acréscimo) = ${areaMagro.toFixed(2)} m². Volume = ${areaMagro.toFixed(2)} m² × (${Number(viga.magroEspessuraCm||0)} cm ÷ 100) = ${magro.toFixed(4)} m³.`}/>
            {!viga.areaPlantaVigasM2&&viga.larguraVigaM>0&&(
              <div style={{marginTop:"var(--arcd-space-1)"}}><Warning>Área em planta ainda não importada (0 m²) - o concreto/fôrma deste pavimento vieram de uma importação anterior ao PDF de Quantitativos trazer esse dado. Reimporte o PDF de Quantitativos (seção "Importar projeto" acima) para calcular o magro.</Warning></div>
            )}
          </div>
        )}
        <div>
          <p style={LABEL_GRUPO}>Aço por bitola</p>
          {renderEditorAcoPorBitola(viga.acoPorBitola, lista=>salvarVigaDoPavimento(pav,{acoPorBitola:lista}), "Total aço das vigas")}
        </div>
        {renderDestinosMemoria(chave)}
      </StructuralElementSection>
    );
  };

  const renderCardLaje = pav => {
    const laje = lajeDoPavimento(pav);
    const chave = `${pav}-laje`;
    const aberto = elementoEstaAberto(chave, false);
    const acoMacica = somaAcoPorBitola(laje.acoPorBitola);
    const acoVigota = calcularAcoVigotaLaje(laje);
    const semAreaImportada = !laje.areaMacicaM2 && !laje.areaVigotaM2 && laje.volumeM3>0;
    return (
      <StructuralElementSection id={chave} sectionRef={registrarSecaoMemoria(chave)}
        title="LAJE" subtitle={laje.acoSemBitolas ? "⚠ Aço sem discriminação por bitola" : undefined} open={aberto} onToggle={()=>alternarElementoMemoria(chave,false)}
        resumo={<>
          <Metric label="Volume" value={fmtNum(laje.volumeM3)} unit="m³"/>
          <Metric label={laje.acoSemBitolas?"Aço do projeto (sem bitolas)":"Aço maciça"} value={fmtNum(laje.acoSemBitolas?laje.acoTotalProjetoKg:acoMacica,1)} unit="kg"/>
          {!laje.acoSemBitolas&&<Metric label="Tela soldada" value={fmtNum(acoVigota,1)} unit="kg"/>}
        </>}>
        {laje.somenteTelaSoldada&&<p>Vigotas: somente tela soldada, calculada pela área × peso da malha. Aços em barras do projeto desconsiderados.</p>}
        {laje.acoSemBitolas&&<Warning>O quadro informa {laje.acoTotalProjetoKg} kg de aço sem separar bitolas. O resumo usa somente esse total; a estimativa de vigotas não é somada novamente. Confira o escopo antes de discriminar os insumos.</Warning>}
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:-4}}>Volumes, áreas e quantitativos de aço do pavimento - o mesmo jeito que o Quantitativos do projeto resume.</p>

        <div>
          <p style={LABEL_GRUPO}>Volumes</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:"var(--arcd-space-2)"}}>
            <EditableField label="VOLUME TOTAL" unit="m³" ariaLabel="Volume total de laje" value={laje.volumeM3} onChange={v=>salvarLajeDoPavimento(pav,{volumeM3:v})}/>
            <EditableField label="MACIÇA" unit="m³" ariaLabel="Volume de laje maciça" value={laje.volumeMacicasM3} onChange={v=>salvarLajeDoPavimento(pav,{volumeMacicasM3:v})}/>
            <EditableField label="VIGOTA" unit="m³" ariaLabel="Volume de laje vigota" value={laje.volumeVigotasM3} onChange={v=>salvarLajeDoPavimento(pav,{volumeVigotasM3:v})}/>
          </div>
        </div>

        <div>
          <p style={LABEL_GRUPO}>Áreas</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:"var(--arcd-space-2)"}}>
            <EditableField label="ÁREA MACIÇA" unit="m²" ariaLabel="Área de laje maciça" value={laje.areaMacicaM2} onChange={v=>salvarLajeDoPavimento(pav,{areaMacicaM2:v})}/>
            <EditableField label="ÁREA VIGOTA" unit="m²" ariaLabel="Área de laje vigota" value={laje.areaVigotaM2} onChange={v=>salvarLajeDoPavimento(pav,{areaVigotaM2:v})}/>
          </div>
          {semAreaImportada&&<div style={{marginTop:"var(--arcd-space-1)"}}><Warning>Área ainda não importada (0 m²) - o volume deste pavimento veio de uma importação anterior ao PDF de Quantitativos trazer esse dado. Reimporte o PDF de Quantitativos (seção "Importar projeto" acima) para calcular o aço da vigota.</Warning></div>}
        </div>

        <div>
          <p style={LABEL_GRUPO}>Aço da laje</p>
          <div style={{display:"grid",gridTemplateColumns:isMobile||laje.somenteTelaSoldada?"1fr":"3fr 2fr",gap:"var(--arcd-space-2)",alignItems:"start"}}>
            {!laje.somenteTelaSoldada&&<div style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
              <div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Maciça - aço por bitola</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Não inclui vigota - a treliça pré-moldada não entra no Resumo Aço do projeto.</p></div>
              {renderEditorAcoPorBitola(laje.acoPorBitola, lista=>salvarLajeDoPavimento(pav,{acoPorBitola:lista}), "Total aço maciça")}
            </div>}
            <div style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
              <div><p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Vigota - tela soldada</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Peso = área x peso/m² da malha - não soma com o aço da maciça.</p></div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
                <label style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}>
                  <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>MALHA</span>
                  <SelectControl aria-label="Malha da tela soldada da vigota" value={laje.malhaVigota}
                    onChange={e=>salvarLajeDoPavimento(pav,{malhaVigota:e.target.value,pesoMalhaVigotaKgM2:PESO_TELA_SOLDADA_KG_M2[e.target.value]})}
                   >
                    {MALHAS_TELA_SOLDADA.map(m=><option key={m} value={m}>{m}</option>)}
                  </SelectControl>
                </label>
                <EditableField label="PESO/M²" unit="kg" ariaLabel="Peso por m² da malha da vigota" value={laje.pesoMalhaVigotaKgM2} onChange={v=>salvarLajeDoPavimento(pav,{pesoMalhaVigotaKgM2:v})}/>
              </div>
              <ResultValue label="Peso calculado" value={acoVigota.toFixed(1)} unit="kg"/>
              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{Number(laje.areaVigotaM2||0).toFixed(2)} m² × {Number(laje.pesoMalhaVigotaKgM2||0).toFixed(2)} kg/m² = {acoVigota.toFixed(1)} kg</p>
            </div>
          </div>
        </div>
        {renderDestinosMemoria(chave)}
      </StructuralElementSection>
    );
  };

  // Densidade da tabela é ajuste pessoal de leitura, não do orçamento - fica
  // em data.config (empresa inteira) para valer em qualquer memória de
  // cálculo até o usuário trocar de novo, como ele pediu explicitamente.
  const densidadeMemoria = data?.config?.memoriaCalculoDensidade || "normal";
  const salvarDensidadeMemoria = nivel => update({ ...data, config: { ...(data.config || {}), memoriaCalculoDensidade: nivel } });
  const dSapatas = DENSIDADE_TABELA_SAPATAS[densidadeMemoria] || DENSIDADE_TABELA_SAPATAS.normal;

  // Largura de cada coluna é ajuste manual do usuário, canônico pra empresa
  // inteira (mesmo padrão de densidade) até ele mesmo trocar de novo - pedido
  // explícito depois de descobrir que o cabeçalho "nowrap" forçava largura
  // demais. As larguras mínimas mantêm os controles legíveis.
  const larguraMinimaSapata = chave => COLUNAS_SAPATAS.find(c => c.chave === chave)?.largura || 80;
  const larguraColunaSapatas = chave => Math.max(larguraMinimaSapata(chave), Number(data?.config?.memoriaCalculoLargurasColuna?.[chave]) || 0);
  const salvarLarguraColunaSapatas = (chave, valor) => update({
    ...data, config: { ...(data.config || {}), memoriaCalculoLargurasColuna: { ...(data.config?.memoriaCalculoLargurasColuna || {}), [chave]: Number(valor) || undefined } },
  });
  const [larguraColunasAberto, setLarguraColunasAberto] = useState(false);
  // Arrastar a borda direita do cabeçalho para redimensionar - pedido do
  // usuário depois que o painel numérico sozinho não pareceu "arrastável".
  // Só grava no canônico (data.config) ao soltar; enquanto arrasta, o valor
  // ao vivo mora neste state, sem disparar update() a cada pixel.
  const [colunaArrastando, setColunaArrastando] = useState(null); // {chave, largura}
  const arrastoColunaRef = useRef(null);
  const larguraColunaEfetiva = chave => colunaArrastando?.chave === chave ? colunaArrastando.largura : larguraColunaSapatas(chave);
  const iniciarArrastoColuna = (chave, e) => {
    e.preventDefault();
    const xInicial = e.clientX;
    const larguraInicial = larguraColunaSapatas(chave);
    arrastoColunaRef.current = { chave, xInicial, larguraInicial, larguraFinal: larguraInicial };
    const mover = ev => {
      if (!arrastoColunaRef.current) return;
      const nova = Math.max(larguraMinimaSapata(chave), Math.round(arrastoColunaRef.current.larguraInicial + (ev.clientX - arrastoColunaRef.current.xInicial)));
      arrastoColunaRef.current.larguraFinal = nova;
      setColunaArrastando({ chave, largura: nova });
    };
    const soltar = () => {
      if (arrastoColunaRef.current) salvarLarguraColunaSapatas(arrastoColunaRef.current.chave, arrastoColunaRef.current.larguraFinal);
      arrastoColunaRef.current = null;
      setColunaArrastando(null);
      window.removeEventListener("mousemove", mover);
      window.removeEventListener("mouseup", soltar);
    };
    window.addEventListener("mousemove", mover);
    window.addEventListener("mouseup", soltar);
  };

  // Editar um campo é o próprio sinal de "já revisei essa linha" - por isso
  // limpa precisaRevisar aqui, num único lugar, em vez de exigir um botão
  // separado de "marcar como revisado" (achado da crítica Impeccable).
  const atualizarSapataTipo = (id, patch) => salvarSapatasFundacao(sapatasFundacao.map(t => t.id === id ? { ...t, ...patch, precisaRevisar: false } : t));
  const duplicarSapataTipo = id => {
    const original = sapatasFundacao.find(t => t.id === id);
    if (!original) return;
    const indice = sapatasFundacao.indexOf(original);
    const copia = { ...original, id: uid(), tipo: original.tipo ? `${original.tipo} (cópia)` : "" };
    salvarSapatasFundacao([...sapatasFundacao.slice(0, indice + 1), copia, ...sapatasFundacao.slice(indice + 1)]);
  };

  // Excluir uma linha da memória de cálculo é reversível por alguns segundos
  // - mesmo padrão já usado para excluir um orçamento inteiro (desfazerDelOrc)
  // em vez de um modal de confirmação, que adicionaria fricção numa lista
  // que já é só um painel de referência (achado da crítica Impeccable).
  const [undoSapata, setUndoSapata] = useState(null); // {tipo, indice}
  const undoSapataTimeoutRef = useRef(null);
  const removerSapataTipo = id => {
    const indice = sapatasFundacao.findIndex(t => t.id === id);
    if (indice === -1) return;
    setUndoSapata({ tipo: sapatasFundacao[indice], indice });
    window.clearTimeout(undoSapataTimeoutRef.current);
    undoSapataTimeoutRef.current = window.setTimeout(() => setUndoSapata(null), 8000);
    salvarSapatasFundacao(sapatasFundacao.filter(t => t.id !== id));
  };
  const desfazerRemocaoSapata = () => {
    if (!undoSapata) return;
    window.clearTimeout(undoSapataTimeoutRef.current);
    const lista = [...sapatasFundacao];
    lista.splice(Math.min(undoSapata.indice, lista.length), 0, undoSapata.tipo);
    salvarSapatasFundacao(lista);
    setUndoSapata(null);
  };

  // Importação de projeto em PDF -> preenchimento automático da memória de
  // cálculo. Dois tipos de documento: "Projeto estrutural completo" lê o
  // Estrutural.pdf inteiro numa passada só - Fundação (sapatas), Pilares,
  // Vigas e Laje dos três pavimentos, já que é o MESMO arquivo e o usuário
  // não deveria precisar subi-lo mais de uma vez (achado real, 27/08/2026:
  // antes eram duas opções separadas, forçando dois uploads do mesmo PDF -
  // e cada aplicação SOMAVA na lista existente em vez de substituir,
  // duplicando cada sapata/pilar a cada reimportação). "Quantitativos de
  // superfícies e volumes" continua à parte - é um PDF de verdade
  // diferente, gerado separadamente pelo mesmo software CAD.
  //
  // Reimportar agora SOBRESCREVE (nunca soma): a lista de sapatas/pilares
  // de cada pavimento é substituída pela extração fresca do PDF, e viga/
  // laje/aço por bitola são substituídos campo a campo - reimportar depois
  // de corrigir algo no projeto corrige a memória de cálculo também, sem
  // deixar linha antiga duplicada pra trás.
  const [pdfTipoDocumento, setPdfTipoDocumento] = useState("estrutural-completo");
  const [pdfArrastando, setPdfArrastando] = useState(false);
  const [pdfProcessando, setPdfProcessando] = useState(false);
  const [pdfAviso, setPdfAviso] = useState("");
  const [pdfImportTargets,setPdfImportTargets] = useState({});
  const [pdfPreviewCompleto, setPdfPreviewCompleto] = useState(null); // sapatas + pilares + aço, por pavimento
  const [pdfPreviewQuantitativos, setPdfPreviewQuantitativos] = useState(null); // array por pavimento
  const [pdfPreviewHidrossanitario, setPdfPreviewHidrossanitario] = useState(null); // 8 tabelas (folha "Tabelas e Detalhes")
  // Achado do Impeccable (P0, 27/08/2026): aplicar o PDF sobrescreve sem
  // nenhuma confirmação, e o aviso de sobrescrita ficava dentro da mesma
  // caixa verde de "sucesso" do preview - a cor dizia "pode seguir" bem no
  // meio do único aviso que devia soar como alerta. Agora exige confirmar
  // num diálogo à parte, mostrando exatamente o que já existe e será
  // substituído.
  const [confirmarAplicarPdf, setConfirmarAplicarPdf] = useState(false);
  const [confirmarAplicarQuantitativos, setConfirmarAplicarQuantitativos] = useState(false);
  const [confirmarAplicarHidrossanitario, setConfirmarAplicarHidrossanitario] = useState(false);
  // Motor de associação automática item→composição (28/08/2026, pedido do
  // usuário: "quero que você construa esse motor de associação
  // automática"). Escopo confirmado com o usuário: só Hidrossanitário por
  // enquanto, a IA só PROPÕE (nunca grava no orçamento sozinha) e a saída é
  // enxuta (composição real + confiança + justificativa + pendência), sem
  // o schema completo de 15 seções que veio no documento original.
  const [matchIA, setMatchIA] = useState(null); // {itens, matches} depois de rodar
  const [matchIACarregando, setMatchIACarregando] = useState(false);
  const [matchIAAviso, setMatchIAAviso] = useState("");
  const lerPdfEmSegundoPlano = async (...args) => {
    const { lerTextoPdf } = await import("../ler-estrutural-pdf");
    return lerTextoPdf(...args);
  };
  // `tipoForcado` deixa o painel de Hidrossanitário (seu próprio botão de
  // upload, sem dropdown) chamar direto sem depender do <select> do
  // Estrutural - dois estados controlando o mesmo tipo criaria uma corrida
  // (setPdfTipoDocumento não atualiza a tempo do processarPdfProjeto
  // seguinte, no mesmo clique, ler o valor novo).
  const processarPdfProjeto = async (arquivo, tipoForcado) => {
    if (!arquivo) return;
    const tipo = tipoForcado || pdfTipoDocumento;
    setPdfImportTargets(structuralImportTargets(orc?.memoriaCalculo));
    setPdfProcessando(true); setPdfAviso(""); setPdfPreviewCompleto(null); setPdfPreviewQuantitativos(null); setPdfPreviewHidrossanitario(null);
    try {
      const texto = await lerPdfEmSegundoPlano(arquivo);
      if (tipo === "quantitativos") {
        const achado = extrairQuantitativosPavimentos(texto);
        if (!achado.length) {
          setPdfAviso("Não encontrei nenhum \"Grupo de Pisos\" neste PDF. Confirme se é o arquivo de Quantitativos de superfícies e volumes.");
          return;
        }
        setPdfPreviewQuantitativos(achado.map(group=>({...group,origem:{tipo:'extraido',arquivo:arquivo.name,criterio:'Quantitativos de superfícies e volumes',paginas:quantitativeSourcePages(texto,group.pavimento)}})));
        return;
      }
      if (tipo === "hidrossanitario") {
        const achado = extrairTabelasHidrossanitario(texto);
        const total = Object.values(achado).reduce((s, lista) => s + lista.length, 0);
        if (!total) {
          setPdfAviso("Não encontrei a folha \"Tabelas e Detalhes\" neste PDF. Confirme se é o projeto hidrossanitário completo.");
          return;
        }
        setPdfPreviewHidrossanitario(achado);
        return;
      }
      // precisaRevisar sinaliza na tabela que essa linha veio de extração
      // automática e ainda não foi conferida - some assim que o usuário
      // mexe em qualquer campo dela (achado da crítica Impeccable: antes o
      // aviso de "confira" só existia num toast passageiro).
      const projeto=extrairProjetoEstrutural(texto);
      const {sapatas,resumoAcoSapatas,...elementos}=projeto;
      const total = sapatas.length + Object.values(elementos.pilares).reduce((s, l) => s + l.length, 0)
        + [elementos.pilaresAcoPorBitola, elementos.vigasAcoPorBitola, elementos.lajesAcoPorBitola]
          .reduce((s, porPav) => s + Object.values(porPav).filter(Boolean).length, 0);
      if (!total) {
        setPdfAviso("Não encontrei nem o \"QUADRO DE ELEMENTOS DE FUNDAÇÃO\" nem nenhuma folha \"Pilares/Vigas/Lajes do <pavimento>\" neste PDF. Confirme se é o projeto estrutural completo.");
        return;
      }
      setPdfPreviewCompleto({ sapatas, resumoAcoSapatas, ...elementos, origensEstruturais:extractStructuralSources(texto,arquivo.name) });
    } catch (error) {
      setPdfAviso(error?.message || "Não foi possível ler o PDF.");
    } finally {
      setPdfProcessando(false);
    }
  };

  // Achado do Impeccable (P0): antes de confirmar, mostra exatamente o que
  // já existe e vai ser substituído - não só "isso sobrescreve", mas O QUÊ.
  const descricaoSubstituicaoPdfCompleto = () => {
    if (!pdfPreviewCompleto) return "";
    const mc = orc?.memoriaCalculo || {};
    const partes = [];
    if (pdfPreviewCompleto.sapatas.length && mc.fundacao?.sapatas?.length) {
      partes.push(`Fundação já tem ${contar(mc.fundacao.sapatas.length,"tipo","tipos")} de sapata`);
    }
    for (const [pav, label] of PAVIMENTOS_ESTRUTURA) {
      const destination = pdfImportTargets[pav] || pav;
      const destinationLabel = floors.find(f => f.id === destination)?.nome || label;
      const existentes = [];
      if (mc[destination]?.pilar?.concretoM3 || mc[destination]?.pilar?.formaM2) existentes.push("pilares");
      if (mc[destination]?.viga?.concretoM3 || mc[destination]?.viga?.formaM2) existentes.push("vigas");
      if (mc[destination]?.laje?.volumeM3) existentes.push("laje");
      const trazNesteImport = pdfPreviewCompleto.pilares[pav]?.length || pdfPreviewCompleto.pilaresAcoPorBitola[pav]
        || pdfPreviewCompleto.vigasAcoPorBitola[pav] || pdfPreviewCompleto.lajesAcoPorBitola[pav] || pdfPreviewCompleto.resumos?.[pav];
      if (existentes.length && trazNesteImport) partes.push(`${destinationLabel} já tem dados de ${existentes.join(", ")}`);
    }
    if (!partes.length) return "Nenhum dado anterior será perdido - esses pavimentos ainda estão vazios na memória de cálculo.";
    return `${partes.join("; ")} - tudo isso será substituído pelo que este PDF trouxer. Você pode desfazer a última alteração após salvar.`;
  };
  const fontesDoPdf = () => PAVIMENTOS_ESTRUTURA.filter(([pav])=>pdfPreviewCompleto
    ? !!(pdfPreviewCompleto.resumos?.[pav] || pdfPreviewCompleto.pilares?.[pav]?.length || pdfPreviewCompleto.pilaresAcoPorBitola?.[pav] || pdfPreviewCompleto.vigasAcoPorBitola?.[pav] || pdfPreviewCompleto.lajesAcoPorBitola?.[pav])
    : pdfPreviewQuantitativos?.some(g=>CHAVE_PAVIMENTO[g.pavimento]===pav));
  const destinosDoPdf = () => validateImportTargets(orc?.memoriaCalculo,Object.fromEntries(fontesDoPdf().map(([pav])=>[pav,pdfImportTargets[pav] || structuralImportTargets(orc?.memoriaCalculo)[pav]])));
  const aplicarPdfPreviewCompleto = () => {
    if (!pdfPreviewCompleto) return;
    let targets;try{targets=destinosDoPdf();}catch(error){showToast(error.message,"warn");return;}
    const memoriaAtual = orc?.memoriaCalculo || {};
    const memoriaNova = { ...memoriaAtual, avisosImportacao:pdfPreviewCompleto.avisos||[], destinosImportacao:{...memoriaAtual.destinosImportacao,...targets}, resumosProjeto:mergeImportSummaries(memoriaAtual.resumosProjeto,pdfPreviewCompleto.resumos,targets), origensEstruturais:mergeStructuralImportSources(memoriaAtual.origensEstruturais,remapImportSources(pdfPreviewCompleto.origensEstruturais,targets)) };

    if (pdfPreviewCompleto.sapatas.length) {
      memoriaNova.fundacao = {
        ...(memoriaAtual.fundacao || {}),
        sapatas: pdfPreviewCompleto.sapatas.map(sapata => ({
          ...novaSapataTipo({ folgaEscavacao: padraoEscavacaoFundacao.folga, profundidadeEscavacao: padraoEscavacaoFundacao.profundidade }),
          ...sapata, id: uid(), precisaRevisar: true,
        })),
      };
    }

    let pavimentosAtualizados = 0, bitolasAtualizadas = 0;
    for (const [pav] of PAVIMENTOS_ESTRUTURA) {
      const destination=targets[pav] || pav;
      const pavAtual = memoriaAtual[destination] || {};
      const encontrados = pdfPreviewCompleto.pilares[pav] || [];
      const acoPilares = pdfPreviewCompleto.pilaresAcoPorBitola[pav];
      const acoVigas = pdfPreviewCompleto.vigasAcoPorBitola[pav];
      const acoLaje = pdfPreviewCompleto.lajesAcoPorBitola[pav];
      [acoPilares, acoVigas, acoLaje].forEach(a => { if (a) bitolasAtualizadas += 1; });
      if (!encontrados.length && !acoPilares && !acoVigas && !acoLaje && !pdfPreviewCompleto.resumos?.[pav]) continue; // pavimento ausente desta folha - preserva o que já tinha
      pavimentosAtualizados += 1;
      // O orçamento só usa concreto/fôrma de pilares como total do pavimento
      // (nunca por pilar) - soma os tipos que o PDF detalha na hora de
      // aplicar, em vez de guardar cada um (achado real, 27/08/2026).
      // Arredonda pra 2 casas na soma - sem isso, ponto flutuante deixa lixo
      // tipo "2.5100000000000002" salvo direto no campo (achado real, print
      // do usuário em produção, 28/08/2026).
      const arred2 = n => Math.round(n * 100) / 100;
      const concretoPilares = arred2(encontrados.reduce((s, p) => s + Number(p.concretoUnit || 0) * Number(p.qtd || 0), 0));
      const formaPilares = arred2(encontrados.reduce((s, p) => s + Number(p.formaUnit || 0) * Number(p.qtd || 0), 0));
      memoriaNova[destination] = {
        ...pavAtual,
        ...(encontrados.length ? { pilar: { ...novaPilarPavimento(), ...(pavAtual.pilar || {}), concretoM3: concretoPilares, formaM2: formaPilares, ...(acoPilares ? { acoPorBitola: acoPilares.porBitola.map(b => ({ bitola: b.bitola, kg: b.pesoKg })) } : {}), precisaRevisar: true } } : {}),
        ...(acoPilares && !encontrados.length ? { pilar: { ...novaPilarPavimento(), ...(pavAtual.pilar || {}), acoPorBitola: acoPilares.porBitola.map(b => ({ bitola: b.bitola, kg: b.pesoKg })) } } : {}),
        ...(acoVigas ? { viga: { ...novaVigaPavimento(), ...(pavAtual.viga || {}), acoPorBitola: acoVigas.porBitola.map(b => ({ bitola: b.bitola, kg: b.pesoKg })) } } : {}),
        ...(acoLaje ? { laje: { ...novaLajePavimento(), ...(pavAtual.laje || {}), acoTotalProjetoKg:acoLaje.totalKg, acoSemBitolas:!!acoLaje.semBitolas, acoPorBitola: acoLaje.porBitola.map(b => ({ bitola: b.bitola, kg: b.pesoKg })) } } : {}),
      };
    }
    salvarOrc({ memoriaCalculo: aplicarCriterioEstrutural(memoriaNova) });
    showToast(`Fundação (${contar(pdfPreviewCompleto.sapatas.length,"tipo","tipos")} de sapata) e ${contar(pavimentosAtualizados,"pavimento","pavimentos")} de Pilares/Vigas/Laje importados - reimportar sempre substitui a versão anterior, nunca duplica.`);
    setPdfPreviewCompleto(null);
  };

  const descricaoSubstituicaoQuantitativos = () => {
    if (!pdfPreviewQuantitativos?.length) return "";
    const mc = orc?.memoriaCalculo || {};
    const pavimentosComDado = pdfPreviewQuantitativos
      .map(grupo => ({ grupo, pav: pdfImportTargets[CHAVE_PAVIMENTO[grupo.pavimento]] || CHAVE_PAVIMENTO[grupo.pavimento] }))
      .filter(({ pav }) => pav && (mc[pav]?.viga?.concretoM3 || mc[pav]?.viga?.formaM2 || mc[pav]?.laje?.volumeM3))
      .map(({ grupo, pav }) => floors.find(f => f.id === pav)?.nome || grupo.pavimento);
    if (!pavimentosComDado.length) return "Nenhum dado anterior será perdido - esses pavimentos ainda estão vazios na memória de cálculo.";
    return `${pavimentosComDado.join(", ")} já ${pavimentosComDado.length > 1 ? "têm" : "tem"} concreto/fôrma de vigas ou volume de laje preenchidos - serão substituídos pelo que este PDF trouxer. Você pode desfazer a última alteração após salvar.`;
  };
  const aplicarPdfPreviewQuantitativos = () => {
    if (!pdfPreviewQuantitativos?.length) return;
    let targets;try{targets=destinosDoPdf();}catch(error){showToast(error.message,"warn");return;}
    const memoriaAtual = orc?.memoriaCalculo || {};
    const memoriaNova=aplicarQuantitativosEstruturais(memoriaAtual,pdfPreviewQuantitativos,targets);
    memoriaNova.destinosImportacao={...memoriaAtual.destinosImportacao,...targets};
    const incomingSources={};
    for(const group of pdfPreviewQuantitativos){
      const source=CHAVE_PAVIMENTO[group.pavimento];if(!source)continue;const pav=targets[source] || source;
      for(const element of ['vigas','laje'])incomingSources[`${pav}-${element}`]=group.origem;
    }
    memoriaNova.origensEstruturais=mergeStructuralImportSources(memoriaAtual.origensEstruturais,incomingSources);
    const atualizados=pdfPreviewQuantitativos.filter(g=>CHAVE_PAVIMENTO[g.pavimento]).length;
    salvarOrc({ memoriaCalculo: aplicarCriterioEstrutural(memoriaNova) });
    showToast(`Concreto/fôrma de vigas, área e volume de laje de ${contar(atualizados,"pavimento","pavimentos")} importados do PDF de Quantitativos.`);
    setPdfPreviewQuantitativos(null);
  };

  const CHAVES_TABELAS_HIDROSSANITARIO = [
    ["conexoesAguaFria", "Conexões - Água fria"], ["conexoesEsgoto", "Conexões - Esgoto"],
    ["caixasRalosComplementos", "Caixas, ralos e complementos"], ["pecasHidraulicasSanitarias", "Peças hidráulicas e sanitárias"],
    ["registrosAcessorios", "Registros e acessórios"], ["calhasPluviais", "Calhas pluviais"],
    ["tubosRigidos", "Tubos rígidos"], ["tubosFlexiveis", "Tubos flexíveis"],
  ];
  const descricaoSubstituicaoHidrossanitario = () => {
    if (!pdfPreviewHidrossanitario) return "";
    const atual = hidrossanitarioDoOrc();
    const comDado = CHAVES_TABELAS_HIDROSSANITARIO
      .filter(([chave]) => atual[chave]?.length && pdfPreviewHidrossanitario[chave]?.length)
      .map(([, label]) => label);
    if (!comDado.length) return "Nenhum dado anterior será perdido - o hidrossanitário ainda está vazio na memória de cálculo.";
    return `${comDado.join(", ")} já ${comDado.length > 1 ? "têm" : "tem"} linhas preenchidas - serão substituídas pelo que este PDF trouxer (tabela inteira, não soma/duplica). Você pode desfazer a última alteração após salvar.`;
  };
  const aplicarPdfPreviewHidrossanitario = () => {
    if (!pdfPreviewHidrossanitario) return;
    const patch = {};
    let tabelasAtualizadas = 0;
    for (const [chave] of CHAVES_TABELAS_HIDROSSANITARIO) {
      if (pdfPreviewHidrossanitario[chave]?.length) { patch[chave] = pdfPreviewHidrossanitario[chave]; tabelasAtualizadas += 1; }
    }
    salvarHidrossanitario(patch);
    showToast(`${contar(tabelasAtualizadas,"tabela","tabelas")} do hidrossanitário importadas do PDF - reimportar sempre substitui a tabela inteira, nunca soma/duplica.`);
    setPdfPreviewHidrossanitario(null);
  };

  // Achata as 8 tabelas do hidrossanitário numa lista única de itens para o
  // motor de associação - cada formato de linha vira uma descrição de
  // busca coerente (ex.: tubo rígido junta descrição + diâmetro + sistema,
  // já que nenhum desses campos sozinho identifica a composição certa) e
  // uma `categoria` (sistema água fria/esgoto/pluvial/indefinido, ver
  // categoriaDoItem em hidrossanitario-matching.js) usada para nunca
  // deixar um candidato de sistema errado passar como único/automático.
  const itensParaAssociarIA = () => {
    const hidro = hidrossanitarioDoOrc();
    const paraItem = (chave, tabela, l, idx) => {
      // `descricao` (com sufixo de tipo de sistema/rótulo, ex. "- Utilização")
      // é só para exibição/categoria - nunca vai para a busca: um rótulo
      // nosso ("Utilização", "Inspeção/Esgoto") nunca aparece no texto
      // oficial da base, e ilike exige TODAS as palavras da consulta -
      // uma palavra a mais que não bate já zera o resultado. `descricaoBusca`
      // guarda só o que realmente pode aparecer na composição oficial
      // (nome da peça + diâmetro, quando existir).
      let descricao = "", descricaoBusca = "", quantidade = 0, unidade = "un";
      if (chave === "conexoesAguaFria" || chave === "conexoesEsgoto") { descricao = l.descricao; descricaoBusca = l.descricao; quantidade = l.quantidade; }
      else if (chave === "caixasRalosComplementos" || chave === "pecasHidraulicasSanitarias") { descricao = `${l.descricao||""}${l.tipoSistema?` - ${l.tipoSistema}`:""}`; descricaoBusca = l.descricao||""; quantidade = l.quantidade; }
      else if (chave === "registrosAcessorios" || chave === "calhasPluviais") { descricao = l.descricao; descricaoBusca = l.descricao; quantidade = l.quantidade; }
      else if (chave === "tubosRigidos" || chave === "tubosFlexiveis") { descricao = `${l.descricao||""}${l.diametroMm?` Ø${l.diametroMm}mm`:""}${l.sistema?` - ${l.sistema}`:""}`; descricaoBusca = `${l.descricao||""}${l.diametroMm?` ${l.diametroMm}mm`:""}`; quantidade = l.comprimentoM; unidade = "m"; }
      descricao = descricao.trim();
      return descricao && Number(quantidade) > 0 ? { id:`${chave}-${idx}`, descricao, descricaoBusca: descricaoBusca.trim()||descricao, quantidade:Number(quantidade), unidade, tabela, categoria: categoriaDoItem(chave, l) } : null;
    };
    return CHAVES_TABELAS_HIDROSSANITARIO
      .flatMap(([chave,tabela]) => (hidro[chave]||[]).map((l,idx) => paraItem(chave,tabela,l,idx)))
      .filter(Boolean);
  };

  // Motor híbrido (29/08/2026, achado do teste real com as 94 linhas do
  // PDF): quando a busca encontra exatamente 1 candidato compatível
  // (mesmo sistema, mesmo diâmetro), a IA só estaria confirmando uma
  // escolha óbvia - a associação já sai automática/determinística, sem
  // custo de API. A IA só é chamada para os itens onde sobra mais de 1
  // candidato plausível (o desempate de verdade, ex.: "Bacia Sanitária"
  // com 4 padrões possíveis) - ou pulada por completo se nenhum item cair
  // nessa situação.
  const executarAssociacaoIA = async () => {
    if (!orc) return;
    const itens = itensParaAssociarIA();
    if (!itens.length) { showToast("Nenhuma linha preenchida nas tabelas do hidrossanitário ainda - importe o PDF ou preencha manualmente primeiro.","error"); return; }
    if (!(orc.referencias||[]).length) { showToast("Vincule ao menos uma base SINAPI/ORSE ao orçamento (aba \"Bases oficiais e vínculos\") antes de associar automaticamente.","error"); return; }
    setMatchIACarregando(true); setMatchIAAviso(""); setMatchIA(null);
    try {
      // Cada item pode gerar 1-2 termos de busca (termosBuscaParaItem já
      // corta em no máximo 6 palavras - o limite real de /api/references -
      // priorizando o núcleo da peça e o diâmetro; um segundo termo cobre
      // os modificadores que não couberam no primeiro).
      const termos = [...new Set(itens.flatMap(it => termosBuscaParaItem(it.descricaoBusca||it.descricao)))].slice(0, 80);
      const buscas = await Promise.all(termos.map(termo => pesquisarBasesReferencia(orc.referencias, termo)));
      const candidatosPorChave = new Map();
      buscas.forEach(resultado => (resultado?.items||[]).forEach(item => {
        const chave = `${item.fonte||"SINAPI"}::${item.codigo}`;
        if (!candidatosPorChave.has(chave)) candidatosPorChave.set(chave, {
          fonte: item.fonte||"SINAPI", codigo: item.codigo, descricao: item.descricao,
          unidade: item.unidade, precoUnit: precoDoItem(item, orc),
        });
      }));
      const candidatosPool = [...candidatosPorChave.values()];
      if (!candidatosPool.length) { setMatchIAAviso("Nenhum candidato encontrado nas bases vinculadas para os termos das tabelas - confira se a base certa (SINAPI/ORSE) está vinculada a este orçamento."); setMatchIACarregando(false); return; }
      // Primeira passada: classifica com o que a busca "normal" achou.
      // Item sem nenhum sobrevivente ainda não é "pendente" definitivo -
      // guardamos à parte para uma segunda tentativa mais permissiva antes
      // de desistir dele (pedido do usuário: todo item precisa de uma
      // tentativa real de correspondência, não um "sem candidato" de cara).
      const semCandidato = [];
      const primeiraPassada = new Map();
      for (const item of itens) {
        const sobreviventes = candidatosPool.filter(c => candidatoCompativel(item, c));
        if (!sobreviventes.length) { semCandidato.push(item); continue; }
        primeiraPassada.set(item.id, sobreviventes);
      }
      // Segunda passada (só para quem ficou sem nada): busca de última
      // instância com uma palavra só (o núcleo da peça, sem diâmetro nem
      // modificador) - mais permissiva de propósito. O filtro de
      // categoria/diâmetro continua de pé: um candidato de sistema ou
      // diâmetro diferente é descartado igual; se sobrar mais de um depois
      // do filtro, vai para a IA desempatar, nunca associa sozinho.
      if (semCandidato.length) {
        const termosFallback = [...new Set(semCandidato.map(it => termoNucleoApenas(it.descricaoBusca||it.descricao)).filter(Boolean))];
        const buscasFallback = await Promise.all(termosFallback.map(termo => pesquisarBasesReferencia(orc.referencias, termo)));
        buscasFallback.forEach(resultado => (resultado?.items||[]).forEach(item => {
          const chave = `${item.fonte||"SINAPI"}::${item.codigo}`;
          if (!candidatosPorChave.has(chave)) candidatosPorChave.set(chave, {
            fonte: item.fonte||"SINAPI", codigo: item.codigo, descricao: item.descricao,
            unidade: item.unidade, precoUnit: precoDoItem(item, orc),
          });
        }));
        const poolAtualizado = [...candidatosPorChave.values()];
        for (const item of semCandidato) {
          const sobreviventes = poolAtualizado.filter(c => candidatoCompativel(item, c));
          if (sobreviventes.length) primeiraPassada.set(item.id, sobreviventes);
        }
      }
      const automaticos = [];
      const ambiguos = [];
      const sobreviventesPorItem = new Map();
      for (const item of itens) {
        const sobreviventes = primeiraPassada.get(item.id) || [];
        const decisao = classificarItem(item, sobreviventes);
        if (decisao) { automaticos.push(decisao); continue; }
        ambiguos.push(item);
        sobreviventesPorItem.set(item.id, sobreviventes);
      }
      // A IA é chamada em lotes pequenos (não todos os itens ambíguos de
      // uma vez) - achado deste teste: com a busca melhor, muitos mais
      // itens viram "ambíguos" (2+ candidatos) de uma só vez, e um prompt
      // grande demais trunca a resposta da IA antes de fechar o JSON
      // (erro AI_INVALID_JSON, perdendo o lote inteiro). Cada lote só leva
      // os candidatos dos seus próprios itens (não o pool inteiro), o que
      // também deixa o prompt mais enxuto e focado.
      // Achado do segundo teste ao vivo (29/08/2026): mesmo em lotes de 12,
      // ~2 de 8 lotes ainda voltavam com JSON inválido (truncado) quando os
      // itens do lote tinham muitos candidatos cada um (justificativa mais
      // longa por item). Reduzido para 8 - resposta mais curta por lote.
      const TAMANHO_LOTE_IA = 8;
      const lotes = [];
      for (let i = 0; i < ambiguos.length; i += TAMANHO_LOTE_IA) lotes.push(ambiguos.slice(i, i + TAMANHO_LOTE_IA));
      // No máximo 2 lotes ao mesmo tempo (29/09/2026): disparar todos juntos
      // (11 no projeto real) esbarrava no limite por minuto e na sobrecarga
      // do Gemini, e todos os lotes voltavam com erro.
      const LOTES_SIMULTANEOS = 2;
      const resultadosLotes = new Array(lotes.length);
      let proximoLote = 0;
      let cotaDiariaEsgotada = null;
      await Promise.all(Array.from({ length: Math.min(LOTES_SIMULTANEOS, lotes.length) }, async () => {
        while (proximoLote < lotes.length) {
          const indice = proximoLote++;
          const lote = lotes[indice];
          // Cota diária acabou: os lotes seguintes falhariam igual, sem gastar mais chamadas.
          if (cotaDiariaEsgotada) { resultadosLotes[indice] = { lote, resposta: cotaDiariaEsgotada }; continue; }
          const candidatosLote = new Map();
          lote.forEach(item => (sobreviventesPorItem.get(item.id)||[]).forEach(c => candidatosLote.set(`${c.fonte}::${c.codigo}`, c)));
          let resposta;
          // Limite por minuto do Gemini: espera o tempo que o próprio Google indica e reenvia o lote.
          for (let tentativa = 1; tentativa <= 3; tentativa++) {
            resposta = await chamarIA({ action:"budget-match", itens:lote, candidatos:[...candidatosLote.values()] });
            if (resposta.ok || resposta.code !== "AI_RATE_LIMIT" || tentativa === 3) break;
            const espera = Math.min(65, Number(resposta.retryAfterSeconds) || 30);
            setMatchIAAviso(`Limite por minuto do Gemini atingido - aguardando ${espera} s para continuar (lote ${indice + 1} de ${lotes.length})...`);
            await new Promise(resolve => setTimeout(resolve, espera * 1000));
          }
          if (resposta.code === "AI_DAILY_QUOTA") cotaDiariaEsgotada = resposta;
          resultadosLotes[indice] = { lote, resposta };
        }
      }));
      const matchesIA = [];
      let lotesComFalha = 0;
      for (const { lote, resposta } of resultadosLotes) {
        if (!resposta.ok) {
          lotesComFalha++;
          lote.forEach(item => matchesIA.push({ itemId:item.id, status:"pendente", origem:"ia", confianca:0, justificativa:`Falha ao consultar a IA para este item (${resposta.error||"erro desconhecido"}) - tente associar de novo.` }));
          continue;
        }
        matchesIA.push(...(resposta.matches||[]).map(m => ({ ...m, origem:"ia" })));
      }
      if (cotaDiariaEsgotada) setMatchIAAviso(`${cotaDiariaEsgotada.error} ${lotesComFalha} de ${contar(lotes.length,"lote","lotes")} ficaram pendentes.`);
      else if (lotesComFalha) setMatchIAAviso(`${lotesComFalha} de ${contar(lotes.length,"lote","lotes")} de desempate por IA falharam - os itens afetados aparecem como pendentes com o motivo; clique em "Associar automaticamente" de novo para tentar só eles.`);
      else setMatchIAAviso("");
      setMatchIA({ itens, matches:[...automaticos, ...matchesIA] });
    } finally { setMatchIACarregando(false); }
  };

  // Sugere a etapa/categoria certa pelo nome real das etapas do orçamento
  // (não hardcoded - procura por palavra-chave, então funciona em qualquer
  // orçamento com uma estrutura parecida com a "canônica" que o usuário
  // descreveu: água fria/sistema hidráulico, esgoto+pluvial/sanitário-
  // drenagem, equipamentos/aparelhos). Sem correspondência, mantém o que já
  // estava selecionado (etapaAlvo) - nunca força uma etapa errada.
  const etapaSugeridaParaCategoria = (categoria) => {
    const etapas = orc?.etapas || [];
    const semAcento = s => String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase();
    const buscar = (...palavras) => etapas.find(e => palavras.some(p => semAcento(e.nome).includes(p)));
    if (categoria === "agua-fria") return buscar("HIDRAULIC","AGUA FRIA")?.id || etapaAlvo;
    if (categoria === "esgoto" || categoria === "pluvial") return buscar("SANITARIO","DRENAGEM","ESGOTO","PLUVIAL")?.id || etapaAlvo;
    return buscar("APARELHO","EQUIPAMENTO")?.id || etapaAlvo;
  };

  // Reaproveita o modal de quantidade já existente (o mesmo da busca manual
  // de composição) em vez de um modal próprio - depois de muito investigar
  // um bug onde um modal novo simplesmente não renderizava (estado
  // corretíssimo, sem erro nenhum, mas o React não montava o componente),
  // a rota mais segura foi usar o caminho já comprovado: mesmo modal, mesma
  // função addItem() de sempre, só pré-selecionando a etapa certa antes de
  // abrir. O operador ainda vê a composição/preço e confirma a quantidade
  // antes de qualquer gravação - nada é aplicado sozinho.
  const abrirAplicarMatchIA = (match, item) => {
    // Achado do teste ao vivo de 30/08/2026: o modal de quantidade só é
    // montado dentro do bloco `orcAba==="orcamento"` (aba Itens) - chamado
    // daqui (aba Memória de Cálculo), setQtdModal ficava com o estado
    // certo mas nada aparecia na tela, porque a árvore que contém o modal
    // nem estava montada. Trocar de aba junto resolve e ainda faz sentido
    // para o operador: ele é levado direto pra onde o item vai cair.
    setOrcAba("orcamento");
    setEtapaAlvo(etapaSugeridaParaCategoria(item.categoria));
    setQtdModal({ fonte:match.fonte, codigo:match.codigo, descricao:match.descricao, unidade:match.unidade, precoUnit:match.precoUnit });
    setQtd(String(item.quantidade || ""));
  };

  // Folga/profundidade de escavação são convenção de obra, não do projeto -
  // o mesmo padrão costuma valer para a fundação inteira. Em vez de editar
  // linha por linha, o operador ajusta aqui uma vez e aplica a todas -
  // e o padrão em si fica salvo no orçamento (padraoEscavacaoFundacao acima).
  const aplicarPadraoEscavacaoATodos = () => {
    if (!sapatasFundacao.length) return;
    const folga = Number(padraoEscavacaoFundacao.folga) || 0;
    const profundidade = Number(padraoEscavacaoFundacao.profundidade) || 0;
    salvarSapatasFundacao(sapatasFundacao.map(t => ({ ...t, folgaEscavacao: folga, profundidadeEscavacao: profundidade, precisaRevisar: false })));
    showToast(`Folga de ${folga}m e profundidade de ${profundidade}m aplicadas a ${contar(sapatasFundacao.length,"tipo","tipos")}.`);
  };

  const salvarRevisaoChecklist=()=>{
    if(!checkEdit)return;
    if(checkEdit.status==="ignorado"&&!String(checkEdit.observacao||"").trim()){showToast("Explique por que este item será ignorado.","error");return;}
    const registro={...checkEdit,observacao:String(checkEdit.observacao||"").trim(),atualizadoEm:new Date().toISOString(),atualizadoPor:currentUser?.nome||currentUser?.email||"Operador"};
    const existentes=orc?.auditoriaChecklist||[];
    const auditoriaChecklist=existentes.some(item=>item.id===registro.id)?existentes.map(item=>item.id===registro.id?registro:item):[...existentes,registro];
    salvarOrc({auditoriaChecklist});setCheckEdit(null);showToast(registro.status==="corrigido"?"Item marcado como corrigido.":registro.status==="ignorado"?"Item ignorado com justificativa.":"Item mantido como pendente.");
  };

  const salvarOrcAssincrono = patch => salvarOrc(patch);

  const criarRevisaoOrc = () => {
    if (!orc) return;
    const agora=new Date().toISOString(), id=uid();
    const revisao=createBudgetRevision(orc,{id,versionId:id,now:agora,actorId:currentUser?.id||"",actorName:currentUser?.nome||currentUser?.email||""});
    update({...data,orcamentos:[...todosOrcamentos,revisao]});
    setSelOrc(id); setView("editor");
    showToast(`Revisão V${revisao.versionNumber} criada. A versão aprovada foi preservada.`);
  };
  // Bug real (29/09/2026): o botão do editor passava esta função direto ao
  // onClick, e o evento do clique chegava como budgetId (o valor padrão só vale para
  // undefined) - a aprovação sempre dizia "Orçamento não encontrado".
  const aprovarEAdotarBaseline = async (budgetId) => {
    if (!ehAdmin) { showToast("Somente o administrador pode aprovar e trocar a baseline.","error"); return; }
    const alvoId=typeof budgetId==="string"&&budgetId?budgetId:selOrc;
    const adotar=atual=>adoptBudgetBaseline(atual,alvoId,{id:uid(),now:new Date().toISOString(),actorId:currentUser?.id||"",actorName:currentUser?.nome||currentUser?.email||"",purpose:"controle"});
    const previa=adotar(data);
    if (!previa.ok) { showToast(previa.reason||"Não foi possível aprovar o orçamento.","error"); return; }
    const alvo=todosOrcamentos.find(o=>o.id===alvoId),aprovada=budgetIsImmutable(alvo),total=calcOrcamento(alvo).total;
    if (!await confirmar({title:`${aprovada?"Adotar":"Aprovar"} “${alvo?.nome||"este orçamento"}” como baseline?`,confirmLabel:aprovada?"Adotar baseline":"Aprovar baseline",tone:"primary",
      description:`${(data.obras||[]).find(o=>o.id===alvo?.obraId)?.name||"Obra"}, ${fmt(total)}. Planejamento, medições e comparativos passam a usar esta versão${aprovada?"":", que não poderá mais ser editada. Para mudar valores depois, crie uma revisão"}.`})) return;
    if (await gravar(atual=>{
      if (calcOrcamento((atual.orcamentos||[]).find(o=>o.id===alvoId)||{}).total!==total) throw new Error("O valor do orçamento mudou enquanto você confirmava. Confira e aprove de novo.");
      const resultado=adotar(atual);
      if (!resultado.ok) throw new Error(resultado.reason);
      return resultado.data;
    })) showToast("Versão aprovada e adotada como baseline da obra. Ela agora é imutável.");
  };

  const recalcularFonteOrc = (ids, bases=basesRemotas) => {
    const fontes = new Set(bases.filter(base => ids.includes(base.id)).map(base => base.fonte));
    return fontes.has("SINAPI") && fontes.has("ORSE") ? "MISTO" : fontes.has("ORSE") ? "ORSE" : "SINAPI";
  };
  const vincularBaseExistente = () => {
    if (!orc || !baseParaVincular) return;
    const ids = [...new Set([...(orc.referencias || []), baseParaVincular])];
    const base = basesRemotas.find(item => item.id === baseParaVincular);
    salvarOrc({ referencias:ids, fonte:recalcularFonteOrc(ids),
      ...(base?.fonte === "SINAPI" ? {uf:base.uf || orc.uf, dataBase:base.dataBase || orc.dataBase} : {}) });
    setBaseParaVincular(""); showToast("Base vinculada ao orçamento.");
  };
  const desvincularBase = base => {
    if (!orc) return;
    if (!ehAdmin) { showToast("Somente o administrador pode alterar os vínculos das bases.", "error"); return; }
    const equivalentes = new Set(base?.idsEquivalentes || [base?.id]);
    const ids = (orc.referencias || []).filter(id => !equivalentes.has(id));
    salvarOrc({ referencias:ids, fonte:recalcularFonteOrc(ids) });
    showToast("Base desvinculada deste orçamento.");
  };
  // Cadastro e exclusão de bases agora são exclusivos do administrador, em
  // src/domains/administracao/components/BasesPrecoAdmin.jsx.

  const normalizarCodigoRef = valor => String(valor || "").trim().toUpperCase()
    .replace(/\s*\/\s*(ORSE|SINAPI(?:-I)?)\s*$/i, "").replace(/\.0$/, "")
    .replace(/^0+(?=\d)/, "");

  // A Curva ABC nao depende das tabelas analiticas adicionais do Supabase.
  // Quando a base remota nao possui o detalhamento, cada composicao do proprio
  // orcamento entra como uma linha consolidada. Assim o total e a classificacao
  // ABC continuam utilizaveis, sem migracao de banco e sem apagar informacoes.
  const completarDetalhesLocalmente = (remotos = []) => {
    if (!orc) return remotos;
    const resultado=[...remotos];
    const cobertos=new Set(remotos.map(item=>`${String(item.fonte||"SINAPI").toUpperCase()}|${normalizarCodigoRef(item.compositionCode)}`));
    const adicionados=new Set();
    (orc.itens||[]).filter(item=>item.tipo!=="titulo"&&Number(item.quantidade)>0).forEach(item=>{
      const fonte=String(item.fonte||orc.fonte||"SINAPI").toUpperCase();
      const codigo=normalizarCodigoRef(item.codigo);
      const chave=`${fonte}|${codigo}`;
      if(!codigo||cobertos.has(chave)||adicionados.has(chave)||/^(EXTERNO|COTA[CÇ][AÃ]O|PR[ÓO]PRIA)$/.test(fonte))return;
      adicionados.add(chave);
      // Sem base analitica nao da para abrir a composicao nos insumos dela.
      // Ela entra inteira, e marcada como COMPOSICAO - chamar isso de insumo
      // era o que misturava as duas curvas.
      resultado.push({fonte,compositionCode:codigo,itemType:"COMPOSICAO",itemCode:codigo,
        descricao:item.descricao||`ITEM ${codigo}`,unidade:item.unidade||"UN",coeficiente:1,
        precoUnit:Number(item.precoUnit||0),precoDes:Number(item.precoUnit||0),precoNao:Number(item.precoUnit||0),
        classificacao:"COMPOSIÇÃO CONSOLIDADA DO ORÇAMENTO",fallbackLocal:true});
    });
    return resultado;
  };

  const aplicarReferencia = (item, ref, orcAtual = orc) => {
    const preco = precoDoItem(ref, orcAtual);
    const {composicaoPropriaVersao:_version,...previous}=item;
    return {
      ...previous,
      codigo:ref.codigo || item.codigo,
      fonte:ref.fonte || item.fonte || orcAtual.fonte,
      descricao:ref.descricao || item.descricao,
      unidade:ref.unidade || item.unidade || "UN",
      precoUnit:preco,
      precoRef:preco,   // referencia oficial - base para detectar edicao manual
      composicao:ref.composicao || item.composicao || "",
      codigoNaoEncontrado:false,
      baseData:ref.dataBase || item.baseData || orcAtual.dataBase || "",
      baseUf:ref.uf || item.baseUf || "",
      detailUrl:ref.detailUrl || item.detailUrl || "",
    };
  };

  const carregarDetalhesComposicoes = async () => {
    if(!orc)return;
    // Inclui as sub-composições das composições próprias: sem isso a base
    // nunca era consultada para elas e apareciam "sem analítico".
    const entries=entradasParaDetalheAnalitico(orc.itens,composicoesEmpresa,normalizarCodigoRef);
    if(!entries.length){setComponentesDetalhados([]);setDetalhesAviso("Não há composições oficiais codificadas neste orçamento.");return;}
    if(!(orc.referencias||[]).length){
      setComponentesDetalhados(completarDetalhesLocalmente([]));
      setDetalhesAviso("Curva calculada pelos itens do orçamento. Vincular uma base analítica é opcional e serve apenas para abrir cada composição em seus insumos.");
      return;
    }
    setDetalhesLoading(true);setDetalhesAviso("");
    try{
      const componentes=[];
      let diagnostico=null;
      for(let i=0;i<entries.length;i+=100){
        const resposta=await detalharComposicoesReferencia(orc.referencias,entries.slice(i,i+100));
        if(!resposta.ok)throw new Error(resposta.error||"Falha ao detalhar composições.");
        componentes.push(...(resposta.components||[]));
        diagnostico=resposta.diagnostics||diagnostico;
        if(resposta.warning)setDetalhesAviso(resposta.warning);
      }
      const vistos=new Set();
      const remotos=componentes.filter(item=>{
        const chave=`${item.fonte}|${item.compositionCode}|${item.itemType}|${item.itemCode}`;
        if(vistos.has(chave))return false;vistos.add(chave);return true;
      });
      const completos=completarDetalhesLocalmente(remotos);
      setComponentesDetalhados(completos);
      if(completos.some(item=>item.fallbackLocal))setDetalhesAviso(remotos.length
        ? "Parte das composições não possui analítico; esses itens foram consolidados diretamente pelo orçamento."
        : `Nenhuma relação analítica foi encontrada nas ${contar((diagnostico?.linkedBases||orc.referencias.length),"base vinculada","bases vinculadas")}. A Curva ABC foi preservada com os itens consolidados do orçamento.`);
    }catch(error){
      setComponentesDetalhados(completarDetalhesLocalmente([]));
      const mensagem=String(error?.message||"");
      setDetalhesAviso(/schema|budget_reference|estrutura anal/i.test(mensagem)
        ? "Supabase sem estrutura analítica. Execute MIGRACAO_REFERENCIAS_ANALITICAS.sql no SQL Editor e reenvie a planilha SINAPI para gravar insumos e composições."
        : "A consulta analítica está temporariamente indisponível. A Curva ABC foi calculada pelos itens do orçamento.");
    }
    finally{setDetalhesLoading(false);}
  };

  const abcInsumos = useMemo(()=>{
    // Mesmo formato do retorno normal: quem consome (abcInsumosCurva) espalha
    // `linhas`, e um objeto com a forma errada aqui derruba a tela inteira.
    if(!orc)return{linhas:[],total:0,totalInsumos:0,qtdInsumos:0,qtdComposicoes:0,semDetalhe:[],semPreco:[]};
    const relacoes=[...componentesDetalhados.map(item=>({...item,
      fonte:String(item.fonte||"SINAPI").toUpperCase(),compositionCode:normalizarCodigoRef(item.compositionCode),
      itemCode:normalizarCodigoRef(item.itemCode),precoUnit:Number(item.precoUnit||precoDoItem(item,orc)||0)}))];
    const fromOwn = (item,code) => ({
      fonte:"PRÓPRIA",compositionCode:code,itemType:item.tipoItem||"INSUMO",
      itemCode:normalizarCodigoRef(item.codigo),itemFonte:String(item.fonte||"SINAPI").toUpperCase(),
      descricao:item.descricao,unidade:item.unidade,coeficiente:Number(item.coeficiente||0),precoUnit:Number(item.precoUnit||0),
      classificacao:"COMPOSIÇÃO PRÓPRIA",
    });
    const ownDefinitions=budgetIsImmutable(orc)?orc.composicoesProprias||[]:composicoesEmpresa;
    ownDefinitions.forEach(comp=>(comp.itens||[]).forEach(item=>relacoes.push(fromOwn(item,normalizarCodigoRef(comp.codigo)))));
    const porComposicao=new Map();
    relacoes.forEach(rel=>{
      const chave=`${rel.fonte}|${rel.compositionCode}`;
      if(!porComposicao.has(chave))porComposicao.set(chave,[]);
      porComposicao.get(chave).push(rel);
    });
    const mapa=new Map(),semDetalhe=new Set(),semPreco=new Set();
    const acumular=(fonte,codigo,fator,caminho=new Set(),profundidade=0,memoria=null,versaoFixada=false)=>{
      const chave=`${fonte}|${codigo}`;
      if(caminho.has(chave)||profundidade>14)return;
      const filhos=memoria||porComposicao.get(chave)||[];
      if(!filhos.length){semDetalhe.add(chave);return;}
      const novoCaminho=new Set(caminho);novoCaminho.add(chave);
      filhos.forEach(rel=>{
        const qtd=fator*Number(rel.coeficiente||0);
        if(!(qtd>0))return;
        const fonteItem=String(rel.itemFonte||rel.fonte||fonte).toUpperCase();
        const chaveFilho=`${fonteItem}|${rel.itemCode}`;
        const tipo=rel.itemType==="COMPOSICAO"?"COMPOSICAO":"INSUMO";
        // So descemos numa sub-composicao quando ela existe na base analitica,
        // nao aponta para si mesma (o caso da linha consolidada) e nao fecha
        // um ciclo. Sem isso, a composicao consolidada sumia da curva.
        const abrivel = !versaoFixada && tipo==="COMPOSICAO" && chaveFilho!==chave
          && !novoCaminho.has(chaveFilho) && porComposicao.has(chaveFilho);
        if(abrivel){ acumular(fonteItem,rel.itemCode,qtd,novoCaminho,profundidade+1); return; }
        // Folha. Uma composicao que chega ate aqui e uma composicao que a base
        // nao sabe abrir - ela continua sendo COMPOSICAO na curva, nunca insumo.
        if(tipo==="COMPOSICAO")semDetalhe.add(chaveFilho);
        const key=`${tipo}|${fonteItem}|${rel.itemCode}|${rel.unidade||"UN"}`;
        const atual=mapa.get(key)||{tipo,fonte:fonteItem,codigo:rel.itemCode,descricao:rel.descricao||"",
          unidade:rel.unidade||"UN",classificacao:rel.classificacao||"",quantidade:0,custo:0};
        atual.quantidade+=qtd;
        const preco=Number(rel.precoUnit||0);
        atual.custo+=qtd*preco;
        mapa.set(key,atual);
        if(!(preco>0))semPreco.add(`${fonteItem} ${rel.itemCode}`);
      });
    };
    (orc.itens||[]).filter(item=>item.tipo!=="titulo"&&Number(item.quantidade)>0).forEach(item=>{
      const fonte=/^PR[ÓO]PRIA$/.test(String(item.fonte||"").toUpperCase())?"PRÓPRIA":String(item.fonte||orc.fonte||"SINAPI").toUpperCase();
      if(/^(EXTERNO|COTA[CÇ][AÃ]O)$/.test(fonte))return;
      const codigo=normalizarCodigoRef(item.codigo);
      const snapshot=fonte==="PRÓPRIA"?componentSnapshot(item.composicao):[];
      acumular(fonte,codigo,Number(item.quantidade),undefined,0,snapshot.length?snapshot.map(row=>fromOwn(row,codigo)):null,
        Boolean(item.composicaoPropriaVersao&&snapshot.length));
    });
    const linhas=[...mapa.values()].map(item=>({...item,precoUnit:item.custo/item.quantidade}));
    return{linhas,
      total:linhas.reduce((s,item)=>s+item.custo,0),
      totalInsumos:linhas.filter(l=>l.tipo==="INSUMO").reduce((s,item)=>s+item.custo,0),
      qtdInsumos:linhas.filter(l=>l.tipo==="INSUMO").length,
      qtdComposicoes:linhas.filter(l=>l.tipo==="COMPOSICAO").length,
      semDetalhe:[...semDetalhe],semPreco:[...semPreco]};
  },[orc,componentesDetalhados,composicoesEmpresa]);

  // Quais fontes ficaram sem detalhamento analitico. Sem isso, a composicao
  // consolidada some no meio da lista e a tela parece ter "perdido" uma base.
  const naoAbertasPorFonte = useMemo(()=>{
    const mapa=new Map();
    abcInsumos.linhas.filter(linha=>linha.tipo==="COMPOSICAO").forEach(linha=>{
      const atual=mapa.get(linha.fonte)||{fonte:linha.fonte,qtd:0,custo:0};
      atual.qtd+=1;atual.custo+=linha.custo;mapa.set(linha.fonte,atual);
    });
    return [...mapa.values()].sort((a,b)=>b.custo-a.custo);
  },[abcInsumos]);

  // Cada composicao que a base nao abriu, para o alerta acionavel poder dizer
  // QUAL codigo falta documentar - nao so quantas faltam por fonte. Ordenada
  // por custo: a composicao que mais pesa no orcamento e a mais urgente de
  // documentar (buscar/importar a analitica correspondente).
  const composicoesNaoDocumentadas = useMemo(()=>
    abcInsumos.linhas.filter(l=>l.tipo==="COMPOSICAO").sort((a,b)=>b.custo-a.custo),
  [abcInsumos]);

  // A curva e recalculada dentro da familia escolhida. Misturar insumo com
  // composicao nao detalhada inflaria o total e jogaria insumo legitimo para a
  // classe C por comparacao com um servico inteiro - a curva perde o sentido.
  const abcInsumosCurva = useMemo(()=>{
    const linhas=[...abcInsumos.linhas]
      .filter(l=>abcInsumoTipo==="TODOS"||l.tipo===abcInsumoTipo)
      .sort((a,b)=>b.custo-a.custo);
    const total=linhas.reduce((s,item)=>s+item.custo,0);let acumulado=0;
    const itens=linhas.map((item,index)=>{
      const pct=total>0?item.custo/total*100:0;
      const classe=acumulado<80?"A":acumulado<95?"B":"C";
      acumulado+=pct;
      return{...item,ordem:index+1,pct,pctAcum:Math.min(100,acumulado),classe};
    });
    return{itens,total};
  },[abcInsumos,abcInsumoTipo]);

  useEffect(()=>{
    if(orcAba==="insumos"&&orc&&componentesDetalhados.length===0&&!detalhesLoading)carregarDetalhesComposicoes();
  },[orcAba,selOrc,referenciaKey]);

  // Codigo automatico: toda composicao nova ja nasce numerada. So no momento em
  // que o formulario e zerado - nunca durante a digitacao, senao apagar o campo
  // para escrever um codigo proprio viraria uma briga com o preenchimento.
  const novaComposicao = useCallback((extra={}) =>
    setCompForm(compFormVazio({codigo:proximoCodigoProprio(), ...extra})), [proximoCodigoProprio]);

  useEffect(()=>{
    if(orcAba!=="proprias")return;
    setCompForm(form => (form.id || String(form.codigo||"").trim())
      ? form : compFormVazio({codigo:proximoCodigoProprio()}));
  },[orcAba,proximoCodigoProprio]);

  const custoCompForm=useMemo(()=>(compForm.itens||[]).reduce((s,item)=>s+Number(item.coeficiente||0)*Number(item.precoUnit||0),0),[compForm.itens]);

  const adicionarItemComposicao = referencia => {
    const chave=`${referencia.fonte}|${referencia.codigo}|${referencia.tipoItem||"INSUMO"}`;
    if((compForm.itens||[]).some(item=>item.id!==compItemSubstituirId&&`${item.fonte}|${item.codigo}|${item.tipoItem}`===chave)){showToast("Este item já está na composição.","warn");return;}
    const novo={id:uid(),fonte:referencia.fonte||"SINAPI",
      tipoItem:referencia.tipoItem||"INSUMO",codigo:referencia.codigo,descricao:referencia.descricao,
      unidade:referencia.unidade||"UN",coeficiente:1,precoUnit:precoDoItem(referencia,orc),dataBase:referencia.dataBase||"",uf:referencia.uf||""};
    setCompForm(form=>({...form,itens:compItemSubstituirId
      ?(form.itens||[]).map(item=>item.id===compItemSubstituirId?{...novo,id:item.id,coeficiente:item.coeficiente}:item)
      :[...(form.itens||[]),novo]}));
    showToast(compItemSubstituirId?"Insumo substituído na composição.":"Insumo adicionado.");
    setCompItemSubstituirId("");setCompBusca("");setCompResultados([]);
  };

  const criarInsumoDaBusca = async () => {
    if(novoInsumo.salvando)return;
    const descricao=maiusculoOrcamento(novoInsumo.descricao).trim(),unidade=maiusculoOrcamento(novoInsumo.unidade).trim();
    const texto=String(novoInsumo.preco).replace(/R\$|\s/g,"");
    const preco=!texto?NaN:Number(texto.includes(",")||/^[1-9]\d{0,2}(\.\d{3})+$/.test(texto)?texto.replace(/\./g,"").replace(",","."):texto);
    const igual=lista=>(lista||[]).find(item=>maiusculoOrcamento(item.descricao).trim()===descricao);
    const existente=igual(data.materiais);
    const erro=!descricao?{descricao:"Informe a descrição."}:existente?{descricao:`O insumo ${existente.codigo} já tem esta descrição.`}
      :!unidade?{unidade:"Informe a unidade."}:!Number.isFinite(preco)||preco<0?{preco:"Informe um preço válido, ou 0 para definir depois."}:null;
    if(erro){setNovoInsumo(form=>({...form,erro}));return;}
    setNovoInsumo(form=>({...form,erro:null,salvando:true}));
    let material,result;
    try{
      result=await update(atual=>{
        const repetido=igual(atual.materiais);
        if(repetido)throw new Error(`O insumo ${repetido.codigo} já tem esta descrição.`);
        material={id:uid(),codigo:proximoCodigoArcd(atual),descricao,unidade:unidade.toLowerCase(),categoria:"outros",estoqueMin:0,precoMedio:preco,ativo:true};
        return {...atual,materiais:[...(atual.materiais||[]),material]};
      });
    }catch(error){result={ok:false,reason:error?.message};}
    if(!result?.ok){setNovoInsumo(form=>form&&({...form,salvando:false,erro:{geral:result?.reason||"O insumo não foi confirmado pelo servidor."}}));return;}
    setNovoInsumo(null);
    adicionarItemComposicao({fonte:"PRÓPRIA",tipoItem:"INSUMO",codigo:material.codigo,descricao,unidade,precoUnit:preco});
    showToast(`Insumo ${material.codigo} criado e incluído na composição.`);
  };

  const analisarItemReferencia = async referencia => {
    setAnaliseReferencia(referencia);
    setAnaliseComponentes([]);
    setAnaliseReferenciaAviso("");
    if(referencia?.tipoItem!=="COMPOSICAO")return;
    if(referencia.fonte==="PRÓPRIA" && Array.isArray(referencia.itens)){
      setAnaliseReferenciaLoading(false);
      setAnaliseComponentes(referencia.itens.map(sub=>({fonte:sub.fonte||"PRÓPRIA",itemType:sub.tipoItem||"INSUMO",itemCode:sub.codigo,descricao:sub.descricao,unidade:sub.unidade||"UN",coeficiente:Number(sub.coeficiente||0),precoUnit:Number(sub.precoUnit||0)})));
      return;
    }
    if(!(orc?.referencias||[]).length){
      setAnaliseReferenciaAviso("Vincule uma base ao orçamento para abrir a composição.");return;
    }
    setAnaliseReferenciaLoading(true);
    try{
      const resposta=await detalharComposicoesReferencia(orc.referencias,[{codigo:referencia.codigo,fonte:referencia.fonte}]);
      if(!resposta.ok)throw new Error(resposta.error||"Não foi possível analisar esta composição.");
      const codigo=normalizarCodigoRef(referencia.codigo);
      const fonte=String(referencia.fonte||"").toUpperCase();
      const diretos=(resposta.components||[]).filter(item=>
        normalizarCodigoRef(item.compositionCode)===codigo && String(item.fonte||"").toUpperCase()===fonte);
      setAnaliseComponentes(diretos);
      setAnaliseReferenciaAviso(resposta.warning||(!diretos.length
        ? "A composição foi encontrada, mas esta base ainda não possui seu detalhamento analítico. Reenvie a planilha SINAPI após executar a migração."
        : ""));
    }catch(error){
      setAnaliseReferenciaAviso(error?.message||"Não foi possível analisar esta composição.");
    }finally{setAnaliseReferenciaLoading(false);}
  };

  // A memória gravada representa os componentes que formaram o preço desta linha.
  const analisarItemDoOrcamento = async item => {
    if (!orc) return;
    const fonte  = String(item.fonte || orc.fonte || "SINAPI").toUpperCase();
    const codigo = normalizarCodigoRef(item.codigo);
    const preco  = Number(item.precoUnit || 0);
    const base = {
      fonte, codigo: item.codigo || "", descricao: item.descricao || "",
      unidade: item.unidade || "UN", tipoItem: "COMPOSICAO",
      precoUnit: preco, precoDes: preco, precoNao: preco,
      dataBase: item.baseData || orc.dataBase || "", uf: item.baseUf || orc.uf || "",
      doOrcamento: true, quantidadeOrc: Number(item.quantidade || 0),
    };

    // 1) Composicao propria da empresa
    const snapshotFirst = String(item.composicao||'').trim().startsWith('[');
    const localDefinitions = budgetIsImmutable(orc) ? orc.composicoesProprias||[] : composicoesEmpresa;
    const propria = !snapshotFirst && codigo && localDefinitions.find(comp => normalizarCodigoRef(comp.codigo) === codigo);
    if (propria) {
      setAnaliseReferenciaAviso("");
      setAnaliseReferencia({ ...base, fonte: "PRÓPRIA", classificacao: "COMPOSIÇÃO DA EMPRESA",
        unidade: propria.unidade || base.unidade, descricao: propria.descricao || base.descricao });
      setAnaliseComponentes((propria.itens || []).map(sub => ({
        fonte: sub.fonte || "PRÓPRIA", itemType: sub.tipoItem || "INSUMO", itemCode: sub.codigo,
        descricao: sub.descricao, unidade: sub.unidade || "UN",
        coeficiente: Number(sub.coeficiente || 0), precoUnit: Number(sub.precoUnit || 0),
      })));
      return;
    }

    // 2) Memoria gravada no item: JSON (clone de composicao) ou texto livre
    const memoria = String(item.composicao || "").trim();
    if (memoria.startsWith("[")) {
      try {
        const itens = JSON.parse(memoria);
        if (Array.isArray(itens) && itens.length) {
          setAnaliseReferenciaAviso("");
          setAnaliseReferencia({ ...base, ...(item.composicaoPropriaVersao
            ? {versaoAplicada:item.composicaoPropriaVersao.version.slice(0,8)} : {classificacao:"MEMÓRIA GRAVADA NO ITEM"}) });
          setAnaliseComponentes(itens.map(sub => ({
            fonte: sub.fonte || fonte, itemType: sub.tipoItem || "INSUMO", itemCode: sub.codigo,
            descricao: sub.descricao, unidade: sub.unidade || "UN",
            coeficiente: Number(sub.coeficiente || 0), precoUnit: Number(sub.precoUnit || 0),
          })));
          return;
        }
      } catch { /* nao era JSON: cai para o texto livre abaixo */ }
    }
    if (memoria && /^(EXTERNO|COTA[CÇ][AÃ]O)$/.test(fonte)) {
      setAnaliseComponentes([]);
      setAnaliseReferenciaAviso("");
      setAnaliseReferencia({ ...base, memoriaTexto: memoria, classificacao: "COTAÇÃO / COMPOSIÇÃO EXTERNA" });
      return;
    }

    // 3) Base de referencia
    if (!codigo) {
      setAnaliseComponentes([]);
      setAnaliseReferencia({ ...base, memoriaTexto: memoria });
      setAnaliseReferenciaAviso("Este item não tem código. Informe o código da base ou cadastre-o como composição própria para abrir a análise.");
      return;
    }
    await analisarItemReferencia(base);
  };

  const clonarComposicaoReferencia = async referencia => {
    if(!referencia||referencia.tipoItem!=="COMPOSICAO"||!orc)return;
    if(!(orc.referencias||[]).length){showToast("Vincule a base desta composição ao orçamento.","error");return;}
    setClonandoComposicao(`${referencia.fonte}|${referencia.codigo}`);
    try{
      const resposta=await detalharComposicoesReferencia(orc.referencias,[{codigo:referencia.codigo,fonte:referencia.fonte}]);
      if(!resposta.ok)throw new Error(resposta.error||"Não foi possível abrir a composição.");
      const codigoOrigem=normalizarCodigoRef(referencia.codigo);const fonte=String(referencia.fonte||"SINAPI").toUpperCase();
      const diretos=(resposta.components||[]).filter(item=>String(item.fonte||"").toUpperCase()===fonte&&normalizarCodigoRef(item.compositionCode)===codigoOrigem);
      if(!diretos.length)throw new Error("A base não devolveu os insumos desta composição. Atualize a base analítica.");
      // O codigo da copia segue a serie da empresa; a origem SINAPI/ORSE fica
      // registrada nos campos origem* e aparece no formulario.
      setCompForm(compFormVazio({codigo:proximoCodigoProprio(),descricao:referencia.descricao||"",unidade:referencia.unidade||"UN",
        origemFonte:fonte,origemCodigo:codigoOrigem,origemDataBase:referencia.dataBase||orc.dataBase||"",origemUf:referencia.uf||orc.uf||"",
        itens:diretos.map(item=>({id:uid(),fonte:item.fonte||fonte,tipoItem:item.itemType||"INSUMO",codigo:item.itemCode,
          descricao:item.descricao||"",unidade:item.unidade||"UN",coeficiente:Number(item.coeficiente||0),
          precoUnit:Number(item.precoUnit||precoDoItem(item,orc)||0),dataBase:item.dataBase||referencia.dataBase||"",uf:item.uf||referencia.uf||""}))}));
      setOrcAba("proprias");setCompTipoBusca("COMPOSICAO");
      setCompBusca("");setCompResultados([]);showToast(`Composição ${fonte} ${codigoOrigem} copiada com ${contar(diretos.length,"item","itens")}. Ajuste os coeficientes e salve.`);
    }catch(error){showToast(error?.message||"Não foi possível copiar a composição.","error");}
    finally{setClonandoComposicao("");}
  };

  const salvarComposicaoPropria = async () => {
    const codigo=normalizarCodigoRef(compForm.codigo);const descricao=String(compForm.descricao||"").trim();
    if(!codigo||!descricao||!String(compForm.unidade||"").trim()){showToast("Informe código, descrição e unidade.","error");return;}
    if(!(compForm.itens||[]).length||compForm.itens.some(item=>!(Number(item.coeficiente)>0))){showToast("Adicione insumos com coeficientes válidos.","error");return;}
    const antiga=composicoesEmpresa.find(item=>item.id===compForm.id);
    const comp={...compForm,id:compForm.id||uid(),codigo,descricao,unidade:compForm.unidade,itens:compForm.itens};
    const comps=[...composicoesEmpresa.filter(item=>item.id!==comp.id),comp];
    const favoritos=(data.baseFavoritos||[]).filter(item=>!(String(item.fonte||"").toUpperCase()==="PRÓPRIA"&&
      (normalizarCodigoRef(item.codigo)===codigo||normalizarCodigoRef(item.codigo)===normalizarCodigoRef(antiga?.codigo))));
    favoritos.push({fonte:"PRÓPRIA",codigo,descricao,unidade:comp.unidade,precoUnit:custoCompForm,
      composicao:JSON.stringify(comp.itens),externa:true});
    if(!await gravar({...data,composicoesEmpresa:comps,baseFavoritos:favoritos}))return;
    novaComposicao();showToast("Composição salva na biblioteca. Use Aplicar composição própria no item que deseja atualizar.");
  };

  const excluirComposicaoPropria = async comp => {
    if(!await confirmar({title:`Excluir a composição ${comp.codigo}?`,description:`${comp.descricao||"Sem descrição"}. Sai da biblioteca da empresa e da lista deste orçamento.`,confirmLabel:"Excluir composição",tone:"danger"}))return;
    const salvo=await gravar(atual=>({...atual,
      composicoesEmpresa:(atual.composicoesEmpresa||[]).filter(item=>item.id!==comp.id),
      baseFavoritos:(atual.baseFavoritos||[]).filter(item=>!(String(item.fonte||"").toUpperCase()==="PRÓPRIA"&&normalizarCodigoRef(item.codigo)===normalizarCodigoRef(comp.codigo))),
      orcamentos:(atual.orcamentos||[]).map(item=>item.id===selOrc?{...item,composicoesProprias:(item.composicoesProprias||[]).filter(def=>def.id!==comp.id)}:item)}));
    if(salvo&&compForm.id===comp.id)novaComposicao();
  };

  const exportarABCInsumos = async () => {
    await carregarXLSX();
    if(!abcInsumosCurva.itens.length){showToast("Carregue os insumos antes de exportar.","warn");return;}
    const rows=abcInsumosCurva.itens.map(item=>({Classe:item.classe,Tipo:item.tipo==="COMPOSICAO"?"COMPOSIÇÃO":"INSUMO",Fonte:item.fonte,Código:item.codigo,Descrição:item.descricao,
      Unidade:item.unidade,Quantidade:item.quantidade,"Custo unitário":item.precoUnit,"Custo total":item.custo,
      "% item":item.pct/100,"% acumulado":item.pctAcum/100}));
    const ws=XLSX.utils.json_to_sheet(rows);ws["!cols"]=[7,12,10,12,55,9,14,15,16,11,13].map(w=>({wch:w}));
    const aba=abcInsumoTipo==="COMPOSICAO"?"ABC Composições":abcInsumoTipo==="TODOS"?"ABC Analítica":"ABC Insumos";
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,aba);await XLSX.writeFile(wb,`${aba.replace(/ /g,"_")}_${orc.nome}.xlsx`);
  };

  const abrirEdicaoOrc = () => {
    setForm({
      ...emptyOrc, ...orc,
      areaM2:String(orc.areaM2||""), bdi:String(orc.bdi??""),
    });
    setEditMetaModal(true);
  };

  const salvarDadosOrc = () => {
    if (!String(form.nome||"").trim()) { showToast("Informe o nome do orçamento.","error"); return; }
    salvarOrc({
      nome:String(form.nome).trim(), descricao:String(form.descricao||"").trim(),
      obraId:form.obraId||"", cliente:String(form.cliente||"").trim(), local:String(form.local||"").trim(),
      areaM2:parseBR(form.areaM2)||0, fonte:form.fonte||"SINAPI", uf:String(form.uf||"PE").trim().toUpperCase(),
      dataBase:String(form.dataBase||"").trim(), desonerado:form.desonerado!==false,
      bdi:parseBR(form.bdi)||0, status:form.status||orc.status||"rascunho",
    });
    setEditMetaModal(false);
    showToast("Dados do orçamento atualizados.");
  };

  const delOrc = (id) => {
    const alvo=todosOrcamentos.find(item=>item.id===id);
    if (budgetIsImmutable(alvo)||(data.budgetBaselines||[]).some(b=>b.budgetId===id&&b.ativo!==false)) { showToast("Versão aprovada ou baseline não pode ser excluída. Crie uma revisão ou adote outra baseline.","error"); return; }
    setConfirmDelOrc({ id, nome: alvo?.nome || "" });
  };
  const executarDelOrc = async (id) => {
    const alvo = todosOrcamentos.find(o=>o.id===id);
    if (!await gravar(atual => ({ ...atual, orcamentos: (atual.orcamentos||[]).filter(o=>o.id!==id) }))) return;
    if (selOrc===id) { setSelOrc(null); setView("lista"); }
    setUndoOrc({ orc: alvo });
    window.clearTimeout(undoOrcTimeoutRef.current);
    undoOrcTimeoutRef.current = window.setTimeout(()=>setUndoOrc(null), 8000);
    showToast("Orçamento removido.");
  };
  const desfazerDelOrc = async () => {
    if (!undoOrc) return;
    window.clearTimeout(undoOrcTimeoutRef.current);
    const {orc:removido} = undoOrc;
    if (!await gravar(atual => (atual.orcamentos||[]).some(o=>o.id===removido.id) ? atual : ({ ...atual, orcamentos: [...(atual.orcamentos||[]), removido] }))) return;
    setUndoOrc(null);
    showToast("Orçamento restaurado.");
  };

  //  Itens
  // Abre a busca de composições. Pelo menu da etapa, a etapa já vem escolhida;
  // pela barra da planilha, mantém a última etapa usada (se ainda existir) e o
  // modal pede a escolha antes de incluir.
  const abrirAdicionarItem = (etapaId) => {
    const destino = etapaId ?? etapaAlvo;
    setEtapaAlvo((orc?.etapas||[]).some(e=>e.id===destino) ? destino : "");
    setBusca(""); setBuscaModal(true);
  };
  const addItem = () => {
    if (!qtdModal || !orc) return;
    if (!(orc.etapas||[]).some(e=>e.id===etapaAlvo)) { showToast("Escolha a etapa que vai receber o item.","error"); return; }
    const q = Number(qtd);
    if (!q || q <= 0) { showToast("Informe uma quantidade válida.","error"); return; }

    const preco = precoDoItem(qtdModal, orc);
    if (!preco || preco <= 0) { showToast("Esta composição não tem preço na base.","error"); return; }

    const unidade = qtdModal.unidade || "UN";
    const novoItem = {
      id: uid(),
      etapaId:   etapaAlvo,
      tipo:      "item",
      codigo:    qtdModal.codigo,
      // fonte real da linha (SINAPI ou ORSE), não a fonte global do orçamento -
      // a planilha de referência traz as duas misturadas
      fonte:     qtdModal.fonte || orc.fonte,
      descricao: qtdModal.descricao,
      unidade,
      quantidade: q,
      precoUnit: preco,
      precoRef: preco,   // veio da base - referencia oficial da composicao
      composicao: qtdModal.composicao || "",
      baseData:qtdModal.dataBase || orc.dataBase || "",
      baseUf:qtdModal.uf || (qtdModal.fonte === "SINAPI" ? orc.uf : ""),
      detailUrl:qtdModal.detailUrl || "",
    };

    // Guarda na base de favoritos (já com o preço congelado)
    const favs = data.baseFavoritos || [];
    const jaFav = favs.some(f => f.codigo === qtdModal.codigo && (f.fonte || "SINAPI") === (qtdModal.fonte || "SINAPI"));
    const novosFavs = jaFav ? favs : [...favs, {
      codigo:    qtdModal.codigo,
      fonte:     qtdModal.fonte || orc.fonte,
      descricao: qtdModal.descricao,
      unidade,
      precoUnit: preco,
      baseData:qtdModal.dataBase || orc.dataBase || "",
      baseUf:qtdModal.uf || (qtdModal.fonte === "SINAPI" ? orc.uf : ""),
      detailUrl:qtdModal.detailUrl || "",
    }];

    update({
      ...data,
      baseFavoritos: novosFavs,
      orcamentos: todosOrcamentos.map(o => {
        if(o.id!==selOrc)return o;
        const propria=String(qtdModal.fonte||"").toUpperCase()==="PRÓPRIA"
          ?(data.composicoesEmpresa||[]).find(comp=>normalizarCodigoRef(comp.codigo)===normalizarCodigoRef(qtdModal.codigo)):null;
        const defs=propria&&!(o.composicoesProprias||[]).some(comp=>comp.id===propria.id)?[...(o.composicoesProprias||[]),propria]:(o.composicoesProprias||[]);
        return{...o,itens:[...o.itens,novoItem],composicoesProprias:defs};
      }),
    });
    setQtdModal(null); setQtd(""); setBusca("");
    showToast("Item adicionado ao orçamento.");
  };

  const abrirExterno = (etapaId) => {
    setEtapaAlvo(etapaId);
    setExternoForm({codigo:"",fonte:"EXTERNO",descricao:"",unidade:"UN",quantidade:"",precoUnit:"",composicao:""});
    setExternoModal(true);
  };

  const salvarExterno = () => {
    if (!orc) return;
    const descricao = String(externoForm.descricao||"").trim();
    const quantidade = parseBR(externoForm.quantidade)||0;
    const precoUnit = parseBR(externoForm.precoUnit)||0;
    if (!descricao) { showToast("Informe a descrição.","error"); return; }
    if (!(quantidade > 0)) { showToast("Informe uma quantidade válida.","error"); return; }
    if (!(precoUnit > 0)) { showToast("Informe o custo unitário da cotação/composição.","error"); return; }
    const codigo = String(externoForm.codigo||"").trim().toUpperCase();
    const item = {
      id:uid(), etapaId:etapaAlvo, tipo:"item", codigo,
      fonte:String(externoForm.fonte||"EXTERNO").trim(), descricao,
      unidade:String(externoForm.unidade||"UN").trim(), quantidade, precoUnit,
      precoRef:0,   // cotacao/externo nao tem base oficial - sem divergencia
      composicao:String(externoForm.composicao||"").trim(),
      codigoNaoEncontrado:!codigo,
    };
    const favoritos = data.baseFavoritos || [];
    const jaExiste = codigo && favoritos.some(f=>String(f.codigo||"").toUpperCase()===codigo);
    const novosFavoritos = codigo && !jaExiste ? [...favoritos, {
      codigo, fonte:item.fonte, descricao, unidade:item.unidade, precoUnit,
      composicao:item.composicao, externa:true,
    }] : favoritos;
    update({...data, baseFavoritos:novosFavoritos,
      orcamentos:todosOrcamentos.map(o=>o.id===selOrc?{...o,itens:[...o.itens,item]}:o)});
    setExternoModal(false);
    showToast("Composição externa/cotação adicionada.");
  };

  const updItemQtd = (itemId, novaQtd) => {
    salvarOrc({ itens: orc.itens.map(it => it.id===itemId ? {...it, quantidade:Number(novaQtd)||0} : it) });
  };

  const updItemCampo = async (itemId, campo, valor) => {
    if (campo !== "codigo") {
      salvarOrc({ itens:orc.itens.map(it => it.id===itemId ? {...it,[campo]:valor} : it) });
      return;
    }
    const itemAtual = orc.itens.find(it => it.id === itemId);
    if (!itemAtual) return;
    const codigoDigitado = String(valor || "").trim().toUpperCase();
    const chave = normalizarCodigoRef(codigoDigitado);
    const fonteAtual = String(itemAtual.fonte || "").trim().toUpperCase();
    let ref = chave ? (referenciaPorCodigo.get(`${fonteAtual}|${chave}`) || referenciaPorCodigo.get(chave)) : null;
    setCodigoAtualizando(itemId);
    try {
      if (chave && (orc.referencias || []).length) {
        const resposta = await resolverCodigosReferencia(orc.referencias, [{codigo:chave, fonte:fonteAtual}]);
        if (resposta.ok && resposta.items?.length) ref = resposta.items[0];
        else if (!resposta.ok && !ref) showToast(resposta.error || "Não foi possível consultar o código.", "warn");
        if (!ref && fonteAtual && resposta.ok) {
          const alternativa = await resolverCodigosReferencia(orc.referencias, [{codigo:chave, fonte:""}]);
          if (alternativa.ok && alternativa.items?.length) ref = alternativa.items[0];
        }
      }
      const orcVigente = (dataAtualRef.current.orcamentos || []).find(item => item.id === selOrc) || orc;
      const itens = orcVigente.itens.map(it => {
        if (it.id !== itemId) return it;
        const alterado = {...it, codigo:codigoDigitado, codigoNaoEncontrado:!ref};
        return ref && precoDoItem(ref, orcVigente) > 0 ? aplicarReferencia(alterado, ref, orcVigente) : alterado;
      });
      salvarOrcAssincrono({itens});
      if (ref) showToast(`Código ${chave} atualizado pela base ${ref.fonte || "de referência"}.`);
      else if (chave) showToast(`Código ${chave} não localizado nas bases vinculadas.`, "warn");
    } finally {
      setCodigoAtualizando("");
    }
  };

  const selecionarReferenciaLinha = (itemId, referencia) => {
    if (!referencia) return;
    const atual = dataAtualRef.current;
    const orcVigente = (atual.orcamentos || []).find(item => item.id === selOrc) || orc;
    if (!orcVigente) return;
    const itens = (orcVigente.itens || []).map(item =>
      item.id === itemId ? aplicarReferencia(item, referencia, orcVigente) : item
    );
    salvarOrcAssincrono({itens});
    setSelecaoLinhaVersao(v=>({...v,[itemId]:(v[itemId]||0)+1}));
    setBuscaLinha({itemId:"", termo:""});
    setResultadosLinhaRemotos([]);
    setBuscaLinhaAviso("");
    showToast(`${referencia.fonte || "Referência"} ${referencia.codigo}: descrição e preço atualizados.`);
  };

  const salvarItemCompleto = () => {
    if (!editItem || !orc) return;
    if (!String(editItem.descricao||"").trim()) { showToast("Informe a descrição do item.","error"); return; }
    const item = {
      ...editItem,
      codigo: String(editItem.codigo||"").trim(), fonte: String(editItem.fonte||orc.fonte||"").trim(),
      descricao: String(editItem.descricao||"").trim(), unidade: String(editItem.unidade||"UN").trim(),
      quantidade: Number(editItem.quantidade)||0, precoUnit: Number(editItem.precoUnit)||0,
      composicao: String(editItem.composicao||"").trim(),
    };
    const previous=orc.itens.find(row=>row.id===item.id);
    if(previous&&['fonte','codigo','unidade','composicao'].some(key=>previous[key]!==item[key])){
      delete item.composicaoPropriaVersao;
    }
    salvarOrc({ itens: orc.itens.map(it => it.id===item.id ? item : it) });
    setEditItem(null);
    showToast("Item atualizado.");
  };

  const delItem = (itemId) => {
    salvarOrc({ itens: orc.itens.filter(it => it.id!==itemId) });
    showToast("Linha removida.");
  };

  //  BDI (Acórdão 2622/2013)
  const abrirBDI = () => {
    setBdiTipo(orc.bdiTipo || "edificios");
    // A CPRB (4,5% sobre a receita) só incide na folha desonerada. Se o
    // orçamento usa a tabela desonerada, ela ENTRA nos tributos do BDI -
    // é o erro mais comum e o que mais gera glosa.
    const cprbPadrao = orc.desonerado !== false ? 4.50 : 0;
    setBdiP(orc.bdiParams || {
      ac:4.00, seguro:0.80, risco:1.27, garantia:0, df:1.23, lucro:7.40,
      pis:0.65, cofins:3.00, iss:2.00, cprb:cprbPadrao,
    });
    setBdiAba(orc.bdiParams ? "detalhado" : "faixa");
    setBdiModal(true);
  };

  const aplicarBDI = (valor, tipo, params = null) => {
    salvarOrc({
      bdi: Number(Number(valor).toFixed(2)),
      bdiTipo: tipo,
      bdiParams: params,
    });
    setBdiModal(false);
    showToast(`BDI de ${fmtPct(valor,2)} aplicado ao orçamento.`);
  };

  //  Título: linha de texto puro dentro da planilha
  // Serve para separar blocos de itens ("Pavimento térreo", "Área de
  // serviço") sem criar uma etapa com subtotal. Entra na numeração,
  // mas não soma custo.
  const addTitulo = (etapaId) => {
    salvarOrc({
      itens: [...(orc.itens||[]), {
        id: uid(), etapaId, tipo: "titulo",
        codigo: "", fonte: "", descricao: "",
        unidade: "", quantidade: 0, precoUnit: 0,
      }],
    });
    showToast("Título adicionado - digite o texto.");
  };

  const updTituloTexto = (itemId, texto) => {
    salvarOrc({ itens: orc.itens.map(it => it.id===itemId ? {...it, descricao: texto} : it) });
  };

  //  Reordenar linhas dentro de uma etapa
  // O título só é útil se puder ficar ANTES dos itens que ele rotula,
  // então mover linha para cima/baixo é parte do recurso, não extra.
  const moverLinha = (itemId, direcao) => {
    const todos = [...(orc.itens||[])];
    const alvo  = todos.find(it => it.id === itemId);
    if (!alvo) return;

    // Posições globais das linhas da MESMA etapa, na ordem em que aparecem
    const posDaEtapa = todos
      .map((it, i) => ({ it, i }))
      .filter(x => x.it.etapaId === alvo.etapaId)
      .map(x => x.i);

    const ondeEstou = posDaEtapa.indexOf(todos.findIndex(it => it.id === itemId));
    const ondeVou   = ondeEstou + direcao;
    if (ondeVou < 0 || ondeVou >= posDaEtapa.length) return;   // já é a 1ª/última

    // Troca as duas posições globais
    const a = posDaEtapa[ondeEstou];
    const b = posDaEtapa[ondeVou];
    [todos[a], todos[b]] = [todos[b], todos[a]];

    salvarOrc({ itens: todos });
  };

  // Reordena por ARRASTAR: move o item de origem para a posicao do item destino,
  // desde que ambos estejam na mesma etapa. Diferente de moverLinha (um passo),
  // aqui o item pode saltar varias posicoes de uma vez.
  const moverItemPara = (origemId, destinoId) => {
    if (!origemId || origemId === destinoId) return;
    const todos = [...(orc.itens || [])];
    const origem  = todos.find(it => it.id === origemId);
    const destino = todos.find(it => it.id === destinoId);
    if (!origem || !destino) return;
    if (origem.etapaId !== destino.etapaId) return;   // so reordena dentro da etapa

    const position=todos.filter(it=>it.etapaId===destino.etapaId).findIndex(it=>it.id===destinoId)+1;
    salvarOrc({itens:repositionBudgetItem(todos,origemId,position)});
  };

  // Edita um valor numerico do item direto na planilha (custo unitario ou BDI
  // proprio). Ao mexer no custo unitario, precoRef fica intacto - e a comparacao
  // com precoRef que faz o preco aparecer destacado quando sai do valor da base.
  const updItemNumero = (itemId, campo, valor) => {
    const n = parseBR(valor);
    salvarOrc({ itens: orc.itens.map(it =>
      it.id === itemId ? { ...it, [campo]: Number.isFinite(n) ? n : 0 } : it) });
  };

  // Restaura o custo unitario do item para o preco de referencia da base.
  const restaurarPrecoRef = (itemId) => {
    const it = (orc.itens || []).find(x => x.id === itemId);
    if (!it || !(Number(it.precoRef) > 0)) return;
    salvarOrc({ itens: orc.itens.map(x =>
      x.id === itemId ? { ...x, precoUnit: Number(it.precoRef) } : x) });
    showToast("Preco restaurado para o valor da base.");
  };

  // True quando o usuario editou o custo unitario e ele diverge da base.
  const precoAlterado = (it) =>
    Number(it.precoRef) > 0 && Math.abs(Number(it.precoUnit) - Number(it.precoRef)) > 0.005;

  //  Etapas: criar / renomear / excluir
  const abrirNovaEtapa = (paiId = "") => {
    setEtapaModal({ modo: paiId ? "sub" : "novo", paiId, etapa: null });
    setEtapaNome("");
  };
  const abrirEditarEtapa = (etapa) => {
    const position = orc.etapas.filter(e=>(e.parentId || "")===(etapa.parentId || "")).findIndex(e=>e.id===etapa.id)+1;
    setEtapaModal({ modo:"editar", paiId: etapa.parentId || "", etapa, position });
    setEtapaNome(etapa.nome);
  };

  const salvarEtapa = async () => {
    if(stageSaving)return;
    if (!etapaNome.trim()) { showToast("Informe o nome da etapa.","error"); return; }
    const { modo, paiId, etapa } = etapaModal;

    try{
      let nextStages;
      if (modo === "editar") {
        const etapas = reorderBudgetStage(moveBudgetStage(orc.etapas, etapa.id, paiId, MAX_NIVEL), etapa.id, etapaModal.position);
        nextStages=etapas.map(e => e.id===etapa.id ? {...e, nome:etapaNome.trim()} : e);
      } else {
        if (paiId && (!orc.etapas.some(e=>e.id===paiId)||nivelDaEtapa(orc.etapas, paiId) >= MAX_NIVEL)) {
          showToast(`Limite de ${MAX_NIVEL} níveis atingido.`,"error"); return;
        }
        nextStages=[...orc.etapas,{id:uid(),nome:etapaNome.trim(),parentId:paiId||''}];
      }
      setStageSaving(true);
      const saved=await salvarOrc({etapas:nextStages});
      if(!saved?.ok){showToast(saved?.reason||'Não foi possível salvar a etapa. Tente novamente.','error');return;}
      showToast(modo==='editar'?'Etapa atualizada. Numeração recalculada.':paiId?'Subnível criado.':'Etapa criada.');
      setEtapaModal(null);setEtapaNome('');
    }catch(error){showToast(error.message,'error');}finally{setStageSaving(false);}
  };

  const delEtapa = (etapa) => {
    const ids = idsDaSubarvore(orc.etapas, etapa.id);
    const nSub   = ids.length - 1;
    const nItens = (orc.itens||[]).filter(it => ids.includes(it.etapaId)).length;

    let aviso = `Excluir a etapa "${etapa.nome}"?`;
    if (nSub || nItens) {
      aviso += " Isto também remove:";
      if (nSub)   aviso += ` ${contar(nSub,"subnível","subníveis")}`;
      if (nItens) aviso += `${nSub?" e":""} ${contar(nItens,"item","itens")} do orçamento`;
      aviso += ".";
    }
    aviso += " Dá para desfazer logo em seguida.";
    setConfirmDelEtapa({ ids, aviso });
  };
  const executarDelEtapa = () => {
    const { ids } = confirmDelEtapa;
    const etapasAntes = orc.etapas;
    const itensAntes = orc.itens || [];
    salvarOrc({
      etapas: etapasAntes.filter(e => !ids.includes(e.id)),
      itens:  itensAntes.filter(it => !ids.includes(it.etapaId)),
    });
    setUndoEtapa({ etapasAntes, itensAntes });
    window.clearTimeout(undoEtapaTimeoutRef.current);
    undoEtapaTimeoutRef.current = window.setTimeout(()=>setUndoEtapa(null), 8000);
    showToast("Etapa removida.");
  };
  const desfazerDelEtapa = () => {
    if (!undoEtapa) return;
    window.clearTimeout(undoEtapaTimeoutRef.current);
    salvarOrc({ etapas: undoEtapa.etapasAntes, itens: undoEtapa.itensAntes });
    setUndoEtapa(null);
    showToast("Etapa restaurada.");
  };

  // Na base ORSE alguns identificadores chegam como "codigo/ORSE". A fonte ja
  // tem coluna propria na exportacao, entao o codigo deve sair sem esse sufixo.
  const codigoParaExportar = (codigo) => String(codigo ?? "").trim()
    .replace(/\s*\/\s*ORSE\s*$/i, "").trim();

  const appendAbaComposicoes = (wb) => {
    const linhas = (orc?.itens||[]).filter(it=>it.tipo!=="titulo" && it.composicao);
    if (!linhas.length) return;
    const wsComp = XLSX.utils.aoa_to_sheet([
      ["FONTE","CÓDIGO","DESCRIÇÃO","COMPOSIÇÃO / MEMÓRIA DE PREÇOS"],
      ...linhas.map(it=>[it.fonte||"",codigoParaExportar(it.codigo),it.descricao||"",it.composicao||""]),
    ]);
    wsComp["!cols"]=[{wch:11},{wch:14},{wch:58},{wch:70}];
    XLSX.utils.book_append_sheet(wb,wsComp,"Composições");
  };

  const composicoesParaExportar = orcAba === "proprias" && calc
    ? budgetOwnCompositionRows(orc, new Map(achatarArvore(calc.arvore).map(row => [row.id, row.codigoItem])), normalizarCodigoRef)
    : null;
  const quantidadeComposicoes = composicoesParaExportar?.compositions.length || 0;
  const resumoComposicoes = quantidadeComposicoes
    ? contar(quantidadeComposicoes, "item com composição própria nesta versão", "itens com composição própria nesta versão")
    : "Esta versão não tem itens com composição própria.";

  const carregarComposicoesParaExportar = () => loadBudgetOwnCompositionRows(orc,
    new Map(achatarArvore(calc.arvore).map(row => [row.id, row.codigoItem])), normalizarCodigoRef);
  const printPreferenceScope = currentUser?.id ? JSON.stringify([currentUser.companyId || activeCompany(),currentUser.id]) : '';

  const exportarComposicoesDoOrcamento = async () => {
    if (!quantidadeComposicoes || exportandoComposicoes) return;
    setExportandoComposicoes(true);
    try {
      await carregarXLSX();
      const detalhadas = await carregarComposicoesParaExportar();
      const workbook = budgetOwnCompositionWorkbook(detalhadas, XLSX);
      const nome = orc.nome.replace(/[^\p{L}\p{N} _-]/gu, "-").trim().slice(0, 80);
      await XLSX.writeWorkbook(workbook, `Composições - ${nome || "Orçamento"} - V${orc.versionNumber || 1}.xlsx`);
    } catch {
      showToast("Não foi possível exportar as composições. Tente novamente.", "error");
    } finally {
      setExportandoComposicoes(false);
    }
  };

  const exportarComposicoesPDF = async () => {
    if (!quantidadeComposicoes || exportandoComposicoes) return;
    setExportandoComposicoes(true);
    try {
      const detalhadas = await carregarComposicoesParaExportar();
      await openReportPreview(budgetOwnCompositionPrintHtml({
        name: orc.nome,
        version: orc.versionNumber || 1,
        itemCountLabel: resumoComposicoes,
        rows: detalhadas,
      }), { adjustableTables: "budget", printPreferenceScope });
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setExportandoComposicoes(false);
    }
  };

  const formatarColunasOrcamento = (ws, aoa, cabecalhoIdx) => {
    for (let r=cabecalhoIdx+1;r<aoa.length;r++) {
      [[6,"#,##0.00"],[7,"R$ #,##0.00"],[8,"0.00%"],[9,"R$ #,##0.00"],[10,"R$ #,##0.00"]].forEach(([c,z])=>{
        const cel=ws[XLSX.utils.encode_cell({r,c})];
        if (cel && typeof cel.v==="number") cel.z=z;
      });
    }
  };

  //  Exportar XLSX - planilha orçamentária hierárquica
  const appendScopeSheet=wb=>{
    if(!completion.excluded.length)return;
    const numbered=new Map(achatarArvore(calc.arvore).map(row=>[row.id,row.codigoItem]));
    const rows=[['Item','Código','Descrição','Motivo da exclusão','Responsável','Data do registro (UTC)'],
      ...completion.excluded.map(({item,exclusion})=>[numbered.get(item.id)||'',codigoParaExportar(item.codigo),item.descricao,exclusion.motivo,exclusion.autor,exclusion.data])];
    const sheet=XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols']=[{wch:12},{wch:14},{wch:48},{wch:55},{wch:28},{wch:26}];
    XLSX.utils.book_append_sheet(wb,sheet,'Fora do escopo');
  };

  const exportXLSX = async () => {
    await carregarXLSX();
    if (!orc || !calc) return;
    const wb  = XLSX.utils.book_new();
    const aoa = [];
    const itemCalcPorId=new Map((calcularOrcamentoCanonico(orc).items||[]).map(item=>[item.id,item]));

    aoa.push([data.config.companyName || "MARCELL"]);
    if (data.config.cnpj) aoa.push([`CNPJ: ${data.config.cnpj}`]);
    aoa.push(["PLANILHA ORÇAMENTÁRIA"]);
    aoa.push([]);
    aoa.push(["OBRA:",     orc.nome,                 "", "CLIENTE:",   orc.cliente || "-"]);
    if (orc.descricao) aoa.push(["DESCRIÇÃO:", orc.descricao]);
    aoa.push(["LOCAL:",    orc.local || "-",         "", "ÁREA (m²):", orc.areaM2 || "-"]);
    aoa.push(["BASE:",     `${orc.fonte} ${orc.uf}`, "", "DATA-BASE:", orc.dataBase || "-"]);
    aoa.push(["ENCARGOS:", orc.desonerado ? "Desonerado" : "Não desonerado", "", "BDI:", `${orc.bdi}%`]);
    aoa.push([]);
    aoa.push(["NÍVEL CORRIGIDO","ITEM","FONTE","CÓDIGO","DESCRIÇÃO","UNIDADE","QUANTIDADE","CUSTO UNITÁRIO (SEM BDI)","BDI (%)","PREÇO UNITÁRIO (COM BDI)","PREÇO TOTAL (R$)","ESCOPO"]);

    // Percorre a árvore inteira, em qualquer profundidade
    achatarArvore(calc.arvore).forEach(n => {
      if (n.tipo === "etapa") {
        // Recuo visual por nível na coluna de descrição
        const recuo = "    ".repeat(n.nivel - 1);
        aoa.push([n.nivel===1?"LOTE":`Nível ${n.nivel}`, n.codigo, "", "", recuo+n.nome, "", "", "", "", "", n.total||""]);
      } else if (n.tipo === "titulo") {
        // Título: só texto, sem código/unidade/valor
        aoa.push(["Título", n.codigoItem, "", "", n.descricao||"", "", "", "", "", "", ""]);
      } else {
        const calculado=itemCalcPorId.get(n.id)||{};
        aoa.push([
          "Serviço", n.codigoItem, n.fonte, codigoParaExportar(n.codigo), n.descricao, n.unidade,
          Number(n.quantidade),
          Number(n.precoUnit),
          Number(calculado.bdiEfetivo||0)/100,
          Number(n.precoUnit) * (1+Number(calculado.bdiEfetivo||0)/100),
          Number(calculado.total||0),
          budgetScopeExclusion(n)?'Fora do escopo':'',
        ]);
      }
    });

    aoa.push([]);
    aoa.push(["", "", "", "", "CUSTO DIRETO (SEM BDI)", "", "", "", "", "", calc.custoDireto]);
    aoa.push(["", "", "", "", `BDI (${orc.bdi}%)`, "", "", "", "", "", calc.valorBDI]);
    aoa.push(["", "", "", "", `${totalLabel} do orçamento`, "", "", "", "", "", calc.total]);
    if(completion.warning)aoa.push(["", "", "", "", completion.warning]);
    if (orc.areaM2 > 0) aoa.push(["", "", "", "", "CUSTO POR m²", "", "", "", "", "", calc.porM2]);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    formatarColunasOrcamento(ws,aoa,aoa.findIndex(r=>r[0]==="NÍVEL CORRIGIDO"));
    ws["!cols"] = [{wch:15},{wch:11},{wch:10},{wch:13},{wch:62},{wch:9},{wch:12},{wch:18},{wch:9},{wch:18},{wch:17},{wch:18}];
    XLSX.utils.book_append_sheet(wb, ws, "Orçamento");

    // Aba 2 - Curva ABC pelas etapas de 1º nível
    const abc = [...calc.arvore].filter(e => e.total > 0).sort((a,b) => b.total - a.total);
    const aoa2 = [
      [`Resumo por etapa - ${orc.nome}`], [],
      ["ETAPA","CUSTO DIRETO","TOTAL C/ BDI","% DO TOTAL"],
      ...abc.map(e => [e.nome, e.custoDireto, e.total, e.pct/100]),
      [], [totalLabel, calc.custoDireto, calc.total, calc.total>0?1:0],
    ];
    if(completion.warning)aoa2.push([completion.warning]);
    const ws2 = XLSX.utils.aoa_to_sheet(aoa2);
    ws2["!cols"] = [{wch:42},{wch:16},{wch:16},{wch:12}];
    XLSX.utils.book_append_sheet(wb, ws2, "Resumo por Etapa");
    appendAbaComposicoes(wb);
    appendScopeSheet(wb);

    await XLSX.writeFile(wb, `orcamento-${orc.nome.replace(/[^\w]/g,"-").toLowerCase()}.xlsx`);
    showToast("Planilha exportada.");
  };

  //  IMPORTAR ORCAMENTO (codigo + quantidade)
  //  A planilha do orcamento NAO traz preco nem descricao: traz o codigo e a
  //  quantidade. Quem responde pelo resto e a base SINAPI/ORSE ja carregada no
  //  app - o codigo e a chave. Isso evita o vicio de importar preco velho junto
  //  com a planilha: o preco vem sempre da base na data-base escolhida.
  //  Layout aceito (o mesmo que o "Excel padrao" exporta):
  //    Codigo | Tipo | Item | Un. | Qtd. | ...
  //  As colunas Item/Un. so sao usadas para etapas e para itens sem codigo.

  const basePorCodigo = useMemo(() => indexarReferenciasImportacao(baseBusca), [baseBusca]);

  // Para atualizar um codigo ja digitado, a planilha de referencia carregada
  // tem prioridade sobre favoritos antigos, garantindo preco da data-base atual.
  const referenciaPorCodigo = useMemo(() => {
    const m = new Map();
    (data.baseFavoritos||[]).forEach(i => {
      const c = String(i.codigo??"").trim().toUpperCase().replace(/\s*\/\s*(ORSE|SINAPI(?:-I)?)\s*$/i,"").replace(/\.0$/,"");
      const f = String(i.fonte||"").trim().toUpperCase();
      if (c && f && !m.has(`${f}|${c}`)) m.set(`${f}|${c}`,i);
      if (c && !m.has(c)) m.set(c,i);
    });
    return m;
  },[data.baseFavoritos]);

  const atualizarPrecosVinculados = async () => {
    if (!orc || !(orc.referencias || []).length) {
      showToast("Vincule uma base SINAPI ou ORSE antes de atualizar os preços.", "error");
      return;
    }
    const candidatos = orc.itens.filter(it => it.tipo !== "titulo" && normalizarCodigoRef(it.codigo)
      && !/^(EXTERNO|COTA[CÇ][AÃ]O|PR[ÓO]PRIA)$/.test(String(it.fonte || "").trim().toUpperCase()));
    if (!candidatos.length) {
      showToast("O orçamento não possui itens codificados para atualizar.", "warn");
      return;
    }
    const entradas = [];
    const vistos = new Set();
    candidatos.forEach(it => {
      const entrada = {codigo:normalizarCodigoRef(it.codigo), fonte:String(it.fonte || "").trim().toUpperCase()};
      const key = `${entrada.fonte}|${entrada.codigo}`;
      if (!vistos.has(key)) { vistos.add(key); entradas.push(entrada); }
    });

    setAtualizandoPrecos(true);
    try {
      const encontrados = [];
      for (let i = 0; i < entradas.length; i += 25) {
        const resposta = await resolverCodigosReferencia(orc.referencias, entradas.slice(i, i + 25));
        if (!resposta.ok) throw new Error(resposta.error || "Falha ao consultar as bases vinculadas.");
        encontrados.push(...(resposta.items || []));
      }
      const mapa = new Map();
      encontrados.forEach(ref => {
        const codigo = normalizarCodigoRef(ref.codigo);
        const fonte = String(ref.fonte || "").trim().toUpperCase();
        if (codigo && fonte) mapa.set(`${fonte}|${codigo}`, ref);
        if (codigo && !mapa.has(codigo)) mapa.set(codigo, ref);
      });

      let atualizados = 0, naoEncontrados = 0;
      const orcVigente = (dataAtualRef.current.orcamentos || []).find(item => item.id === selOrc) || orc;
      const itens = orcVigente.itens.map(it => {
        if (it.tipo === "titulo" || /^(EXTERNO|COTA[CÇ][AÃ]O|PR[ÓO]PRIA)$/.test(String(it.fonte || "").trim().toUpperCase())) return it;
        const codigo = normalizarCodigoRef(it.codigo);
        if (!codigo) return it;
        const fonte = String(it.fonte || "").trim().toUpperCase();
        const ref = mapa.get(`${fonte}|${codigo}`) || mapa.get(codigo);
        if (!ref || !(precoDoItem(ref, orcVigente) > 0)) {
          naoEncontrados++;
          return {...it, codigoNaoEncontrado:true};
        }
        atualizados++;
        return aplicarReferencia(it, ref, orcVigente);
      });
      salvarOrcAssincrono({itens});
      showToast(`${contar(atualizados,"item atualizado","itens atualizados")} pelas bases vinculadas${naoEncontrados ? `; ${naoEncontrados} sem correspondência` : ""}.`);
    } catch (error) {
      showToast(error?.message || "Não foi possível atualizar os preços.", "error");
    } finally {
      setAtualizandoPrecos(false);
    }
  };

  const importarOrcamentoXLSX = async (file) => {
    if (!file || !orc) return;
    setImpLoad(true);
    try {
      await carregarXLSX();
      const buf  = await file.arrayBuffer();
      const wb   = await XLSX.read(buf, { type:"array", cellNF:true });
      const sheetName=wb.SheetNames[0],sheet=wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, {header:1,defval:'',raw:true});
      if(!rows.length)throw new Error('A primeira aba está vazia.');
      const percentCells=new Set();
      rows.forEach((row,r)=>row.forEach((value,c)=>{
        if(typeof value==='number'&&sheet[XLSX.utils.encode_cell({r,c})]?.z?.includes('%'))percentCells.add(`${r}:${c}`);
      }));

      // Acha o cabecalho (linha com Codigo E Quantidade) e monta um PALPITE
      // inicial das demais colunas - a confirmacao de onde esta cada coluna
      // e sempre humana, no modal que abre em seguida.
      const { hIdx, col } = detectarColunasImportacao(rows);
      if (hIdx < 0) {
        showToast("Não achei uma linha de cabeçalho com Código e Quantidade na planilha.", "error");
        setImpLoad(false); return;
      }

      setColMapModal({headerRow:rows[hIdx]||[],rows,hIdx,col,percentCells,fileName:file.name,sheetName,budgetId:orc.id});
    } catch (e) {
      showToast("Não consegui ler a planilha: " + e.message, "error");
    }
    setImpLoad(false);
  };

  // Aplica o mapeamento de colunas confirmado (ou ajustado) pelo usuário e
  // monta a pré-visualização de importação (impModal).
  const confirmarMapeamentoImportacao = async () => {
    if (!colMapModal||impLoad) return;
    const {rows,hIdx,col,percentCells,bdiFormat,budgetId}=colMapModal;
    if (orc?.id!==budgetId||budgetIsImmutable(orc))return;
    if (col.codigo === undefined || col.descricao === undefined || col.qtd === undefined) {
      showToast("Selecione Código, Descrição e Quantidade para continuar.", "error");
      return;
    }
    const selectedColumns=Object.values(col).filter(value=>value!==undefined);
    if(new Set(selectedColumns).size!==selectedColumns.length){
      showToast('Selecione uma coluna diferente para cada campo.','error');return;
    }

    setImpLoad(true);
    try{
      const referenceIds=orc.referencias||[];
      let index=basePorCodigo;
      const warnings=new Set();
      if(referenceIds.length){
        const local=baseBusca.filter(item=>!referenceFonteOficial(item.fonte));
        const entries=new Map();
        for(const row of rows.slice(hIdx+1)){
          const codigo=normalizarCodigoRef(row[col.codigo]),fonte=String(row[col.fonte]??'').trim().toUpperCase();
          if(codigo&&(!fonte||referenceFonteOficial(fonte)))entries.set(`${fonte}|${codigo}`,{codigo,fonte});
        }
        const requested=[...entries.values()],resolved=[];
        for(let offset=0;offset<requested.length;offset+=25){
          const response=await resolverCodigosReferencia(referenceIds,requested.slice(offset,offset+25),{includeVariants:true});
          if(!response.ok)throw new Error(response.error||'Não foi possível consultar as referências vinculadas.');
          resolved.push(...(response.items||[]));
          if(response.warning)warnings.add(response.warning);
        }
        const unique=new Map(resolved.map(item=>[JSON.stringify([item.fonte,item.codigo,item.uf,item.dataBase,item.unidade,item.precoDes,item.precoNao,item.descricao]),item]));
        index=indexarReferenciasImportacao([...local,...unique.values()]);
      }
      const linhas=montarLinhasImportacao({rows,hIdx,col,basePorCodigo:index,precoDoItem,precoFoiSubstituido,orc,parseNumero:parseBR,percentCells,bdiFormat});
      if(!linhas.some(row=>row.kind==='item'))throw new Error('Nenhum serviço encontrado na planilha. Confira as colunas.');
      setColMapModal(null);
      setImpModal({linhas,mapping:colMapModal,bdi:Number(orc.bdi||0),referenceIds:[...referenceIds],desonerado:orc.desonerado,
        warnings:[...warnings],substituir:false,incluirPend:true});
    }catch(error){showToast(error.message,'error');}
    finally{setImpLoad(false);}
  };

  // Aplica a importacao: cria as etapas na ordem e pendura os itens nelas.
  const aplicarImportacao = async () => {
    if (!impModal || !orc || impSaving) return;
    const current=(dataAtualRef.current.orcamentos||[]).find(item=>item.id===orc.id)||orc;
    if(impModal.mapping.budgetId!==current.id||budgetIsImmutable(current)||Number(current.bdi||0)!==impModal.bdi||
      current.desonerado!==impModal.desonerado||JSON.stringify(current.referencias||[])!==JSON.stringify(impModal.referenceIds)){
      setImpModal(previous=>({...previous,error:'O orçamento mudou. Reabra a conferência antes de importar.'}));return;
    }
    const { linhas, substituir, incluirPend } = impModal;
    setImpSaving(true);
    try{
      const {etapas,itens,skipped}=applyBudgetImport(current,linhas,{replace:substituir,includePending:incluirPend,createId:uid});
      const saved=await salvarOrc({etapas,itens});
      if(!saved?.ok)throw Error(saved?.reason||'Não foi possível salvar. Confira a prévia e tente novamente.');
      setImpModal(null);
      showToast(`Importado: ${contar(itens.length,'linha','linhas')} no orçamento${skipped?` · ${contar(skipped,'pendência ignorada','pendências ignoradas')}`:''}.`);
    }catch(error){setImpModal(current=>current?{...current,error:error.message}:current);}finally{setImpSaving(false);}
  };

  //  Exportar XLSX no layout "Exportado"
  //  Reproduz o formato da planilha que o orcamentista usa fora do app:
  //  Codigo | Tipo | Item | Un. | Qtd. | Custo total | Status
  //  - Tipo: Nivel (etapa raiz), Subnivel (etapa filha), Composicao (item com
  //    codigo de tabela) ou Produto (item sem codigo, comprado direto).
  //  - Custo total: CUSTO DIRETO, sem BDI - e o que essa planilha transporta.
  //  - Status: herdado do status do orcamento, igual para todas as linhas.
  const exportXLSXExportado = async () => {
    await carregarXLSX();
    if (!orc || !calc) return;
    const itemCalcPorId=new Map(projectBudgetExport(orc).rows.map(item=>[item.id,item]));
    const aoa = [["Nível corrigido","Item","Fonte","Código","Descrição","Unidade","Quantidade","Custo unitário (sem BDI)","BDI (%)","Preço unitário (com BDI)","Preço total (R$)","Escopo"]];

    achatarArvore(calc.arvore).forEach(n => {
      if (n.tipo === "etapa") {
        aoa.push([n.nivel===1?"LOTE":`Nível ${n.nivel}`,n.codigo,"","",n.nome,"","","","","",n.total||0]);
      } else if (n.tipo === "titulo") {
        aoa.push(["Título",n.codigoItem,"","",n.descricao||"","","","","","",""]);
      } else {
        const calculado=itemCalcPorId.get(n.id)||{};
        aoa.push([
          "Serviço",
          n.codigoItem,
          n.fonte || orc.fonte || "",
          codigoParaExportar(n.codigo),
          n.descricao || "",
          n.unidade || "",
          Number(n.quantidade||0),
          Number(n.precoUnit||0),
          Number(calculado.bdi||0)/100,
          Number(calculado.precoUnitario||0),
          Number(calculado.total||0),
          budgetScopeExclusion(n)?'Fora do escopo':'',
        ]);
      }
    });

    aoa.push(["", "", "", "", `${totalLabel} do orçamento`, "", "", "", "", "", calc.total]);
    if(completion.warning)aoa.push(["", "", "", "", completion.warning]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    formatarColunasOrcamento(ws,aoa,0);
    ws["!cols"] = [{wch:15},{wch:11},{wch:10},{wch:13},{wch:62},{wch:9},{wch:12},{wch:18},{wch:9},{wch:18},{wch:17},{wch:18}];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Exportado");
    appendAbaComposicoes(wb);
    appendScopeSheet(wb);
    await XLSX.writeFile(wb, `exportado-${orc.nome.replace(/[^\w]/g,"-").toLowerCase()}.xlsx`);
    showToast("Planilha exportada no formato padrão.");
  };

  //  Exportar a curva ABC
  const exportXLSXCurvaABC = async () => {
    await carregarXLSX();
    if (!abc) return;
    const aoa = [
      [`Curva ABC - ${orc.nome}`],
      [`${orc.fonte} ${orc.uf} · ${orc.dataBase||"sem data-base"} · BDI ${orc.bdi}% · ${abcAgrupar?"itens agrupados por código":"itens sem agrupamento"}`],
      [],
      ["CLASSE","QTD. ITENS","% DOS ITENS","CUSTO DIRETO","% DO VALOR"],
      ...abc.resumo.map(r => [r.classe, r.qtd, r.pctItens/100, r.custoDireto, r.pctValor/100]),
      [],
      ["#","CLASSE","CÓDIGO","FONTE","DESCRIÇÃO","UNID.","QUANT.","P. UNIT.","CUSTO DIRETO","% ITEM","% ACUM."],
      ...abc.itens.map(i => [
        i.ordem, i.classe, codigoParaExportar(i.codigo), i.fonte, i.descricao, i.unidade,
        i.quantidade, i.precoUnit, i.custoDireto, i.pct/100, i.pctAcum/100,
      ]),
      [],
      ["", "", "", "", "TOTAL (CUSTO DIRETO)", "", "", "", abc.totalCD, 1, ""],
    ];
    if(completion.warning)aoa.push([completion.warning]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{wch:5},{wch:8},{wch:11},{wch:8},{wch:56},{wch:7},{wch:11},{wch:13},{wch:15},{wch:9},{wch:9}];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Curva ABC");
    appendScopeSheet(wb);
    await XLSX.writeFile(wb, `curva-abc-${orc.nome.replace(/[^\w]/g,"-").toLowerCase()}.xlsx`);
    showToast("Curva ABC exportada.");
  };

  //  Exportar PDF
  const exportPDF = () => {
    if (!orc || !calc) return;
    const exportacao=projectBudgetExport(orc);
    const itemCalcPorId=new Map(exportacao.rows.map(item=>[item.id,item]));
    const f2 = n => Number(n||0).toLocaleString("pt-BR",{minimumFractionDigits:2, maximumFractionDigits:2});
    // "2026-07" -> "07/2026": a data-base é lida por quem recebe o PDF.
    const dataBase=String(orc.dataBase||"").trim();
    const dataBaseLegivel = /^\d{4}-\d{2}$/.test(dataBase) ? dataBase.split("-").reverse().join("/") : dataBase;
    const versaoPDF = `V${orc.versionNumber||1}${budgetIsImmutable(orc)?" · Aprovada":""}`;
    // Cliente/local caíam em "-" quando o orçamento não os tinha - a obra já
    // sabe os dois. Empresa do cadastro (não o nome do sistema) no rodapé.
    const obraDoOrc = (data.obras || []).find(o => o.id === orc.obraId);
    const textoOu = (...valores) => valores.find(v => typeof v === "string" && v.trim())?.trim() || "-";
    const clientePDF = textoOu(orc.cliente, obraDoOrc?.cliente, obraDoOrc?.client);
    const localPDF = textoOu(orc.local, obraDoOrc?.address, obraDoOrc?.endereco);
    const empresaPDF = data.config?.companyName?.trim() || "Empresa não informada";
    // Texto dentro de <style> (rodapé de página via @page): entidades HTML não
    // são decodificadas ali, então tira só o que quebraria a string CSS.
    const textoCss = s => String(s || "").replace(/["\\<>{};\n\r]/g, " ");
    const resumoEtapas = achatarArvore(calc.arvore).filter(n => n.tipo === "etapa" && n.nivel === 1).map(n => {
      const pct = calc.total > 0 ? Number(n.total || 0) / calc.total * 100 : 0;
      return `<tr><td class="num">${n.codigo}</td><td>${escapeHtml(n.nome)}</td><td class="r">R$ ${f2(n.total)}</td><td class="r">${f2(pct)}%</td><td class="barra-h"><i style="width:${Math.min(100, pct).toFixed(2)}%"></i></td></tr>`;
    }).join("");

    // Hierarquia pelo fundo e pelo recuo (DESIGN.md: azul/roxo/verde/laranja
    // são estado ou informação, não enfeite de nível) - código sempre grafite.
    const linhas = achatarArvore(calc.arvore).map(n => {
      if (n.tipo === "etapa") {
        const recuoPx = (n.nivel - 1) * 14;
        const fs = Math.max(9.5 - (n.nivel - 1) * 0.4, 8);
        return `<tr class="etapa n${n.nivel}">
          <td class="num" style="font-weight:600">${n.codigo}</td>
          <td colspan="6" style="padding-left:${recuoPx}px;font-size:${fs}px;font-weight:${n.nivel===1?600:500}">${escapeHtml(n.nome)}</td>
          <td class="r" style="font-weight:600">${n.total > 0 ? f2(n.total) : ""}</td>
        </tr>`;
      }
      if (n.tipo === "titulo") {
        return `<tr class="titulo">
          <td>${n.codigoItem}</td>
          <td colspan="7">${escapeHtml(n.descricao || "")}</td>
        </tr>`;
      }
      const calculado=itemCalcPorId.get(n.id)||{};
      const exclusion=budgetScopeExclusion(n);
      return `<tr>
        <td class="num">${n.codigoItem}</td>
        <td class="num">${escapeHtml(n.codigo)}</td>
        <td>${escapeHtml(n.fonte)}</td>
        <td class="desc">${escapeHtml(n.descricao)}${exclusion?`<br><strong>Fora do escopo</strong> · ${escapeHtml(exclusion.motivo)} · ${escapeHtml(exclusion.autor)} · ${new Date(exclusion.data).toLocaleDateString('pt-BR',{timeZone:'America/Bahia'})}`:''}</td>
        <td class="c">${escapeHtml(n.unidade)}</td>
        <td class="r">${f2(n.quantidade)}</td>
        <td class="r">${f2(calculado.precoUnitario)}</td>
        <td class="r">${f2(calculado.total)}</td>
      </tr>`;
    }).join("");

    // Memória de cálculo do BDI - só sai se o BDI foi montado pela fórmula
    const p = orc.bdiParams;
    const sitPDF = situacaoBDI(Number(orc.bdi||0), orc.bdiTipo || "edificios");
    const blocoBDI = !p ? "" : `
<div class="bdi-box" data-budget-section="calculation">
  <p class="bdi-t">MEMÓRIA DE CÁLCULO DO BDI - Acórdão 2622/2013-TCU-Plenário</p>
  <p class="bdi-f">BDI = [ (1 + AC + S + R + G) × (1 + DF) × (1 + L) ÷ (1 − I) ] − 1</p>
  <table class="bdi-tb">
    <tr>
      <td><b>AC</b> Administração Central</td><td class="r">${f2(p.ac)}%</td>
      <td><b>S</b> Seguro</td><td class="r">${f2(p.seguro)}%</td>
      <td><b>R</b> Risco</td><td class="r">${f2(p.risco)}%</td>
    </tr>
    <tr>
      <td><b>G</b> Garantia</td><td class="r">${f2(p.garantia)}%</td>
      <td><b>DF</b> Desp. Financeiras</td><td class="r">${f2(p.df)}%</td>
      <td><b>L</b> Lucro</td><td class="r">${f2(p.lucro)}%</td>
    </tr>
    <tr class="trib">
      <td><b>I</b> PIS</td><td class="r">${f2(p.pis)}%</td>
      <td>COFINS</td><td class="r">${f2(p.cofins)}%</td>
      <td>ISS</td><td class="r">${f2(p.iss)}%</td>
    </tr>
    <tr class="trib">
      <td>CPRB${Number(p.cprb)>0?" (desoneração)":""}</td><td class="r">${f2(p.cprb)}%</td>
      <td colspan="3" class="r"><b> Tributos (I) = ${f2(Number(p.pis)+Number(p.cofins)+Number(p.iss)+Number(p.cprb))}%</b></td>
    </tr>
  </table>
  <div class="bdi-res">
    <span>BDI ADOTADO</span>
    <b>${f2(orc.bdi)}%</b>
  </div>
  <p class="bdi-sit ${sitPDF.st}">
    ${sitPDF.st==="dentro" ? "ok" : "!"} ${escapeHtml(sitPDF.msg)}
      Faixa para ${escapeHtml(sitPDF.faixa.l.toLowerCase())}: ${sitPDF.faixa.q1}% - ${sitPDF.faixa.q3}%
  </p>
</div>`;

    // Tipografia do relatório: Plex Sans no texto, Plex Mono nos
    // códigos e valores. @page A4 retrato + cabeçalho da tabela repetido em cada
    // folha; o botão fica numa barra própria (antes, fixo, cobria o nome do
    // orçamento no canto superior direito).
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Orçamento - ${escapeHtml(orc.nome)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
@page{size:A4 portrait;margin:12mm 10mm 14mm;@bottom-left{content:"${textoCss(orc.nome)} · ${textoCss(empresaPDF)}";font:7.5px "Nimbus Sans",Arial,sans-serif;color:#6f6f6f}@bottom-right{content:"Página " counter(page) " de " counter(pages);font:7.5px "Nimbus Sans",Arial,sans-serif;color:#6f6f6f}}
body{font-family:"Nimbus Sans",Arial,sans-serif;color:#161616;background:#fff;padding:22px;font-size:9.5px;letter-spacing:.1px}
.acoes{display:flex;justify-content:flex-end;margin:-8px 0 10px}
.btn:focus-visible{outline:2px solid #161616;outline-offset:2px}
.ph{display:flex;align-items:center;gap:14px;padding-bottom:12px;border-bottom:2px solid #161616;margin-bottom:14px}
.co p{font-size:9px;color:#525252;margin-top:2px}
.tag{font-size:15px;font-weight:400;text-align:right;flex:1}.tag small{display:block;font-size:8px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:#525252;margin-bottom:2px}
.sec{margin:14px 0 6px;padding-bottom:3px;border-bottom:1px solid #D6D6D6}
.resumo{margin-bottom:6px}.resumo td{border-bottom:1px solid #E0E0E0}.resumo .barra-h{width:22%}
.resumo td.barra-h i{display:block;height:6px;background:#161616;min-width:1px}
.assinaturas{display:grid;grid-template-columns:1fr 1fr;gap:18px 36px;margin-top:34px;break-inside:avoid}
.assinaturas div{display:flex;flex-direction:column;gap:2px}.assinaturas .linha{height:30px;border-bottom:1px solid #161616;margin-bottom:4px}
.assinaturas b{font-size:9.5px;font-weight:600}.assinaturas small{font-size:8.5px;color:#525252}
.local-data{grid-column:1/-1;font-size:9px;color:#393939}
.meta{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#F5F3EE;padding:10px 12px;margin-bottom:12px;border:1px solid #E0DAD0}
.meta div p:first-child{font-size:8px;font-weight:700;text-transform:uppercase;color:#777}
.meta div p:last-child{font-size:11px;font-weight:700;margin-top:1px}
table{width:100%;border-collapse:collapse}
th{background:#161616;color:#fff;padding:6px 5px;font-size:8px;text-transform:uppercase;text-align:left}
td{padding:4px 5px;border-bottom:1px solid #eee;font-size:9px;vertical-align:top}
td.r,th.r{text-align:right}td.c,th.c{text-align:center}
.planilha-detalhada{table-layout:fixed}
.planilha-detalhada :is(.num,.desc){white-space:normal;overflow-wrap:anywhere}
tr.etapa td{background:#F5F3EE;border-top:1px solid #C8C2B6;border-bottom:1px solid #E0DAD0}
tr.etapa.n1 td{background:#EFEBE2;border-top:2px solid #161616}
tr.etapa.n2 td{background:#F5F3EE}
tr.etapa.n3 td{background:#F9F7F2}
tr.etapa.n4 td,tr.etapa.n5 td{background:#FCFBF8}
tr.titulo td{background:#FAF9F6;font-weight:700;text-transform:uppercase;letter-spacing:.4px;font-size:9px;color:#3D3530;border-bottom:1px solid #E0DAD0}
tfoot td{padding:7px 5px;font-weight:600;font-size:11px;border-top:2px solid #161616}
tfoot tr.tot td{background:#161616;color:#fff;font-size:13px}
tfoot tr.m2 td{background:#F5F3EE;font-size:10px}
.bdi-box{border:1px solid #C8C2B6;background:#FAF9F6;padding:9px 11px;margin-bottom:12px}
.bdi-t{font-size:8.5px;font-weight:600;letter-spacing:.4px;color:#161616;margin-bottom:3px}
.bdi-f{font-size:8px;font-family:monospace;color:#6B6459;margin-bottom:6px}
.bdi-tb{width:100%;border-collapse:collapse;margin:0}
.bdi-tb td{padding:2.5px 5px;font-size:8.5px;border-bottom:1px solid #EFEBE2}
.bdi-tb td.r{text-align:right;font-weight:700}
.bdi-tb tr.trib td{background:#F5F3EE}
.bdi-res{display:flex;justify-content:space-between;align-items:center;margin-top:6px;padding-top:5px;border-top:2px solid #161616}
.bdi-res span{font-size:9px;font-weight:600;letter-spacing:.5px}
.bdi-res b{font-size:14px;font-weight:600;color:#161616;border-bottom:2px solid #D4AF37}
.bdi-sit{font-size:8px;margin-top:5px;padding:4px 6px}
.bdi-sit.dentro{background:#E8F2E9;color:#1E6B31}
.bdi-sit.acima,.bdi-sit.abaixo{background:#FBEAE9;color:#B71C1C}
.footer{margin-top:20px;text-align:center;font-size:8px;color:#6f6f6f;border-top:1px solid #D6D6D6;padding-top:8px}
.planilha-scroll-hint{display:none}
@media screen and (max-width:600px){
  .ph{flex-wrap:wrap}
  .tag{flex-basis:100%;text-align:left}
  .meta{grid-template-columns:repeat(2,minmax(0,1fr))}
  .planilha-scroll{overflow-x:auto}
  .planilha-scroll .planilha-detalhada{min-width:620px}
  .planilha-scroll .planilha-detalhada td.r{white-space:nowrap}
  .planilha-scroll-hint{display:block;margin-bottom:6px}
}
@media print{.acoes{display:none}body{padding:0}}
</style></head><body${budgetIsImmutable(orc)?" data-budget-preview-first":""}>
<div class="acoes"><button type="button" class="btn" data-budget-print-settings>Configurar PDF</button></div>
<div class="ph">
  <div class="logo">MARCELL</div>
  <div class="co">
    <h1>${escapeHtml(empresaPDF)}</h1>
    ${data.config.cnpj?`<p>CNPJ: ${escapeHtml(data.config.cnpj)}</p>`:""}
  </div>
  <div class="tag"><small>Planilha orçamentária</small>${escapeHtml(obraDoOrc?.name||"")}${obraDoOrc?.name?" · ":""}${escapeHtml(orc.nome)}</div>
</div>
${orc.descricao?`<p style="font-size:10px;color:#525252;margin:-5px 0 12px">${escapeHtml(orc.descricao)}</p>`:""}
<div class="meta">
  <div><p>Cliente</p><p>${escapeHtml(clientePDF)}</p></div>
  <div><p>Local</p><p>${escapeHtml(localPDF)}</p></div>
  <div><p>Base de preços</p><p>${escapeHtml(orc.fonte)} ${escapeHtml(orc.uf)} · ${escapeHtml(dataBaseLegivel||"Data-base não informada")}</p></div>
  <div><p>Versão do orçamento</p><p>${escapeHtml(versaoPDF)}</p></div>
  <div><p>Encargos</p><p>${orc.desonerado?"Desonerado":"Não desonerado"}</p></div>
  <div data-budget-section="bdi"><p>BDI aplicado</p><p>${f2(orc.bdi)}%</p></div>
  <div><p>Área</p><p>${orc.areaM2>0?f2(orc.areaM2)+" m²":"-"}</p></div>
  <div><p>Itens</p><p>${calc.qtdItens}</p></div>
  <div><p>Emissão</p><p>${new Date().toLocaleDateString("pt-BR")}</p></div>
</div>
${!dataBaseLegivel?'<p>Confira a data-base na versão de origem antes de usar este relatório.</p>':''}
${completion.warning?`<p><strong>${escapeHtml(completion.warning)}</strong></p>`:''}
${blocoBDI}
<h2 class="sec" data-budget-section="summary">Resumo por etapa</h2>
<table class="resumo" data-budget-section="summary">
  <thead><tr><th>Item</th><th>Etapa</th><th class="r" data-budget-neutral-label="Total">Total c/ BDI</th><th class="r">% do total</th><th class="barra-h"></th></tr></thead>
  <tbody>${resumoEtapas}</tbody>
  <tfoot><tr class="tot"><td colspan="2">${totalLabel}</td><td class="r">R$ ${f2(calc.total)}</td><td class="r">${calc.total>0?'100,00%':'0,00%'}</td><td></td></tr></tfoot>
</table>
<h2 class="sec" id="planilha-detalhada">Planilha detalhada</h2>
<p class="planilha-scroll-hint">Role a planilha na horizontal para ver todas as colunas.</p>
<div class="planilha-scroll" role="region" aria-labelledby="planilha-detalhada" tabindex="0">
<table class="planilha-detalhada">
  <colgroup>
    <col style="width:8%"><col style="width:13%"><col style="width:8%"><col style="width:36%">
    <col style="width:5%"><col style="width:8%"><col style="width:10%"><col style="width:12%">
  </colgroup>
  <thead><tr>
    <th>Item</th><th>Código</th><th>Fonte</th><th>Discriminação dos serviços</th>
    <th class="c">Un.</th><th class="r">Quant.</th><th class="r" data-budget-neutral-label="Preço unitário">P. Unit. c/ BDI</th><th class="r">Total</th>
  </tr></thead>
  <tbody>${linhas}</tbody>
  <tfoot>
    <tr><td colspan="7">CUSTO DIRETO (sem BDI)</td><td class="r">R$ ${f2(calc.custoDireto)}</td></tr>
    <tr data-budget-section="bdi"><td colspan="7">BDI (${f2(orc.bdi)}%)</td><td class="r">R$ ${f2(calc.valorBDI)}</td></tr>
    <tr class="tot"><td colspan="7">${totalLabel} do orçamento</td><td class="r">R$ ${f2(calc.total)}</td></tr>
    ${orc.areaM2>0?`<tr class="m2" data-budget-section="areaCost"><td colspan="7">CUSTO POR METRO QUADRADO</td><td class="r">R$ ${f2(calc.porM2)}/m²</td></tr>`:""}
  </tfoot>
</table>
</div>
<section class="assinaturas" data-budget-section="signatures">
  <div><span class="linha"></span><b>Responsável técnico</b><small>Nome · CREA/CAU nº</small></div>
  <div><span class="linha"></span><b>Contratante</b><small>${escapeHtml(clientePDF!=="-"?clientePDF:"Nome · CPF/CNPJ")}</small></div>
  <p class="local-data">Local e data: ____________________________, ____/____/________</p>
</section>
<div class="footer">${escapeHtml(empresaPDF)} · ${escapeHtml(versaoPDF)} · gerado em ${new Date().toLocaleString("pt-BR")}</div>
</body></html>`;
    openReportPreview(html, { adjustableTables: "budget", printPreferenceScope });
  };

  // Exportações da tabela de Sapatas (Memória de Cálculo - Fundação) - pedido
  // do usuário após a crítica Impeccable: a tabela tem 23 colunas de dado
  // real e não cabe legível numa tela nem numa folha A4 retrato, então em
  // vez de forçar isso no navegador, oferece as duas saídas que o resto do
  // orçamento já usa (Excel completo, PDF/impressão).
  const CABECALHO_SAPATAS = ["TIPO (PILARES)","QTD PEÇAS","LARG.(m)","COMPR.(m)","ALT.BASE(m)","ALT.TRONCO(m)",
    "FOLGA ESCAV.(m)","ESCAV. PROF.(m)","VOL. ESCAVAÇÃO(m³)","CONC.MAGRO(m²)","FÔRMAS(m²)",
    "CONCR.BASE(m³)","CONCR.TRONCO(m³)","CONCR.SAPATA(m³)","REATERRO(m³)",
    "ARM.X BITOLA","ARM.X QTD","ARM.X COMPR.(m)","ARM.Y BITOLA","ARM.Y QTD","ARM.Y COMPR.(m)","PESO AÇO(kg)"];
  const linhaSapataParaExportar = ({ tipo, calc }) => [
    tipo.tipo, tipo.qtd, tipo.largura, tipo.comprimento, tipo.alturaBase, tipo.alturaTronco,
    tipo.folgaEscavacao, tipo.profundidadeEscavacao, calc.volumeEscavacaoTotal, calc.areaConcretoMagroTotal, calc.formaAreaTotal,
    calc.volumeBaseTotal, calc.volumeTroncoTotal, calc.volumeSapataTotal, calc.reaterroTotal,
    `∅${tipo.armaduraX.bitola}`, tipo.armaduraX.quantidade, tipo.armaduraX.comprimento,
    `∅${tipo.armaduraY.bitola}`, tipo.armaduraY.quantidade, tipo.armaduraY.comprimento, calc.pesoAcoTotal,
  ];
  const notasExportacaoSapatas=()=>sapatasFundacao.flatMap(s=>[
    ...(s.geometriaPendente?[`${s.tipo}: GEOMETRIA PENDENTE; concreto, fôrma e reaterro não são quantitativos finais. Alturas do projeto: ${s.alturasProjetoCm} cm.`]:[]),
    ...(s.volumeConferidoM3!=null&&s.volumeConferidoM3!==""?[`${s.tipo}: concreto conferido diretamente por peça; colunas base/tronco não decompõem esse volume.`]:[]),
    ...(s.armadurasSuperiores||[]).map((a,i)=>`${s.tipo}: armadura superior ${i===0?"X":"Y"}: ${a.quantidade} barras Ø${a.bitola}, comprimento médio ${a.comprimento} m; incluída no peso total.`),
  ]);
  const exportXLSXSapatas = async () => {
    if (!resumoSapatasFundacao.linhas.length) { showToast("Cadastre ao menos um tipo de sapata antes de exportar.","warn"); return; }
    await carregarXLSX();
    const t = resumoSapatasFundacao.totais;
    const aoa = [
      [`Memória de Cálculo - Fundação (Sapatas) - ${orc.nome}`],
      [],
      ...notasExportacaoSapatas().map(n=>[n]),
      [],
      CABECALHO_SAPATAS,
      ...resumoSapatasFundacao.linhas.map(linhaSapataParaExportar),
      [],
      ["TOTAIS","","","","","","","",t.volumeEscavacao,t.areaConcretoMagro,t.formaArea,t.volumeBase,t.volumeTronco,t.volumeSapata,t.reaterro,"","","","","","",t.pesoAco],
      [],
      ["RESUMO DE AÇO POR BITOLA (já com 10% de perda)"],
      ["BITOLA","PESO (kg)"],
      ...resumoSapatasFundacao.acoPorBitola.map(l=>[`∅${l.bitola}`,l.kg]),
      ["TOTAL",t.pesoAco],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = CABECALHO_SAPATAS.map(()=>({wch:13}));
    ws["!cols"][0] = {wch:32};
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sapatas");
    await XLSX.writeFile(wb, `memoria-calculo-sapatas-${orc.nome.replace(/[^\w]/g,"-").toLowerCase()}.xlsx`);
    showToast("Tabela de sapatas exportada em Excel.");
  };

  const exportPDFSapatas = () => {
    if (!resumoSapatasFundacao.linhas.length) { showToast("Cadastre ao menos um tipo de sapata antes de exportar.","warn"); return; }
    const t = resumoSapatasFundacao.totais;
    const f3 = n => Number(n||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
    const linhasHtml = resumoSapatasFundacao.linhas.map(({tipo,calc})=>`<tr${calc.escavacaoInsuficiente?" class=\"alerta\"":""}>
      <td class="desc">${escapeHtml(tipo.tipo||"-")}</td><td class="r">${tipo.qtd}</td>
      <td class="r">${f3(tipo.largura)}</td><td class="r">${f3(tipo.comprimento)}</td><td class="r">${f3(tipo.alturaBase)}</td><td class="r">${f3(tipo.alturaTronco)}</td>
      <td class="r">${f3(tipo.folgaEscavacao)}</td><td class="r">${f3(tipo.profundidadeEscavacao)}</td>
      <td class="r">${calc.escavacaoInsuficiente?"⚠ ":""}${f3(calc.volumeEscavacaoTotal)}</td><td class="r">${f3(calc.areaConcretoMagroTotal)}</td><td class="r">${f3(calc.formaAreaTotal)}</td>
      <td class="r">${f3(calc.volumeBaseTotal)}</td><td class="r">${f3(calc.volumeTroncoTotal)}</td><td class="r">${f3(calc.volumeSapataTotal)}</td><td class="r">${f3(calc.reaterroTotal)}</td>
      <td class="c">∅${tipo.armaduraX.bitola}</td><td class="r">${tipo.armaduraX.quantidade}</td><td class="r">${tipo.armaduraX.comprimento?f3(tipo.armaduraX.comprimento):"-"}</td>
      <td class="c">∅${tipo.armaduraY.bitola}</td><td class="r">${tipo.armaduraY.quantidade}</td><td class="r">${tipo.armaduraY.comprimento?f3(tipo.armaduraY.comprimento):"-"}</td>
      <td class="r"><b>${f3(calc.pesoAcoTotal)}</b></td>
    </tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Memória de Cálculo - Sapatas - ${escapeHtml(orc.nome)}</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
*{box-sizing:border-box;margin:0;padding:0}
@page{size:A4 landscape;margin:9mm 9mm 12mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font:7px "IBM Plex Mono",monospace;color:#6f6f6f}}
body{font-family:"Nimbus Sans",Arial,sans-serif;color:#161616;background:#fff;padding:14px;font-size:7.5px}
.acoes{display:flex;justify-content:flex-end;margin-bottom:8px}
.btn{background:#D4AF37;color:#161616;border:0;padding:9px 16px;font:600 12px "Nimbus Sans",Arial,sans-serif;cursor:pointer}
.btn:focus-visible{outline:2px solid #161616;outline-offset:2px}
td.r,tfoot td{font-family:"IBM Plex Mono",monospace;font-variant-numeric:tabular-nums}
thead{display:table-header-group}tr{break-inside:avoid}
h1{font-size:14px;font-weight:600;margin-bottom:2px}
.sub{font-size:9px;color:#666;margin-bottom:10px}
table{width:100%;border-collapse:collapse}
th{background:#121212;color:#fff;padding:4px 3px;font-size:6.8px;text-transform:uppercase;text-align:left;white-space:nowrap}
td{padding:3px;border-bottom:1px solid #eee;font-size:7.5px;white-space:nowrap}
td.desc{white-space:normal;max-width:150px}
td.r,th.r{text-align:right}td.c,th.c{text-align:center}
tr.alerta td{background:#FBEAE9;color:#B71C1C}
tfoot td{padding:5px 3px;font-weight:900;font-size:8px;border-top:2px solid #121212}
.aco{margin-top:14px;max-width:260px}
.aco th,.aco td{font-size:8px}
.footer{margin-top:14px;text-align:center;font-size:7px;color:#aaa;border-top:1px solid #eee;padding-top:6px}
@media print{.acoes{display:none}body{padding:0}}
</style></head><body>
<div class="acoes"><button class="btn" onclick="window.print()">Imprimir / salvar PDF</button></div>
<h1>Memória de Cálculo - Fundação (Sapatas)</h1>
${notasExportacaoSapatas().map(n=>`<p>${escapeHtml(n)}</p>`).join("")}
<p class="sub">${escapeHtml(orc.nome)} · Emissão ${new Date().toLocaleDateString("pt-BR")} · Painel de referência - não altera as linhas do orçamento</p>
<table>
  <thead><tr>${CABECALHO_SAPATAS.map(h=>`<th class="${/\(m|QTD|PEÇAS/.test(h)?"r":""}">${escapeHtml(h)}</th>`).join("")}</tr></thead>
  <tbody>${linhasHtml}</tbody>
  <tfoot><tr>
    <td colspan="8">TOTAIS</td>
    <td class="r">${f3(t.volumeEscavacao)}</td><td class="r">${f3(t.areaConcretoMagro)}</td><td class="r">${f3(t.formaArea)}</td>
    <td class="r">${f3(t.volumeBase)}</td><td class="r">${f3(t.volumeTronco)}</td><td class="r">${f3(t.volumeSapata)}</td><td class="r">${f3(t.reaterro)}</td>
    <td colspan="6"></td><td class="r">${f3(t.pesoAco)}</td>
  </tr></tfoot>
</table>
<table class="aco">
  <thead><tr><th>RESUMO DE AÇO POR BITOLA</th><th class="r">PESO (kg)</th></tr></thead>
  <tbody>${resumoSapatasFundacao.acoPorBitola.map(l=>`<tr><td>∅${l.bitola}mm</td><td class="r">${f3(l.kg)}</td></tr>`).join("")}
  <tr><td><b>TOTAL</b></td><td class="r"><b>${f3(t.pesoAco)}</b></td></tr></tbody>
</table>
<div class="footer">${escapeHtml(data.config?.companyName||"MARCELL")} · gerado em ${new Date().toLocaleString("pt-BR")}</div>
</body></html>`;
    openReportPreview(html);
  };

  //  VIEW: LISTA
  if (view === "lista" || !orc || !calc) {
    const novoOrcamento=<Btn onClick={()=>{setForm(budgetWorkDefaults({...emptyOrc,obraId:""},obraIdFixo,data.obras||[]));setNovoModal(true);}}><Ic n="plus"/> Novo orçamento</Btn>;
    const copiarDeObra=obrasParaCopia.some(o=>o.id!==obraIdFixo)&&<Btn v="ghost" onClick={()=>{setForm({...emptyOrc,obraId:obraIdFixo});setCopiarModal({obraOrigemId:"",orcOrigemId:"",repetirQuantidades:true});}}><Ic n="copy"/> Copiar de outra obra</Btn>;
    const vazio=orcamentos.length===0;
    return (
      <div className="anim budget-workspace" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
        <PageHeader headingLevel={obraIdFixo?2:1} className="workspace-header"
          title="Orçamentos"
          description="Planilha orçamentária com BDI e exportação."
          primaryAction={vazio?undefined:novoOrcamento}
          secondaryActions={<>
            <Btn v="ghost" title="Como funciona esta tela" ariaLabel="Guia do orçamento" onClick={()=>setAjudaModal(true)}><Ic n="info"/> Guia do orçamento</Btn>
            {!vazio&&copiarDeObra}
          </>}
        />

        {undoOrc && (
          <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 5%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 33%, transparent)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)"}}>
            <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>Orçamento "{undoOrc.orc?.nome}" removido.</p>
            <Btn size="sm" v="ghost" onClick={desfazerDelOrc}><Ic n="refresh" s={13}/> Desfazer</Btn>
          </div>
        )}

        {ajudaModal && (
          <Modal title="Como funciona o Orçamento" onClose={()=>setAjudaModal(false)} wide>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",lineHeight:"var(--arcd-line-height-normal)"}}>
              <div>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-half)"}}>Bases de preços</p>
                <p>Vincule uma base <b>SINAPI</b> ou <b>ORSE</b> (ou as duas) ao orçamento para pesquisar composições e insumos por código ou descrição. Sem base vinculada, só é possível lançar itens avulsos ou favoritos já salvos.</p>
              </div>
              <div>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-half)"}}>BDI</p>
                <p>O selo colorido ao lado do BDI mostra se o percentual está dentro da faixa auditável do TCU (Acórdão 2622/2013) para o tipo de obra escolhido. Fora da faixa não bloqueia o orçamento, mas fica sinalizado para justificar em auditoria.</p>
              </div>
              <div>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-half)"}}>Versão e baseline</p>
                <p>Um orçamento <b>aprovado</b> fica bloqueado para edição - crie uma <b>revisão</b> para alterar valores depois disso. A <b>baseline</b> é a versão que planejamento, medições e comparativos usam como referência da obra; sem baseline definida, essas telas não têm o que comparar.</p>
              </div>
              <div>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-half)"}}>Copiar de outra obra</p>
                <p>Traz a estrutura de etapas, itens e (se existir) o cronograma de um orçamento de outra obra. Você escolhe se as quantidades vêm repetidas (útil para obras quase idênticas) ou zeradas (a estrutura e o preço de referência vêm, você lança a medida real desta obra). As datas do cronograma copiado são deslocadas para começar hoje.</p>
              </div>
              <Btn v="ghost" onClick={()=>setAjudaModal(false)} full>Fechar</Btn>
            </div>
          </Modal>
        )}

        {obraIdFixo&&!getActiveBudgetBaseline(data,obraIdFixo,"controle").budget&&orcamentos.length>0&&(
          <div style={{background:"color-mix(in srgb, var(--arcd-warning-text) 5%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 40%, transparent)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",lineHeight:"var(--arcd-line-height-normal)"}}>
            <b style={{color:"var(--arcd-warning-text)"}}>Baseline ainda não definida.</b> Abra a versão correta e use <b>“Aprovar e adotar baseline”</b>. Enquanto isso, planejamento, medições, qualidade e comparativos não usarão nenhum orçamento desta obra.
          </div>
        )}

        {vazio && <EmptyState title="Nenhum orçamento criado" description="Comece um orçamento com as bases SINAPI ou ORSE, ou aproveite a planilha de outra obra."
          action={<div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:"var(--arcd-space-2)"}}>{novoOrcamento}{copiarDeObra}</div>}/>}

        {gruposOrcamento.map(grupo => <section key={grupo.id} className="budget-list-group" aria-label={grupo.titulo||"Orçamentos"}>
          {grupo.titulo&&<h2 className="budget-list-group__title">{grupo.titulo}</h2>}
          {grupo.vazio&&!grupo.itens.length&&<p className="budget-list-group__empty">{grupo.vazio}</p>}
          {grupo.itens.map(o => {
          const c = calcOrcamento(o);
          const obraNome = data.obras.find(x=>x.id===o.obraId)?.name;
          const ehBaseline=(data.budgetBaselines||[]).some(b=>b.ativo!==false&&b.tipo==="controle"&&b.budgetId===o.id);
          const bloqueado=budgetIsImmutable(o);
          return (
            <div key={o.id} style={{background:"var(--arcd-surface-page)",border:"1.5px solid var(--arcd-border-default)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-strong)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3)",boxShadow:`0 1px 4px ${C.shadow}`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{o.nome}</p>
                  {o.descricao && <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>{o.descricao}</p>}
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                    {[o.cliente,obraNome,`${o.fonte} ${o.uf}`,/^\d{4}-\d{2}/.test(o.dataBase||"")?fmtMesAno(`${o.dataBase.slice(0,7)}-01`):o.dataBase,`BDI ${fmtPct(o.bdi)}`].filter(Boolean).join(" · ")}
                  </p>
                  <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap",marginTop:"var(--arcd-space-1)"}}>{ehBaseline&&<Badge>Baseline ativa</Badge>}<Badge>V{o.versionNumber||1} · {bloqueado?"Aprovada":"Rascunho"}</Badge></div>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                    {contar(c.qtdItens,"item","itens")}{o.areaM2>0 && ` · ${o.areaM2} m² · ${fmt(c.porM2)}/m²`}
                  </p>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <p style={{fontFamily:"var(--arcd-font-sans)",fontVariantNumeric:"tabular-nums",fontSize:"var(--arcd-type-section-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{fmt(c.total)}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>com BDI</p>
                </div>
              </div>
              {/* Uma ação principal (Abrir). Aprovar baseline é irreversível: botão secundário e confirmação.
                  Excluir fica afastado, na ponta, para não ser clicado no lugar de Abrir. */}
              <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",flexWrap:"wrap"}}>
                <Btn size="sm" v="secondary" onClick={()=>{setSelOrc(o.id);setView("editor");}}>Abrir</Btn>
                {/* Aprovar baseline (fica imutável) e excluir moram no menu "⋯": decisões raras e de risco, longe de Abrir. */}
                {((ehAdmin && o.obraId && !ehBaseline) || !bloqueado) && <RecordMore label="Mais ações do orçamento" className="record-more--end">
                  {ehAdmin && o.obraId && !ehBaseline && <Btn size="sm" v="secondary" onClick={()=>aprovarEAdotarBaseline(o.id)}><Ic n="lock"/> {bloqueado ? "Adotar como baseline…" : "Aprovar baseline…"}</Btn>}
                  {!bloqueado&&<Btn size="sm" v="danger" title="Excluir orçamento" ariaLabel="Excluir orçamento" onClick={()=>delOrc(o.id)}><Ic n="trash"/> Excluir orçamento</Btn>}
                </RecordMore>}
              </div>
            </div>
          );
          })}
        </section>)}

        {/* Modal novo orçamento */}
        {novoModal && (
          <Modal title="Novo orçamento" onClose={()=>setNovoModal(false)} footer={<>
            <Btn v="ghost" onClick={()=>setNovoModal(false)}>Cancelar</Btn>
            <Btn onClick={criarOrc}><Ic n="check"/> Criar</Btn>
          </>}>
            <div className="mrc-dialog-fields">
              <Inp label="Nome do orçamento *" value={form.nome} onChange={F("nome")} placeholder="Ex.: Residência Terras Alpha - CA1-13"/>
              <Inp label="Descrição" value={form.descricao} onChange={F("descricao")} placeholder="Resumo, escopo ou observações do orçamento"/>
              {obraIdFixo
                ? <Inp label="Obra" value={data.obras.find(o=>o.id===obraIdFixo)?.name||"Obra atual"} onChange={()=>{}} disabled/>
                : <Sel label="Vincular a uma obra (opcional)" value={form.obraId} onChange={selectWork}
                    options={[{v:"",l:"- Nenhuma -"}, ...data.obras.map(o=>({v:o.id,l:o.name}))]}/>
              }
              <div className="mrc-dialog-fields__row">
                <Inp label="Cliente" value={form.cliente} onChange={F("cliente")} placeholder="Nome do contratante"/>
                <Inp label="Área construída (m²)" type="number" value={form.areaM2} onChange={F("areaM2")} placeholder="Ex.: 388"/>
              </div>
              <Inp label="Local / Endereço" value={form.local} onChange={F("local")} placeholder="Ex.: Caruaru/PE"/>
              <div style={{height:1,background:"var(--arcd-border-default)",margin:"var(--arcd-space-half) var(--arcd-space-0)"}}/>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Base de preços</p>
              <div className="mrc-dialog-fields__row">
                <Sel label="Fonte" value={form.fonte} onChange={F("fonte")} options={[
                  {v:"SINAPI",l:"SINAPI"},{v:"ORSE",l:"ORSE"},{v:"MISTO",l:"Misto (SINAPI + ORSE)"},
                ]}/>
                <Inp label="UF" value={form.uf} onChange={F("uf")} placeholder="PE"/>
                <Inp label="Data-base" value={form.dataBase} onChange={F("dataBase")} placeholder="Ex.: mai/2026"/>
                <Inp label="BDI (%)" type="number" value={form.bdi} onChange={F("bdi")} placeholder="23.25"/>
              </div>
              <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:form.desonerado?"color-mix(in srgb, var(--arcd-success-text) 3%, transparent)":"var(--arcd-surface-muted)",borderRadius:"var(--arcd-radius-control)",border:`1.5px solid ${form.desonerado?"var(--arcd-success-text)"+"55":"var(--arcd-border-default)"}`}}>
                <ChoiceControl type="checkbox" checked={form.desonerado!==false} onChange={e=>F("desonerado")(e.target.checked)}/>
                <div>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:form.desonerado?"var(--arcd-success-text)":"var(--arcd-text-primary)"}}>Encargos desonerados</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Desmarque para usar a tabela não desonerada</p>
                </div>
              </label>
            </div>
          </Modal>
        )}

        {/* Modal copiar orçamento (e cronograma) de outra obra */}
        {copiarModal && (() => {
          const obraDestinoId = obraIdFixo || form.obraId;
          const orcsDaOrigem = orcamentosParaCopia.filter(o => o.obraId === copiarModal.obraOrigemId);
          const planoOrigemTemTarefas = !!planosParaCopia.find(p => p.obraId === copiarModal.obraOrigemId)?.tarefas?.length;
          return (
            <Modal title="Copiar de outra obra" onClose={()=>setCopiarModal(null)} wide footer={<>
              <Btn v="ghost" onClick={()=>setCopiarModal(null)}>Cancelar</Btn>
              <Btn onClick={confirmarCopiaDeObra} disabled={!copiarModal.orcOrigemId||!obraDestinoId}><Ic n="copy"/> Copiar</Btn>
            </>}>
              <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
                <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
                  Cria um orçamento novo nesta obra a partir das etapas e itens de um orçamento já existente em outra obra. Se a obra de origem já tiver um cronograma montado, ele também é copiado - com datas deslocadas para começar hoje.
                </p>
                {!obraIdFixo && (
                  <Sel label="Obra de destino *" value={form.obraId} onChange={F("obraId")}
                       options={[{v:"",l:"- Selecione -"}, ...obrasParaCopia.map(o=>({v:o.id,l:o.name}))]}/>
                )}
                <Sel label="Obra de origem *" value={copiarModal.obraOrigemId}
                     onChange={v=>setCopiarModal({ obraOrigemId:v, orcOrigemId:"" })}
                     options={[{v:"",l:"- Selecione -"}, ...obrasParaCopia.filter(o=>o.id!==obraDestinoId).map(o=>({v:o.id,l:o.name}))]}/>
                {copiarModal.obraOrigemId && (
                  orcsDaOrigem.length
                    ? <Sel label="Orçamento de origem *" value={copiarModal.orcOrigemId}
                           onChange={v=>setCopiarModal(m=>({...m,orcOrigemId:v}))}
                           options={[{v:"",l:"- Selecione -"}, ...orcsDaOrigem.map(o=>({v:o.id,l:`${o.nome} · V${o.versionNumber||1}`}))]}/>
                    : <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)"}}>Esta obra ainda não tem nenhum orçamento.</p>
                )}
                {copiarModal.orcOrigemId && (
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
                    {planoOrigemTemTarefas
                      ? "Esta origem tem um cronograma montado - será copiado junto, com as datas deslocadas para começar hoje."
                      : "Esta origem ainda não tem cronograma montado - só o orçamento será copiado."}
                  </p>
                )}
                {copiarModal.orcOrigemId && (
                  <label style={{display:"flex",alignItems:"flex-start",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",
                          background: copiarModal.repetirQuantidades ? "color-mix(in srgb, var(--arcd-action-primary) 6%, transparent)" : "var(--arcd-surface-muted)",
                          border:`1.5px solid ${copiarModal.repetirQuantidades ? "var(--arcd-action-primary)" : "var(--arcd-border-default)"}`,borderRadius:"var(--arcd-radius-control)"}}>
                    <ChoiceControl type="checkbox" checked={copiarModal.repetirQuantidades}
                        onChange={e=>setCopiarModal(m=>({...m,repetirQuantidades:e.target.checked}))}/>
                    <div>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:copiarModal.repetirQuantidades?"var(--arcd-action-primary)":"var(--arcd-text-primary)"}}>Repetir as quantidades da obra de origem</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>Desmarcado, os itens entram com quantidade zerada - a estrutura e o preço unitário de referência vêm, mas você lança a medida real desta obra.</p>
                    </div>
                  </label>
                )}
                <Inp label="Nome do novo orçamento" value={form.nome} onChange={F("nome")}
                     placeholder={copiarModal.orcOrigemId ? `Cópia de ${orcamentosParaCopia.find(o=>o.id===copiarModal.orcOrigemId)?.nome||""}` : ""}/>
              </div>
            </Modal>
          );
        })()}

        <ConfirmDialog open={!!confirmDelOrc} onOpenChange={aberto=>!aberto&&setConfirmDelOrc(null)}
          title="Remover orçamento" tone="danger" confirmLabel="Remover"
          description={`Remover "${confirmDelOrc?.nome}"? Você pode desfazer logo em seguida, mas a opção some depois de alguns segundos.`}
          onConfirm={()=>executarDelOrc(confirmDelOrc.id)}/>
      </div>
    );
  }

  // Menu "⋯" de uma linha, etapa ou do orçamento. Função comum (não componente)
  // pelo mesmo motivo de renderEtapa: identidade estável entre renders. O menu
  // fecha ao clicar fora (película) ou com Esc, e só um fica aberto por vez.
  const renderMenu = (id, rotulo, itens) => {
    const aberto = menuAberto === id;
    const restoreTrigger = () => document.getElementById(`budget-menu-${id}`)?.focus({preventScroll:true});
    return (
      <div className="budget-menu-wrap" onKeyDown={event=>{
        if (!aberto || event.key !== "Escape") return;
        event.preventDefault();
        restoreTrigger();
        setMenuAberto("");
      }}>
        <StandardButton id={`budget-menu-${id}`} variant="secondary" type="button" size="icon" className="budget-more" aria-haspopup="menu" aria-expanded={aberto}
          aria-label={rotulo} title={rotulo} onClick={()=>setMenuAberto(aberto?"":id)}><IconeMais/></StandardButton>
        {aberto && <>
          <div className="budget-menu-scrim" onClick={()=>setMenuAberto("")}/>
          <div className="budget-menu" role="menu">
            {itens.filter(Boolean).map(item=>(
              <StandardButton variant="secondary" key={item.rotulo} type="button" role="menuitem" disabled={item.desabilitado}
                className={item.perigo?"is-danger":undefined}
                onClick={()=>{
                  restoreTrigger();
                  setMenuAberto("");
                  item.acao();
                }}>{item.rotulo}</StandardButton>
            ))}
          </div>
        </>}
      </div>
    );
  };

  const renderPlanilha = () => {
        // Render recursivo. Cada nível recua o cabeçalho da etapa e clareia o
        // fundo; as linhas de todas as etapas compartilham a mesma grade.

        // Funcao de render, NAO componente. Declarar um componente dentro do
        // corpo do render cria um tipo novo a cada passagem: o React joga fora
        // toda a arvore de etapas e monta outra do zero. Era isso que zerava a
        // altura da pagina - e o navegador, sem conteudo abaixo, jogava o
        // scroll para o topo a cada tecla. Como funcao comum, o React reconhece
        // os mesmos elementos, atualiza so o que mudou e o scroll fica parado.
        // Colunas da planilha: a mesma grade serve ao cabeçalho fixo e a todas
        // as linhas, então ficam num lugar só. Alça, nº, fonte, descrição e
        // quantidade são fixas; as demais entram conforme colsOrc.
        const verUnitBdi = colsOrc.unitBdi ?? true;
        const gc = ["16px","48px","72px"];
        if (colsOrc.codigo)    gc.push("76px");
        gc.push("minmax(160px,1fr)");
        if (colsOrc.unidade)   gc.push("36px");
        gc.push("64px");
        if (colsOrc.custoUnit) gc.push("84px");
        if (colsOrc.bdi)       gc.push("48px");
        if (verUnitBdi)        gc.push("88px");
        if (colsOrc.total)     gc.push("108px");
        gc.push("28px");                           // menu de ações da linha

        const consulta = buscaPlanilha.budgetId === orc.id ? buscaPlanilha.texto : "";
        const termos = semAcento(consulta).trim().split(/\s+/).filter(Boolean);
        const pesquisando = termos.length > 0;
        const itensEncontrados = new Set();
        const etapasEncontradas = new Set();
        if (pesquisando) {
          const localizar = no => {
            for (const item of no.itens) {
              const texto = semAcento([item.codigo, item.codigoItem, item.descricao].join(" "));
              if (item.tipo !== "titulo" && termos.every(termo => texto.includes(termo))) itensEncontrados.add(item.id);
            }
            no.sub.forEach(localizar);
            if (no.itens.some(item => itensEncontrados.has(item.id)) || no.sub.some(sub => etapasEncontradas.has(sub.id))) {
              etapasEncontradas.add(no.id);
            }
          };
          calc.arvore.forEach(localizar);
        }

        const renderEtapa = (no) => {
          if (pesquisando && !etapasEncontradas.has(no.id)) return null;
          const podeSub = no.nivel < MAX_NIVEL;
          const recuo = (no.nivel - 1) * 14;
          const recolhida = !pesquisando && !!etapasFechadas[no.id];

          return (
            <div key={no.id} id={`budget-stage-${no.id}`}>
              {/* Cabeçalho da etapa: faixa da planilha, hierarquia por recuo e fundo */}
              <div className={`budget-stage__head ${no.nivel === 1 ? "is-n1" : "is-n2"}`}
                onDragOver={e=>{if(draggedStage){e.preventDefault();e.stopPropagation();setStageDrop(no.id);}}}
                onDrop={e=>{if(!draggedStage)return;e.preventDefault();e.stopPropagation();
                  try{
                    const source=orc.etapas.find(s=>s.id===draggedStage);
                    if((source?.parentId || '')!==(no.parentId || ''))throw new Error('Arraste entre etapas do mesmo nível. Para trocar a etapa superior, use Editar.');
                    const position=orc.etapas.filter(s=>(s.parentId || '')===(no.parentId || '')).findIndex(s=>s.id===no.id)+1;
                    salvarOrc({etapas:reorderBudgetStage(orc.etapas,draggedStage,position)});
                  }catch(error){showToast(error.message,'warn');}
                  setDraggedStage(null);setStageDrop(null);
                }} style={{
                  outline:stageDrop===no.id?"2px solid var(--arcd-info-text)":undefined,
                  outlineOffset:-2,
                  paddingLeft: 8 + recuo,
                }}>
                <StandardButton variant="secondary" draggable={!budgetIsImmutable(orc)} aria-label={`Arrastar etapa ${no.codigo}`} title="Arraste para reordenar etapas"
                  onDragStart={e=>{e.stopPropagation();setDraggedStage(no.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',no.id);}}
                  onDragEnd={()=>{setDraggedStage(null);setStageDrop(null);}} className="budget-drag-handle"><IconeAlca/></StandardButton>
                <RecordAction type="button" className="budget-stage__fold" onClick={()=>setEtapasFechadas(f=>({...f,[no.id]:!f[no.id]}))}
                  title={recolhida?"Expandir nível":"Recolher nível"} aria-label={`${recolhida?"Expandir":"Recolher"} etapa ${no.codigo}`}
                  disabled={pesquisando} aria-expanded={!recolhida}><IconeSeta aberta={!recolhida}/></RecordAction>
                <span className="budget-stage__name" title={no.nome}>
                  <span className="budget-stage__code">{no.codigo}</span>
                  {no.nome}{no.pavimentoId && no.nivelM!=null && <span className="budget-stage__meta">Nível {fmtNum(no.nivelM)} m</span>}
                  {(no.itens.length > 0 || no.sub.length > 0) && (
                    <span className="budget-stage__meta">
                      {[no.sub.length > 0 && contar(no.sub.length,"subnível","subníveis"), no.itens.length > 0 && contar(no.itens.length,"item","itens")].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                {no.total > 0 && <span className="budget-stage__share" title={`${fmtPct(no.pct)} do total do orçamento`}>
                  {no.nivel === 1 && <span className="budget-stage__bar" aria-hidden="true"><span style={{width:`${Math.min(100,Math.max(0,no.pct))}%`}}/></span>}
                  {fmtPct(no.pct)}
                </span>}
                {no.total > 0 && <span className="budget-stage__total">{fmt(no.total)}</span>}
                {renderMenu(`etapa-${no.id}`, `Mais ações da etapa ${no.codigo}`, [
                  {rotulo:"Adicionar item", acao:()=>abrirAdicionarItem(no.id)},
                  {rotulo:"Nova composição externa ou cotação", acao:()=>abrirExterno(no.id)},
                  {rotulo:"Adicionar título (texto sem valor)", acao:()=>addTitulo(no.id)},
                  podeSub && {rotulo:"Criar subnível", acao:()=>abrirNovaEtapa(no.id)},
                  {rotulo:"Editar nome e posição", acao:()=>abrirEditarEtapa(no)},
                  {rotulo:"Excluir etapa", perigo:true, acao:()=>delEtapa(no)},
                ])}
              </div>

              {/* Sub-etapas: entram na mesma grade, só o recuo do cabeçalho muda */}
              {!recolhida && no.sub.map(sn => renderEtapa(sn))}

              {/* Linhas desta etapa: títulos e itens */}
              {!recolhida && no.itens.map((it, idx) => {
                if (pesquisando && !itensEncontrados.has(it.id)) return null;
                const primeira = idx === 0;
                const ultima   = idx === no.itens.length - 1;
                const ehTitulo = it.tipo === "titulo";

                // Menu de ações da linha. Função comum, NAO componente: um
                // componente declarado aqui dentro nasce com identidade nova a
                // cada render e faria o React desmontar e remontar a linha.
                const menuLinha = () => renderMenu(`item-${it.id}`, `Mais ações do item ${it.codigoItem}`, [
                  !ehTitulo && orc.obraId && navigate && podeAcessarAba(currentUser,"cmp") &&
                    (!currentUser.obraId||currentUser.obraId===orc.obraId) && {rotulo:"Preparar solicitação em Compras",acao:()=>
                      navigate("cmp",{obraId:orc.obraId},{action:"budget-request",record:{obraId:orc.obraId,budgetId:orc.id,budgetVersionId:orc.versionId||orc.id,itemId:it.id}})},
                  !ehTitulo && {rotulo:"Composição analítica", acao:()=>analisarItemDoOrcamento(it)},
                  !ehTitulo && {rotulo:"Memória de cálculo", acao:()=>{setItemMemoryFocus(it.id);setOrcAba('memoria');setDisciplinaMemoria('itens');}},
                  !ehTitulo && {rotulo:it.composicao?"Editar item e composição":"Editar item", acao:()=>setEditItem({...it})},
                  !ehTitulo && !budgetIsImmutable(orc) && (orc.versionStatus||orc.status||"rascunho")==="rascunho" &&
                    {rotulo:"Aplicar composição própria",acao:()=>{
                      compositionTrigger.current=document.getElementById(`budget-menu-item-${it.id}`);
                      setCompositionTarget({budgetId:orc.id,itemId:it.id,companyId:activeCompany()});
                    }},
                  {rotulo:"Mover para posição…", acao:()=>setItemPosition({id:it.id,position:idx+1})},
                  {rotulo:"Subir", desabilitado:primeira, acao:()=>moverLinha(it.id, -1)},
                  {rotulo:"Descer", desabilitado:ultima, acao:()=>moverLinha(it.id, +1)},
                  {rotulo:ehTitulo?"Excluir título":"Excluir item", perigo:true, acao:()=>delItem(it.id)},
                ]);

                //  Linha de TÍTULO: texto puro, sem código, sem valor
                if (ehTitulo) {
                  return (
                    <div key={it.id} className="budget-title-row" style={{paddingLeft: 13 + recuo}}>
                      <span className="budget-plain budget-num-item" style={{minWidth:52}}>{it.codigoItem}</span>
                      <CelulaTexto
                        multiline
                        className="budget-cell is-title"
                        aria-label={`Título ${it.codigoItem}`}
                        value={it.descricao||""}
                        onCommit={valor => updTituloTexto(it.id, valor)}
                        placeholder="Título - ex.: Pavimento térreo"
                        style={{flex:1,minWidth:0}}
                      />
                      {menuLinha()}
                    </div>
                  );
                }

                //  Linha de ITEM: composição com valor
                const tot = itemTotal(it, orc.bdi);
                const codigoPendente = !!it.codigoNaoEncontrado || !String(it.codigo||"").trim();
                const alterado = precoAlterado(it);
                const bdiEfetivo = bdiDoItem(it, orc.bdi);
                const arrastando = arrastandoItem === it.id;
                const alvoDrop   = sobreItem === it.id && arrastandoItem && arrastandoItem !== it.id;
                const rotuloItem = `item ${it.codigoItem}`;

                return (
                  <div key={it.id} id={`budget-item-${it.id}`}
                    className={`budget-line-row ${codigoPendente?"is-pending":""} ${auditTarget===`budget-item-${it.id}`?"budget-audit-target":""}`}
                    draggable
                    onDragStart={e => { e.stopPropagation(); setArrastandoItem(it.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData('text/plain',it.id); }}
                    onDragEnd={() => { setArrastandoItem(null); setSobreItem(null); }}
                    onDragOver={e => { e.preventDefault(); if (sobreItem !== it.id) setSobreItem(it.id); }}
                    onDrop={e => { e.preventDefault(); moverItemPara(arrastandoItem, it.id); setArrastandoItem(null); setSobreItem(null); }}
                    style={{
                    display:"grid",gridTemplateColumns:gc.join(" "),width:"100%",boxSizing:"border-box",
                    borderLeftColor: alvoDrop ? "var(--arcd-action-primary)" : undefined,
                    background: arrastando ? "color-mix(in srgb, var(--arcd-action-primary) 7%, transparent)" : undefined,
                    opacity: arrastando ? .5 : 1,
                  }}>
                    <span title="Arraste para reordenar" className="budget-plain budget-c-handle" style={{cursor:"grab",color:"var(--arcd-text-secondary)",userSelect:"none",justifyContent:"center",padding:"var(--arcd-space-1) var(--arcd-space-0) var(--arcd-space-0)"}}><IconeAlca/></span>
                    <span className="budget-plain budget-num-item budget-c-num">{it.codigoItem}</span>
                    <span className="budget-plain budget-c-src" title="Fonte do preço"><span className={`budget-src budget-src--${String(it.fonte||"").normalize("NFD").replace(/[^A-Za-z]/g,"").toLowerCase()||"outra"}`}>{it.fonte}</span></span>
                    {colsOrc.codigo && (
                    <div className="budget-c-code">
                        <CelulaTexto className={`budget-cell is-code ${codigoPendente?"is-pending":""}`} aria-label={`Código do ${rotuloItem}`} value={it.codigo||""}
                          onCommit={valor=>updItemCampo(it.id,"codigo",valor)}
                          placeholder="Sem código" title={codigoAtualizando===it.id?"Consultando código nas bases...":codigoPendente?"Código não localizado na base":"Código da composição"}/>
                    </div>
                    )}
                    <div className="budget-c-desc">
                      <CelulaTexto multiline className="budget-cell is-desc" aria-label={`Descrição do ${rotuloItem} (pesquisa de composição)`} value={it.descricao||""} searchOnly resetKey={selecaoLinhaVersao[it.id]||0}
                        onDigitar={e=>setBuscaLinha({itemId:it.id,termo:e.target.value})}
                        onSearchEnd={()=>setBuscaLinha(atual=>atual.itemId===it.id?{itemId:"",termo:""}:atual)}
                        onEscape={()=>setBuscaLinha({itemId:"",termo:""})}
                        onEnter={()=>{
                          if(buscaLinha.itemId===it.id && resultadosLinha.length) {
                            selecionarReferenciaLinha(it.id,resultadosLinha[0]);
                            return true;   // a referencia manda: nao gravar o texto digitado
                          }
                          return false;
                        }}
                        title="Pesquise e selecione uma composição. A pesquisa não altera a descrição; use Editar para alterações manuais."/>
                    </div>
                    {colsOrc.unidade && (
                    <div className="budget-c-unit">
                        <CelulaTexto className="budget-cell is-unit" aria-label={`Unidade do ${rotuloItem}`} value={it.unidade||""}
                          onCommit={valor=>updItemCampo(it.id,"unidade",valor)}
                          title="Unidade do item"/>
                    </div>
                    )}
                    <div className="budget-c-qtd">
                        <CelulaTexto className="budget-cell is-num" aria-label={`Quantidade do ${rotuloItem}`} type="number" step="any" inputMode="decimal" value={String(it.quantidade ?? "")}
                          onCommit={valor => updItemQtd(it.id, valor)}
                          title="Quantidade"/>
                    </div>
                    {colsOrc.custoUnit && (
                    <div className="budget-c-price" title={alterado?`Base: ${fmt(it.precoRef)} - editado`:"Custo unitário sem BDI"}>
                        <CelulaTexto className={`budget-cell is-num ${alterado?"is-edited":""}`} aria-label={`Custo unitário do ${rotuloItem}${alterado?" (preço editado)":""}`} type="number" step="any" inputMode="decimal" value={String(it.precoUnit ?? "")}
                          onCommit={valor => updItemNumero(it.id, "precoUnit", valor)}
                          title={alterado?`Preço editado. Base da composição: ${fmt(it.precoRef)}. Duplo clique para restaurar.`:"Custo unitário sem BDI"}
                          onDoubleClick={()=>{ if(alterado) restaurarPrecoRef(it.id); }}/>
                    </div>
                    )}
                    {colsOrc.bdi && (
                    <div className="budget-c-bdi" title="BDI desta linha (vazio = usa o BDI global)">
                        <CelulaTexto className={`budget-cell is-num ${it.bdi===""||it.bdi==null?"is-inherited":""}`} aria-label={`BDI do ${rotuloItem}`} type="number" step="any" inputMode="decimal"
                          value={it.bdi===""||it.bdi==null?"":String(it.bdi)}
                          placeholder={String(orc.bdi)}
                          onCommit={valor => updItemNumero(it.id, "bdi", valor===""?"":valor)}/>
                    </div>
                    )}
                    {verUnitBdi && (
                    <div className="budget-total budget-c-unitbdi" title={`Unitário com BDI (${fmtPct(bdiEfetivo,2)})`}>
                      {fmt(Number(it.precoUnit||0) * (1 + bdiEfetivo/100))}
                    </div>
                    )}
                    {colsOrc.total && (
                    <div className={`budget-total budget-c-total ${alterado?"is-edited":""}`} title={`Preço total com BDI (${bdiEfetivo}%)${alterado?" · preço unitário editado":""}`}>
                      {alterado&&<IconeEditado/>}{fmt(tot)}
                    </div>
                    )}
                    {menuLinha()}
                    {buscaLinha.itemId===it.id && buscaLinha.termo.trim().length>=2 && (
                      <div className="budget-search-pop" style={{
                        gridColumn:"4 / -1",minWidth:0,maxHeight:230,overflowY:"auto",
                        background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-action-primary)",borderRadius:"var(--arcd-radius-control)",
                        boxShadow:`0 4px 12px ${C.shadow}`,padding:"var(--arcd-space-1)",zIndex:20,margin:"var(--arcd-space-half) var(--arcd-space-0)",
                      }}>
                          {it.codigo&&<StandardButton variant="secondary" type="button" disabled={codigoAtualizando===it.id} onMouseDown={e=>e.preventDefault()} onClick={async()=>{
                            await updItemCampo(it.id,"codigo",it.codigo);
                            setSelecaoLinhaVersao(v=>({...v,[it.id]:(v[it.id]||0)+1}));
                            setBuscaLinha({itemId:"",termo:""});
                          }}>Restaurar composição pelo código {it.codigo}</StandardButton>}
                          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",padding:"var(--arcd-space-half) var(--arcd-space-1) var(--arcd-space-1)"}}>
                            {buscaLinhaLoading ? "Pesquisando nas bases vinculadas..." : "Selecione uma composição para atualizar código, unidade e preço"}
                          </p>
                          {buscaLinhaAviso && <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-warning-text)",padding:"var(--arcd-space-half) var(--arcd-space-1) var(--arcd-space-1)"}}>{buscaLinhaAviso}</p>}
                          {resultadosLinha.slice(0,12).map((resultado,indice)=>(
                            <RecordAction layout="row" key={`${resultado.fonte}-${resultado.codigo}-${indice}`}
                              onMouseDown={e=>e.preventDefault()}
                              onClick={()=>selecionarReferenciaLinha(it.id,resultado)}
                              style={{"--record-columns":"minmax(0, 4.625rem) minmax(0, 1fr) minmax(0, 4.875rem)"}}>
                              <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:resultado.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)",whiteSpace:"nowrap"}}>
                                {resultado.fonte||"SINAPI"} {resultado.codigo}
                              </span>
                              <span title={resultado.descricao} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>
                                {resultado.descricao}
                              </span>
                              <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textAlign:"right",whiteSpace:"nowrap"}}>
                                {fmt(precoDoItem(resultado,orc))}/{resultado.unidade||"UN"}
                              </span>
                            </RecordAction>
                          ))}
                          {!buscaLinhaLoading && resultadosLinha.length===0 && (
                            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textAlign:"center",padding:"var(--arcd-space-2)"}}>Nenhuma composição encontrada.</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {!recolhida && no.itens.length === 0 && no.sub.length === 0 && (
                  <p style={{ padding:"var(--arcd-space-2) var(--arcd-space-3)", fontSize:"var(--arcd-type-caption)", color:"var(--arcd-text-secondary)" }}>Etapa vazia. Use Adicionar item ou o menu ⋯ da etapa para incluir item, título, subnível ou cotação.</p>
                )}
            </div>
          );
        };

        return (
          <>
            <div className="budget-sheet-toolbar" role="toolbar" aria-label="Ações da planilha">
              {obraIdFixo && <StandardInput className="budget-sheet-toolbar__search" type="search"
                aria-label="Buscar itens por código ou descrição" placeholder="Buscar itens por código ou descrição"
                value={consulta} onChange={event => setBuscaPlanilha({ budgetId: orc.id, texto: event.target.value })}/>}
              <TaskDisclosure enabled={Boolean(obraIdFixo&&isMobile)} summary="Opções da planilha">
              {!pesquisando && (Object.values(etapasFechadas).some(Boolean)
                ? <StandardButton variant="secondary" type="button" className="budget-tool" onClick={()=>setEtapasFechadas({})}>Expandir todas</StandardButton>
                : <StandardButton variant="secondary" type="button" className="budget-tool" onClick={()=>setEtapasFechadas(Object.fromEntries((orc.etapas||[]).map(e=>[e.id,true])))}>Recolher todas</StandardButton>)}
              <span className="budget-sheet-toolbar__cols">
              <StandardButton variant="secondary" type="button" className="budget-tool" aria-expanded={colsOrcAberto} onClick={()=>setColsOrcAberto(a=>!a)}>Colunas</StandardButton>
              {colsOrcAberto && (
                <div style={{position:"absolute",top:"100%",right:0,marginTop:"var(--arcd-space-1)",zIndex:41,
                             background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",
                             boxShadow:`0 4px 12px ${C.shadow}`,padding:"var(--arcd-space-2) var(--arcd-space-3)",minWidth:190}}>
                  <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-2)"}}>Colunas visíveis</p>
                  {[["codigo","Código"],["unidade","Unidade"],["custoUnit","Unitário sem BDI"],["bdi","BDI por item"],["unitBdi","Unitário com BDI"],["total","Total com BDI"]].map(([k,l])=>(
                    <label key={k} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-1) var(--arcd-space-0)",cursor:"pointer",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
                      <ChoiceControl type="checkbox" checked={k==="unitBdi"?(colsOrc.unitBdi ?? true):!!colsOrc[k]}
                        onChange={()=>setColsOrc(c=>({...c,[k]:k==="unitBdi"?!(c.unitBdi ?? true):!c[k]}))}
                        />
                      {l}
                    </label>
                  ))}
                  <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)",lineHeight:"var(--arcd-line-height-normal)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)",paddingTop:"var(--arcd-space-2)"}}>
                    Fonte, descrição e quantidade ficam sempre visíveis.
                  </p>
                </div>
              )}
              </span>
              {!budgetIsImmutable(orc) && <StandardButton variant="secondary" type="button" className="budget-tool" onClick={()=>setAddFloorOpen(true)}>Adicionar pavimento</StandardButton>}
              </TaskDisclosure>
              <span className="budget-sheet-toolbar__spacer"/>
              {!budgetIsImmutable(orc) && <StandardButton variant="primary" type="button" className="budget-tool budget-tool--primary" onClick={()=>abrirAdicionarItem()}>+ Adicionar item</StandardButton>}
            </div>
            {pesquisando && <p role="status" className="budget-sheet__search-status">
              {itensEncontrados.size ? contar(itensEncontrados.size, "item encontrado", "itens encontrados") : "Nenhum item encontrado"} · Totais do orçamento completo.
            </p>}
            <div className="budget-sheet">
              <div className="budget-sheet__inner">
                {/* Cabeçalho fixo de colunas: a mesma grade (gc) das linhas */}
                <div className="budget-cols arcd-sticky-table-header" role="row" style={{gridTemplateColumns:gc.join(" ")}}>
                  <span aria-hidden="true"/>
                  <span>Item</span>
                  <span>Fonte</span>
                  {colsOrc.codigo && <span>Código</span>}
                  <span>Descrição</span>
                  {colsOrc.unidade && <span>Un.</span>}
                  <span className="is-num">Qtd.</span>
                  {colsOrc.custoUnit && <span className="is-num" title="Custo unitário sem BDI (editável)">Unit. sem BDI</span>}
                  {colsOrc.bdi && <span className="is-num">BDI %</span>}
                  {verUnitBdi && <span className="is-num" title="Custo unitário com o BDI da linha aplicado">Unit. com BDI</span>}
                  {colsOrc.total && <span className="is-num" title="Quantidade × unitário com BDI">Total com BDI</span>}
                  <span aria-hidden="true"/>
                </div>
                {calc.arvore.map(no => renderEtapa(no))}
                {/* Totais como última linha da planilha */}
                <div className="budget-foot">
                  <span>Custo direto <b>{fmt(calc.custoDireto)}</b></span>
                  <span>BDI {fmtPct(orc.bdi)} <b>{fmt(calc.valorBDI)}</b></span>
                  <span>{totalLabel} <b className="is-total">{fmt(calc.total)}</b></span>
                  {orc.areaM2>0 && <span>{fmt(calc.porM2)}/m² · {orc.areaM2} m²</span>}
                </div>
              </div>
            </div>
            <div style={{display:"flex",justifyContent:"flex-start"}}>
              <StandardButton variant="secondary" type="button" className="budget-tool" onClick={() => abrirNovaEtapa("")}>+ Nova etapa de 1º nível</StandardButton>
            </div>
          </>
        );
  };

  const budgetMetadata = <span className="budget-bar__meta">{orc.fonte} {orc.uf} · {orc.dataBase||<span className="budget-bar__warn">Data-base não informada</span>} · {orc.desonerado?"Desonerado":"Não desonerado"} · BDI {fmtPct(orc.bdi)}</span>;
  const compactWorkSheet = Boolean(obraIdFixo&&isMobile&&orcAba==='orcamento');
  return (
    <div className="anim budget-workspace" data-work-budget={obraIdFixo ? "" : undefined} style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>


      {floorEditorOpen && <Modal title="Pavimentos do orçamento" onClose={()=>setFloorEditorOpen(false)}>
        <BudgetFloorEditor budget={orc} onClose={()=>setFloorEditorOpen(false)} onSave={(id,patch)=>{
          const next=updateBudgetFloor(orc,id,patch);
          salvarOrc({etapas:next.etapas,memoriaCalculo:next.memoriaCalculo});setFloorEditorOpen(false);
        }}/>
      </Modal>}
      {itemPosition && <Modal title="Mover item" onClose={()=>setItemPosition(null)}>
        <Sel label="Etapa de destino" value={itemPosition.stageId ?? orc.itens.find(i=>i.id===itemPosition.id)?.etapaId ?? ''}
          onChange={stageId=>setItemPosition({...itemPosition,stageId,position:1})} options={[{v:'',l:'Selecione uma etapa'},...achatarArvore(calc.arvore).filter(r=>r.tipo==='etapa').map(r=>({v:r.id,l:`${r.codigo} · ${r.nome}`}))]}/>
        <Inp label="Posição na etapa" type="number" value={itemPosition.position} onChange={position=>setItemPosition({...itemPosition,position})}/>
        <Btn onClick={()=>{try{const stageId=itemPosition.stageId ?? orc.itens.find(i=>i.id===itemPosition.id)?.etapaId;if(!orc.etapas.some(s=>s.id===stageId))throw new Error('Selecione uma etapa.');salvarOrc({itens:repositionBudgetItem(orc.itens,itemPosition.id,itemPosition.position,stageId)});setItemPosition(null);}catch(error){showToast(error.message,'warn');}}}>Mover</Btn>
      </Modal>}
      {undoEtapa && (
        <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 5%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 33%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)"}}>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-primary)"}}>Etapa removida.</p>
          <StandardButton variant="secondary" type="button" className="budget-tool" onClick={desfazerDelEtapa}>Desfazer</StandardButton>
        </div>
      )}

      {/* Barra única: identidade, estado e ações do orçamento. A descrição
          fica numa linha só; o resto que era card vira a faixa de totais. */}
      <div style={{display:"flex",flexDirection:"column"}}>
        <div className="budget-bar">
          <StandardButton variant="secondary" type="button" className="budget-tool budget-bar__back" onClick={()=>{setView("lista");setSelOrc(null);}}>← Orçamentos</StandardButton>
          {obraIdFixo?<h2 className="budget-bar__name" title={orc.nome}>{orc.nome}</h2>:<h1 className="budget-bar__name" title={orc.nome}>{orc.nome}</h1>}
          {!compactWorkSheet&&budgetMetadata}
          {baselineAtiva.budget?.id===orc.id&&<span className="budget-badge" style={{background:"var(--arcd-surface-muted)",color:"var(--arcd-text-primary)"}}>Controle ativo</span>}
          <span className="budget-badge" title={budgetIsImmutable(orc)?"Versão aprovada e bloqueada para edição":"Rascunho editável"} style={{background:budgetIsImmutable(orc)?"color-mix(in srgb, var(--arcd-success-text) 12%, transparent)":"var(--arcd-surface-muted)",color:budgetIsImmutable(orc)?"var(--arcd-success-text)":"var(--arcd-text-secondary)"}}>V{orc.versionNumber||1} · {budgetIsImmutable(orc)?"APROVADA":"RASCUNHO"}</span>
          {baselineAtiva.budget&&baselineAtiva.budget.id!==orc.id&&<span className="budget-bar__status">Controle ativo: V{baselineAtiva.budget.versionNumber||1} · {baselineAtiva.budget.nome||baselineAtiva.budget.codigo||"Orçamento sem nome"}</span>}
          {obraIdFixo && !baselineAtiva.budget && <span className="budget-bar__warn">Sem orçamento de controle aprovado</span>}
          <span className="budget-bar__spacer"/>
          {memorySave?.id===selOrc && <span className="budget-bar__status" role="status">{memorySave.state==='saving'?'Salvando…':memorySave.state==='saved'?'Salvo':'Falha ao salvar'}</span>}
          {memorySave?.id===selOrc && memorySave.message && <span className="budget-bar__status">{memorySave.message}</span>}
          <details className="budget-management"><summary>Dados e versões</summary><div className="budget-management__actions">
          {compactWorkSheet&&budgetMetadata}
          <StandardButton variant="secondary" type="button" className="budget-tool" disabled={!budgetReceipt || budgetReceipt.budgetId!==selOrc || memorySave?.state!=='saved' || budgetIsImmutable(orc)} onClick={desfazerAlteracaoOrcamento}>Desfazer última alteração</StandardButton>
          <StandardButton variant="secondary" type="button" className="budget-tool" disabled={budgetIsImmutable(orc)} onClick={()=>setFloorEditorOpen(true)}>Gerenciar pavimentos</StandardButton>
          {!budgetIsImmutable(orc)&&<StandardButton variant="secondary" type="button" className="budget-tool" onClick={abrirEdicaoOrc}>Dados</StandardButton>}
          {budgetIsImmutable(orc)&&<StandardButton variant="secondary" type="button" className="budget-tool" onClick={criarRevisaoOrc}>Criar revisão</StandardButton>}
          <StandardButton variant="secondary" type="button" className="budget-tool" onClick={()=>setComparisonBudgetId(orc.id)}>Comparar revisões</StandardButton>
          {ehAdmin&&orc.obraId&&baselineAtiva.budget?.id!==orc.id&&<StandardButton variant="primary" type="button" className="budget-tool budget-tool--primary" onClick={()=>aprovarEAdotarBaseline(orc.id)}>{budgetIsImmutable(orc)?"Adotar como baseline":"Aprovar e adotar baseline"}</StandardButton>}
          </div></details>
          {orc.descricao && <span className="budget-bar__meta" title={orc.descricao} style={{flexBasis:"100%",minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{orc.descricao}</span>}
        </div>
        {comparisonBudgetId===orc.id&&<Modal title="Comparar revisões" wide onClose={()=>setComparisonBudgetId(null)}>
          <BudgetRevisionComparison key={orc.id} current={orc} versions={budgetRevisionFamily(orcamentos,orc)}/>
        </Modal>}

        {/* Totais em faixa, como a barra de status de uma planilha */}
        {(() => {
          const sit = situacaoBDI(Number(orc.bdi||0), orc.bdiTipo || "edificios");
          const foraDaFaixa = sit.st !== "dentro";
          const detalheBDI = sit.st==="dentro" ? "Dentro da faixa TCU" : sit.st==="acima" ? "Acima do 3º quartil da faixa TCU" : "Abaixo do 1º quartil da faixa TCU";
          return (
            <TaskDisclosure enabled={compactWorkSheet}
              summary={<>{totalLabel} <strong>{fmt(calc.total)}</strong> · <span>Ver composição</span></>}>
            <div className="budget-kpis">
              <div className="budget-kpi"><span className="mrc-kpi__label">Custo direto</span><strong className="mrc-kpi__value">{fmt(calc.custoDireto)}</strong></div>
              <StandardButton variant="secondary" type="button" className="budget-kpi" onClick={abrirBDI} title={foraDaFaixa?`${detalheBDI}. ${sit.msg}`:`${detalheBDI}. Abrir cálculo do BDI`}>
                <span className="mrc-kpi__label">BDI {fmtPct(orc.bdi)}</span>
                <strong className="mrc-kpi__value">{fmt(calc.valorBDI)}</strong>
                <small className="mrc-kpi__detail" data-tone={foraDaFaixa?"warning":undefined}>{foraDaFaixa?"Fora da faixa TCU":"Dentro da faixa TCU"}</small>
              </StandardButton>
              <div className="budget-kpi budget-kpi--total"><span className="mrc-kpi__label">{totalLabel}</span><strong className="mrc-kpi__value">{fmt(calc.total)}</strong></div>
              <div className="budget-kpi"><span className="mrc-kpi__label">{orc.areaM2>0?"Por m²":"Itens"}</span><strong className="mrc-kpi__value">{orc.areaM2>0 ? fmt(calc.porM2) : String(calc.qtdItens)}</strong></div>
            </div>
            </TaskDisclosure>
          );
        })()}
        {completion.partial&&<ScopeNote title="Total parcial">{completion.warning.slice('Total parcial. '.length)}</ScopeNote>}

        <WorkspaceNavigation label="Áreas do orçamento" active={orcAba} onChange={setOrcAba} items={[
          {id:"orcamento",label:"Orçamento"},
          {id:"insumos",label:"Insumos e Curva ABC"},
          {id:"proprias",label:"Composições próprias"},
          {id:"memoria",label:"Memória de cálculo"},
        ]}/>
        {obraIdFixo && orcAba === "orcamento" && renderPlanilha()}
        <div className="budget-tabs">
          {orcAba==="orcamento"&&<details className="budget-analysis"><summary>Análises e ferramentas{budgetIssues.length>0?` · ${contar(budgetIssues.length,"ocorrência","ocorrências")}`:""}</summary><div className="budget-tabs__chips">
            <StandardButton variant="secondary" type="button" className="budget-tool" aria-expanded={ferramentasOrcAberto} onClick={()=>setFerramentasOrcAberto(v=>!v)} title="Importar, analisar e exportar">Ferramentas do orçamento</StandardButton>
            <StandardButton variant="secondary" type="button" className="budget-tool" aria-expanded={controleCustosAberto} onClick={()=>setControleCustosAberto(v=>!v)} title="Orçamento, compras, recebimento, aplicação e pagamento por etapa de 1º nível">Controle de custos</StandardButton>
            <StandardButton variant="secondary" type="button" className="budget-tool" aria-expanded={confAberta} onClick={()=>setConfAberta(v=>!v)} title="Escopo, preços, cotações, itens esquecidos, interfaces e quantitativos">Auditoria técnica{checklistAuditoria.filter(item=>item.status==="pendente").length>0?` · ${contar(checklistAuditoria.filter(item=>item.status==="pendente").length,"pendente","pendentes")}`:""}</StandardButton>
            <StandardButton variant="secondary" type="button" className="budget-tool" aria-expanded={basesPainelAberto} onClick={()=>setBasesPainelAberto(v=>!v)} title="Bases de referência SINAPI e ORSE vinculadas">Bases e preços · {basesVinculadas.length}{totalBasesDuplicadas>0?` · ${contar(totalBasesDuplicadas,"repetida","repetidas")}`:""}</StandardButton>
      <BudgetAuditPanel key={orc.id} issues={budgetIssues} stages={achatarArvore(calc.arvore).filter(row=>row.tipo==='etapa')} onNavigate={abrirOcorrenciaOrcamento} readOnly={budgetIsImmutable(orc)} onChangeScope={changeItemScope} onRemoveLink={source=>salvarOrc({memoriaCalculo:{...orc.memoriaCalculo,vinculosEstruturais:{...orc.memoriaCalculo?.vinculosEstruturais,[source]:''}}})}/>
          </div></details>}
        </div>
      </div>



      {orcAba==="orcamento"&&ferramentasOrcAberto&&<div className="budget-panel"><div style={{display:"grid",gridTemplateColumns:cols(2,3,6),gap:"var(--arcd-space-1)"}}><FilePicker buttonLabel="Importar planilha" accept=".xlsx,.xls" disabled={budgetIsImmutable(orc)||impLoad} onChange={e=>{importarOrcamentoXLSX(e.target.files?.[0]);e.target.value="";}} style={{display:"flex"}}></FilePicker><Btn size="sm" v="ghost" onClick={()=>setOrcAba("insumos")}><Ic n="chart"/> Curva ABC</Btn><Btn size="sm" v="danger" onClick={exportPDF}><Ic n="file"/> PDF</Btn><Btn size="sm" v="success" onClick={exportXLSX}><Ic n="download"/> Excel completo</Btn><Btn size="sm" v="success" onClick={exportXLSXExportado}><Ic n="download"/> Excel padrão</Btn><Btn size="sm" v="ghost" onClick={exportXLSXCurvaABC}><Ic n="download"/> Excel ABC</Btn></div></div>}

      {orcAba==="orcamento"&&controleCustosAberto&&<div className="budget-panel">
        <div>
          <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-1)"}}>Controle integrado de custos <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-regular)",color:"var(--arcd-text-secondary)"}}>· orçamento, compras, recebimento, aplicação e pagamento por etapa de 1º nível</span></p>
          <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-1)",marginBottom:"var(--arcd-space-2)"}}>{[["Orçado",controleCustos.total.orcado,C.blue],["Comprometido",controleCustos.total.comprometido,C.orange],["Saldo",controleCustos.total.saldo,controleCustos.total.saldo<0?C.red:C.green],["Projeção",controleCustos.total.projecao,controleCustos.total.projecao>controleCustos.total.orcado?C.red:C.purple]].map(([l,v,c])=><div key={l} style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:`3px solid ${c}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-bold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p><p style={{fontFamily:"var(--arcd-font-mono)",fontVariantNumeric:"tabular-nums",fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-bold)",color:c,marginTop:"var(--arcd-space-half)"}}>{fmt(v)}</p></div>)}</div>
          <div style={{overflowX:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}><table className="arcd-data-table__table" style={{width:"100%",minWidth:850,borderCollapse:"collapse"}}><thead><tr style={{background:"var(--arcd-surface-muted)",color:"var(--arcd-text-secondary)",textAlign:"right"}}>{["Etapa de 1º nível","Orçado","Solicitado","Comprometido","Recebido","Aplicado","Pago","Saldo"].map((h,i)=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:i?"right":"left",whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead><tbody>{controleCustos.etapas.map(l=><tr key={l.id} style={{borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}><td style={{padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-bold)",color:"var(--arcd-text-primary)"}}>{l.nome}</td>{[l.orcado,l.solicitado,l.comprometido,l.recebido,l.aplicado,l.pago,l.saldo].map((v,i)=><td key={i} style={{padding:"var(--arcd-space-2)",textAlign:"right",whiteSpace:"nowrap",fontFamily:"var(--arcd-font-mono)",fontVariantNumeric:"tabular-nums",fontWeight:i===6?850:600,color:i===6&&v<0?"var(--arcd-danger-text)":"var(--arcd-text-primary)"}}>{fmt(v)}</td>)}</tr>)}</tbody></table></div>
          {Object.values(controleCustos.semApropriacao).some(v=>v>0)&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-warning-text)",marginTop:"var(--arcd-space-2)",lineHeight:"var(--arcd-line-height-normal)"}}>Atenção: existem valores sem linha orçamentária vinculada — solicitado {fmt(controleCustos.semApropriacao.solicitado)}, comprometido {fmt(controleCustos.semApropriacao.comprometido)}, recebido {fmt(controleCustos.semApropriacao.recebido)} e aplicado {fmt(controleCustos.semApropriacao.aplicado)}. Eles não foram distribuídos artificialmente entre as etapas.</p>}
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>Projeção atual = maior valor entre orçamento e compromissos assumidos. “Pago” exige pedido vinculado a uma transação conciliada.</p>
        </div>
      </div>}

      {orcAba==="orcamento" && <>
      {/* CONFERENCIA DIMENSIONAL (IA) - forro x area construida etc */}
      <>
        {confAberta && (
          <div className="budget-panel">
            <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Auditoria técnica do orçamento <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-regular)",color:"var(--arcd-text-secondary)"}}>· escopo, preços, cotações, itens esquecidos, interfaces e quantitativos</span></p>
            <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>
              {[
                ["Falhas prováveis",auditoriaResultado?.resumo.criticos||0,C.red],
                ["Atenções",auditoriaResultado?.resumo.atencoes||0,C.orange],
                ["Cotações",auditoriaResultado?.resumo.cotacoes||0,C.blue],
                ["Confirmar escopo",auditoriaResultado?.resumo.escopo||0,C.purple],
              ].map(([label,value,color])=><div key={label} style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:`3px solid ${color}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{label}</p><p style={{fontSize:"var(--arcd-type-section-title)",fontWeight:"var(--arcd-font-weight-semibold)",color}}>{value}</p></div>)}
            </div>

            <div style={{display:"flex",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)",overflowX:"auto"}}>
              {[["pendente","Pendentes"],["corrigido","Corrigidos"],["ignorado","Ignorados"],["todos","Todos"]].map(([valor,label])=>{
                const quantidade=valor==="todos"?checklistAuditoria.length:checklistAuditoria.filter(item=>item.status===valor).length;
                return <StandardButton variant="secondary" key={valor} onClick={()=>setCheckFiltro(valor)} style={{whiteSpace:"nowrap"}}>{label} · {quantidade}</StandardButton>;
              })}
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)",marginTop:"var(--arcd-space-2)"}}>
              {checklistAuditoria.filter(item=>checkFiltro==="todos"||item.status===checkFiltro).map(achado=>{
                const cor=achado.nivel==="critico"?C.red:achado.nivel==="atencao"?C.orange:achado.nivel==="cotacao"?C.blue:C.purple;
                const rotulo=achado.nivel==="critico"?"FALHA PROVÁVEL":achado.nivel==="atencao"?"ATENÇÃO":achado.nivel==="cotacao"?"COTAÇÃO":"CONFIRMAR ESCOPO";
                const corStatus=achado.status==="corrigido"?C.green:achado.status==="ignorado"?C.muted:C.orange;
                return <div key={achado.id} style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:`var(--arcd-border-width) solid ${cor}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",opacity:achado.ativo===false?.72:1}}><div style={{display:"flex",gap:"var(--arcd-space-2)",alignItems:"center",flexWrap:"wrap"}}><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor,background:`${cor}12`,padding:"var(--arcd-space-half) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)"}}>{rotulo}</span><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:corStatus,background:`${corStatus}12`,padding:"var(--arcd-space-half) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)"}}>{achado.status==="corrigido"?"CORRIGIDO":achado.status==="ignorado"?"IGNORADO":"PENDENTE"}</span>{achado.origem==="ia"&&<span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>IA</span>}<p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",flex:"1 1 220px"}}>{achado.titulo}</p><Btn size="sm" v="ghost" onClick={()=>setCheckEdit({...achado})}>Revisar</Btn></div><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-half)"}}>{achado.detalhe}</p>{achado.acaoSugerida&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-muted)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-1)"}}><b>Próxima ação:</b> {achado.acaoSugerida}</p>}{achado.observacao&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-1)",padding:"var(--arcd-space-1) var(--arcd-space-2)",background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-control)"}}><b>Decisão:</b> {achado.observacao}{achado.atualizadoPor?` · ${achado.atualizadoPor}`:""}</p>}</div>;
              })}
              {checklistAuditoria.filter(item=>checkFiltro==="todos"||item.status===checkFiltro).length===0&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",padding:"var(--arcd-space-2)",textAlign:"center"}}>Nenhum item neste estado.</p>}
            </div>

            <div style={{marginTop:"var(--arcd-space-3)"}}>
              <Btn v="ghost" size="sm" full onClick={analisarDimensionalIA} disabled={confIALoad||!(orc.itens||[]).some(item=>item.tipo!=="titulo")}>
                {confIALoad ? "Auditando orçamento..." : (<><Ic n="brain" s={14}/> Pedir segunda análise da IA</>)}
              </Btn>
              {confIA && <div style={{marginTop:"var(--arcd-space-2)",background:"color-mix(in srgb, var(--arcd-action-primary) 3%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 20%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",lineHeight:"var(--arcd-line-height-normal)"}}>{confIA.resumo}</p>{confIA.achados?.length>0&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-1)"}}>{contar(confIA.achados.length,"item novo incluído","itens novos incluídos")} no checklist acima.</p>}{confIA.perguntas?.map((pergunta,i)=><p key={i} style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>• {pergunta}</p>)}</div>}
            </div>

            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-3)",marginBottom:"var(--arcd-space-1)",textTransform:"uppercase"}}>Conferência dimensional</p>
            {!confResultado?.temArea ? (
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-2)"}}>
                Para conferir, cadastre a <strong>área construída</strong> no orçamento (campo
                "Área construída" na edição) ou na obra vinculada. Sem área de referência
                não dá para comparar as quantidades.
              </p>
            ) : confResultado.linhas.length === 0 ? (
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-2)"}}>
                Nenhum item medido em m2 reconhecido (forro, piso, paredes, pintura...).
                A conferência atua sobre itens de área.
              </p>
            ) : (
              <>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)",marginBottom:"var(--arcd-space-2)"}}>
                  Base: <strong>{areaRef.toFixed(0)} m2</strong> de area construida
                </p>
                <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                  {confResultado.linhas.map(l => {
                    const cor = l.status === "alto" ? C.red
                              : l.status === "baixo" ? C.orange : C.green;
                    return (
                      <div key={l.chave} style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",
                           borderLeft:`var(--arcd-border-width) solid ${cor}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                        <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"flex-start"}}>
                          <div style={{minWidth:0,flex:1}}>
                            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",textTransform:"capitalize"}}>{l.nome}</p>
                            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-0)"}}>
                              lançado {l.qtd.toLocaleString("pt-BR",{maximumFractionDigits:1})} m²
                              {" - "}esperado ~{l.esperado.toLocaleString("pt-BR",{maximumFractionDigits:0})} m²
                            </p>
                          </div>
                          <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor,flexShrink:0}}>
                            {l.difPct > 0 ? "+" : ""}{fmtPct(l.difPct,0)}
                          </span>
                        </div>
                        {l.status !== "ok" && (
                          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:"var(--arcd-line-height-normal)"}}>{l.obs}</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-2)",lineHeight:"var(--arcd-line-height-normal)"}}>
                  A conferência é um alerta, não uma regra: projetos com pé-direito alto, muitos
                  vazios ou sacadas fogem dos fatores médios. Você decide o que ajustar.
                </p>
              </>
            )}
          </div>
        )}
      </>

      {basesPainelAberto&&<>
      {/* Cadastro/importação de bases (SINAPI/ORSE) é exclusivo do
          administrador agora, em BasesPrecoAdmin (Central do Administrador).
          Aqui fica só pesquisa, vínculo a uma base já cadastrada e reprecificação -
          disponível para qualquer usuário com acesso ao orçamento. O painel abre
          pelo chip "Bases e preços" da barra de abas. */}
      <div className="budget-panel" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
          <div style={{minWidth:0,flex:1}}>
            <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Bases de referência no Supabase <span style={{fontWeight:"var(--arcd-font-weight-regular)",color:"var(--arcd-text-secondary)"}}>· {contar(basesConsolidadas.length,"base única","bases únicas")}</span></p>
            <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>Vincule SINAPI e ORSE ao mesmo orçamento e atualize os preços pelos códigos já lançados.</p>
          </div>
          <Btn size="sm" v="success" disabled={atualizandoPrecos || basesVinculadas.length===0} onClick={atualizarPrecosVinculados}>
            {atualizandoPrecos ? "Atualizando..." : "Atualizar preços dos itens"}
          </Btn>
        </div>
        {basesCarregando ? <LoadingState label="bases cadastradas"/>
        : basesVinculadas.length > 0 ? (
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
            {basesVinculadas.map(base => { const cor=base.fonte==="ORSE"?C.purple:C.blue; return (
              <div key={base.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",background:`${cor}0B`,border:`var(--arcd-border-width) solid ${cor}3D`,padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)"}}>
                <div style={{minWidth:0}}>
                  <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor}}>{base.fonte} · {base.dataBase}{base.uf?` · ${base.uf}`:""}</p>
                  <p title={base.arquivo} style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{base.fonte==="ORSE"?"Pesquisa oficial CEHOP":`${base.total.toLocaleString("pt-BR")} composições no Supabase`}{base.arquivo?` · ${base.arquivo}`:""}</p>
                </div>
                {ehAdmin&&<StandardButton variant="secondary" onClick={()=>desvincularBase(base)} title="Desvincular" size="icon">×</StandardButton>}
              </div>); })}
          </div>
        ) : <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) dashed var(--arcd-border-default)",padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)"}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma base do Supabase vinculada a este orçamento.</p></div>}

        {basesDisponiveis.length>0 && <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:"var(--arcd-space-2)",alignItems:"end"}}><Sel label="Vincular uma base já cadastrada" value={baseParaVincular} onChange={setBaseParaVincular} options={[{v:"",l:"Selecione"},...basesDisponiveis.map(base=>({v:base.id,l:`${base.fonte} ${base.dataBase}${base.uf?` · ${base.uf}`:""} · ${base.total||"oficial"}`}))]}/><Btn size="sm" v="info" disabled={!baseParaVincular} onClick={vincularBaseExistente}>Vincular</Btn></div>}
        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>Ao alterar um código na linha, fonte, descrição, unidade e custo unitário são consultados e atualizados automaticamente. Cadastro de novas bases é feito pelo administrador em Central do Administrador → Bases de preço.</p>
        {(data.baseFavoritos||[]).length > 0 && (
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",paddingTop:"var(--arcd-space-2)",borderTop:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
            {contar((data.baseFavoritos||[]).length,"composição","composições")} na sua base de favoritos (sempre disponível, sem depender de nenhuma base vinculada)
          </p>
        )}
      </div>
      </>}


      {!obraIdFixo && orcAba === "orcamento" && renderPlanilha()}

      {false&&<>
      {/*  CURVA ABC  */}
      <div style={{background:"var(--arcd-surface-page)",border:"1.5px solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",overflow:"hidden",boxShadow:`0 1px 4px ${C.shadow}`}}>
        <StandardButton variant="secondary" onClick={()=>setAbcAberta(a=>!a)}
                className="w-full justify-between" aria-expanded={abcAberta}>
          <div>
            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Análise de Pareto</p>
            <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-0)"}}>Curva ABC</p>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
            {abc && abc.itens.length>0 && (
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textAlign:"right"}}>
                <b style={{color:CLASSE_ABC.A.cor}}>{abc.resumo[0].qtd} itens</b> = {abc.resumo[0].pctValor.toFixed(1)}% do custo
              </p>
            )}
            <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{abcAberta ? "-" : "+"}</span>
          </div>
        </StandardButton>

        {abcAberta && (!abc || abc.itens.length===0) && (
          <div style={{padding:"var(--arcd-space-4)",textAlign:"center"}}>
            <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
              A curva ABC precisa de itens com quantidade e preço.<br/>Adicione composições ao orçamento para vê-la.
            </p>
          </div>
        )}

        {abcAberta && abc && abc.itens.length>0 && (() => {
          const listaAbc = abcFiltro==="todas" ? abc.itens : abc.itens.filter(i=>i.classe===abcFiltro);
          const grafico  = abc.itens.slice(0, 20).map(i => ({
            nome: (i.descricao||"").slice(0,28) + ((i.descricao||"").length>28?"…":""),
            custo: Number(i.custoDireto.toFixed(2)),
            acum:  Number(i.pctAcum.toFixed(1)),
            cor:   CLASSE_ABC[i.classe].cor,
          }));
          return (
            <div style={{padding:"var(--arcd-space-3) var(--arcd-space-4)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

              {/* Resumo por classe */}
              <div style={{display:"grid",gridTemplateColumns:cols(1,3,3),gap:"var(--arcd-space-2)"}}>
                {abc.resumo.map(r => (
                  <StandardButton variant="secondary" key={r.classe} onClick={()=>setAbcFiltro(f=>f===r.classe?"todas":r.classe)}
                          className="justify-start">
                    <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:"var(--arcd-space-1)"}}>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:r.cor}}>Classe {r.classe}</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{r.qtd} item(ns)  {r.pctItens.toFixed(0)}%</p>
                    </div>
                    <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{r.pctValor.toFixed(1)}%</p>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-0)"}}>{fmt(r.custoDireto)} de custo direto</p>
                  </StandardButton>
                ))}
              </div>

              {/* Grafico: barras = custo, linha = % acumulado */}
              <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-2) var(--arcd-space-1)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",paddingLeft:"var(--arcd-space-1)",marginBottom:"var(--arcd-space-1)"}}>
                  20 itens de maior custo  linha = % acumulado
                </p>
                <div style={{height:250}}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={grafico} margin={{top:4,right:8,left:0,bottom:4}}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.line}/>
                      <XAxis dataKey="nome" tick={false} axisLine={{stroke:C.border}} height={6}/>
                      <YAxis yAxisId="l" tick={{fontSize:"var(--arcd-type-label)",fill:C.muted}} axisLine={false} tickLine={false}
                             tickFormatter={v=>`${Math.round(v/1000)}k`}/>
                      <YAxis yAxisId="r" orientation="right" domain={[0,100]} tick={{fontSize:"var(--arcd-type-label)",fill:C.muted}}
                             axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`}/>
                      <Tooltip
                        contentStyle={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:"var(--arcd-radius-control)",fontSize:"var(--arcd-type-body)"}}
                        formatter={(v,n)=> n==="acum" ? [`${v}%`,"Acumulado"] : [fmt(v),"Custo direto"]}/>
                      <Bar yAxisId="l" dataKey="custo" radius={[3,3,0,0]}>
                        {grafico.map((g,i)=><Cell key={i} fill={g.cor}/>)}
                      </Bar>
                      <Line yAxisId="r" type="monotone" dataKey="acum" stroke={C.yellow} strokeWidth={2} dot={false}/>
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Controles */}
              <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:"var(--arcd-space-2)",justifyContent:"space-between"}}>
                <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer"}}>
                  <div onClick={()=>setAbcAgrupar(v=>!v)}
                       style={{width:18,height:18,borderRadius:"var(--arcd-radius-control)",flexShrink:0,cursor:"pointer",
                               border:`2px solid ${abcAgrupar?"var(--arcd-success-text)":"var(--arcd-text-secondary)"}`,background:abcAgrupar?"var(--arcd-success-text)":"transparent",
                               display:"flex",alignItems:"center",justifyContent:"center"}}>
                    {abcAgrupar && <span style={{color:"var(--arcd-text-inverse)",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>ok</span>}
                  </div>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)"}}>Agrupar o mesmo código somado entre etapas</p>
                </label>
                {abcFiltro!=="todas" && (
                  <StandardButton variant="secondary" onClick={()=>setAbcFiltro("todas")}>
                    Mostrando classe {abcFiltro}  limpar filtro
                  </StandardButton>
                )}
              </div>

              {/* Tabela */}
              <div style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",overflow:"hidden"}}>
                <div className="scroll-x" style={{maxHeight:360,overflowY:"auto"}}>
                  <table className="arcd-data-table__table" style={{width:"100%",borderCollapse:"collapse",minWidth:660}}>
                    <thead className="arcd-sticky-table-header" style={{zIndex:1}}>
                      <tr style={{background:"var(--arcd-surface-muted)"}}>
                        {["#","Cl.","Código","Descrição","Un.","Qtd.","Custo direto","% item","% acum."].map((h,i)=>(
                          <th key={h} style={{padding:"var(--arcd-space-2)",textAlign:i>=4?"right":"left",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",
                                              color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",
                                              borderBottom:"1.5px solid var(--arcd-border-default)",whiteSpace:"nowrap"}}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {listaAbc.map(i => (
                        <tr key={`${i.codigo}-${i.ordem}`} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-secondary)"}}>{i.ordem}</td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)"}}>
                            <span style={{display:"inline-block",minWidth:17,textAlign:"center",padding:"var(--arcd-space-0) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)",
                                          background:`${CLASSE_ABC[i.classe].cor}18`,color:CLASSE_ABC[i.classe].cor,
                                          fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{i.classe}</span>
                          </td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-muted)",whiteSpace:"nowrap"}}>{i.codigo||"-"}</td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-primary)",minWidth:230}}>
                            {i.descricao}
                            {i.ocorrencias>1 && (
                              <span style={{marginLeft:"var(--arcd-space-1)",fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>({i.ocorrencias}x)</span>
                            )}
                          </td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",color:"var(--arcd-text-secondary)"}}>{i.unidade}</td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",color:"var(--arcd-text-muted)",whiteSpace:"nowrap"}}>
                            {i.quantidade.toLocaleString("pt-BR",{maximumFractionDigits:2})}
                          </td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",whiteSpace:"nowrap"}}>{fmt(i.custoDireto)}</td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",color:"var(--arcd-text-secondary)"}}>{i.pct.toFixed(2)}%</td>
                          <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:CLASSE_ABC[i.classe].cor}}>{i.pctAcum.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
                Classe A: itens até 80% do custo acumulado  B: até 95%  C: o restante.
                Os valores são de <b>custo direto</b>, sem BDI. Negociar preço nos itens A
                move o orçamento; nos itens C, quase não muda.
              </p>
            </div>
          );
        })()}
      </div>

      {/* Importar planilha do orçamento (código + qtd) */}
      <div style={{background:"var(--arcd-surface-page)",border:"1.5px solid var(--arcd-border-default)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-4)",boxShadow:`0 1px 4px ${C.shadow}`}}>
        <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-half)"}}>Importar planilha do orçamento</p>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginBottom:"var(--arcd-space-2)",lineHeight:"var(--arcd-line-height-normal)"}}>
          A planilha precisa das colunas <b>Código</b> e <b>Qtd.</b> - descrição, unidade e preço
          vêm da base {orc.fonte} já carregada, na data-base deste orçamento.
          {basePorCodigo.size === 0
            ? <span style={{color:"var(--arcd-danger-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}> Nenhuma referência carregada. A prévia mostrará os preços como pendentes.</span>
            : <> Base ativa: <b>{basePorCodigo.size.toLocaleString("pt-BR")}</b> códigos.</>}
        </p>
        <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-2)",alignItems:"center"}}>
          <FilePicker buttonLabel="Importar planilha" accept=".xlsx,.xls" disabled={budgetIsImmutable(orc)||impLoad} onChange={e=>{ importarOrcamentoXLSX(e.target.files?.[0]); e.target.value=""; }} style={{display:"inline-block",opacity: budgetIsImmutable(orc) || impLoad ? .5 : 1}}></FilePicker>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
            Use o <b>Excel padrão</b> abaixo como modelo do layout.
          </p>
        </div>
      </div>

      </>}

      {/* Importação compartilhada pelas abas Orçamento e Insumos. */}
      {/* Modal: confirmar onde está cada coluna antes de qualquer linha ser lida */}
      {colMapModal && (() => {
        const { headerRow, rows, hIdx, col } = colMapModal;
        const primeiraLinha = rows[hIdx+1] || [];
        const opcoesColuna = [
          { v:"", l:"Não usar" },
          ...headerRow.map((cel,j) => ({ v:String(j), l:`${String(cel||"").trim()||"(vazio)"}  →  ${String(primeiraLinha[j] ?? "").slice(0,32)}` })),
        ];
        const setCol = (chave,valor) => setColMapModal(m => ({ ...m, col:{ ...m.col, [chave]: valor==="" ? undefined : Number(valor) } }));
        const campos = [
          { k:"codigo",    l:"Código",      obrig:true  },
          { k:"descricao", l:"Descrição",   obrig:true  },
          { k:"qtd",       l:"Quantidade",  obrig:true  },
          { k:"preco",     l:"Custo unitário sem BDI",obrig:false },
          { k:"bdi",       l:"BDI",         obrig:false },
          { k:"precoComBdi",l:"Preço unitário com BDI",obrig:false },
          { k:"total",     l:"Total informado",obrig:false },
          { k:"fonte",     l:"Fonte",       obrig:false },
          { k:"tipo",      l:"Tipo",        obrig:false },
          { k:"unidade",   l:"Unidade",     obrig:false },
          { k:"ordem",     l:"Numeração da etapa",obrig:false },
          { k:"nivel",     l:"Nível da etapa",obrig:false },
        ];
        return (
          <Modal title="Onde está cada coluna?" onClose={()=>{if(!impLoad)setColMapModal(null);}} wide>
            <HelpButton pageId="orc_estrutura" allowedTabs={['orc']} label="Ajuda da hierarquia"/>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
              <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
                Confira as colunas sugeridas. Mapeie os valores disponíveis para comparar o Excel com o recálculo e a referência.
              </p>
              <div style={{display:"grid",gridTemplateColumns:cols(1,2,2),gap:"var(--arcd-space-2)"}}>
                {campos.map(c => (
                  <Select key={c.k} label={`${c.l}${c.obrig?" *":""}`} value={col[c.k]===undefined?"":String(col[c.k])}
                       onChange={e=>setCol(c.k,e.target.value)}>{opcoesColuna.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}</Select>
                ))}
              </div>
              {col.bdi!==undefined&&<Select label="Formato do BDI numérico" value={colMapModal.bdiFormat??detectarFormatoBdi(rows,hIdx,col,parseBR)}
                onChange={event=>setColMapModal(previous=>({...previous,bdiFormat:event.target.value}))}>
                <option value="pontos">Percentual em pontos (22,12 = 22,12%)</option>
                <option value="decimal">Fração decimal (0,2212 = 22,12%)</option>
              </Select>}
              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
                <Btn v="ghost" disabled={impLoad} onClick={()=>setColMapModal(null)} full>Cancelar</Btn>
                <Btn onClick={confirmarMapeamentoImportacao} disabled={impLoad} full><Ic n="check"/> {impLoad?'Consultando referências…':'Confirmar e continuar'}</Btn>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* Modal: conferir a importação antes de aplicar */}
      {impModal && (() => {
        const hierarchyError=budgetImportHierarchyError(impModal.linhas);
        const stageRows=impModal.linhas.filter(l=>l.kind==='etapa');
        const hasSelection=impModal.linhas.some(row=>row.kind==='item'&&(impModal.incluirPend||!importacaoComPendencia(row)));
        return (
          <Modal title="Conferir importação" panelClass="budget-import-preview" onClose={()=>{if(!impSaving)setImpModal(null);}} wide footer={<>
            <StandardButton variant="outline" disabled={impSaving} onClick={()=>setImpModal(null)}>Cancelar</StandardButton>
            <StandardButton variant="secondary" disabled={impSaving} onClick={()=>{setColMapModal(impModal.mapping);setImpModal(null);}}>Rever colunas</StandardButton>
            <StandardButton disabled={impSaving||!!hierarchyError||!hasSelection} onClick={aplicarImportacao}>{impSaving?'Importando…':'Importar'}</StandardButton>
          </>}>
            <HelpButton pageId="orc_estrutura" allowedTabs={['orc']} label="Ajuda da hierarquia"/>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
              <p>{impModal.mapping.fileName} · Aba {impModal.mapping.sheetName}</p>
              {impModal.warnings.map(warning=><Alert key={warning} variant="warning"><AlertDescription>{warning} Confira os itens sem referência.</AlertDescription></Alert>)}
              {(hierarchyError||impModal.error)&&<Alert variant="warning"><AlertDescription>{hierarchyError||impModal.error}</AlertDescription></Alert>}
              <details className="memory-disclosure">
                <summary>Hierarquia da planilha · {contar(stageRows.length,'etapa','etapas')}</summary>
                <ul>{stageRows.slice(0,50).map(row=><li key={row._i}>{`Linha ${row._i} · Nível ${row.nivel}${row.ordem?` · ${row.ordem}`:''} · ${row.nome}`}</li>)}</ul>
                {stageRows.length>50&&<p>Exibindo as primeiras 50 etapas. Confira a planilha completa antes de importar.</p>}
              </details>
              {[
                { k:"incluirPend", t:"Importar também as linhas com pendência",
                  s:"Inclui serviços sem quantidade ou sem preço de referência aplicável, com o campo pendente zerado. Desmarque para importar apenas os serviços com referência, preço e quantidade." },
                { k:"substituir", t:"Substituir o conteúdo atual do orçamento",
                  s:"Apaga etapas e itens já lançados neste orçamento. Desmarcado, a planilha é somada ao que existe." },
              ].map(o => (
                <div key={o.k}>
                  <Checkbox label={o.t} aria-describedby={`import-${o.k}`} checked={impModal[o.k]} disabled={impSaving} onChange={e=>setImpModal(m=>({...m,[o.k]:e.target.checked}))}/>
                  <p id={`import-${o.k}`}>{o.s}</p>
                </div>
              ))}
              <BudgetImportComparison linhas={impModal.linhas} bdi={impModal.bdi} incluirPend={impModal.incluirPend}/>
            </div>
          </Modal>
        );
      })()}

      {orcAba==="insumos" && <>
      {/* Exportar */}
      <div style={{display:"grid",gridTemplateColumns:cols("1fr 1fr","1fr 1fr","200px 200px"),gap:"var(--arcd-space-2)"}}>
        <Btn onClick={exportPDF}  v="danger"  full><Ic n="file"/> PDF</Btn>
        <Btn onClick={exportXLSX} v="success" full><Ic n="download"/> Excel completo</Btn>
        <Btn onClick={exportXLSXExportado} v="success" full><Ic n="download"/> Excel padrão</Btn>
        <Btn onClick={exportXLSXCurvaABC} v="ghost" full><Ic n="download"/> Curva ABC</Btn>
      </div>
      </>}

      {/* Modal: BDI - Acórdão 2622/2013-TCU */}
      {editMetaModal && (
        <Modal title="Editar dados do orçamento" onClose={()=>setEditMetaModal(false)} wide footer={<>
          <Btn v="ghost" onClick={()=>setEditMetaModal(false)}>Cancelar</Btn>
          <Btn onClick={salvarDadosOrc}><Ic n="check"/> Salvar dados</Btn>
        </>}>
          <div className="mrc-dialog-fields">
            <Inp label="Nome do orçamento *" value={form.nome} onChange={F("nome")}/>
            <Inp label="Descrição" value={form.descricao||""} onChange={F("descricao")} multiline placeholder="Escopo, objetivo ou observações do orçamento"/>
            <Sel label="Obra vinculada" value={form.obraId} onChange={F("obraId")}
              options={[{v:"",l:"- Nenhuma -"},...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
            <div className="mrc-dialog-fields__row">
              <Inp label="Cliente" value={form.cliente} onChange={F("cliente")}/>
              <Inp label="Área construída (m²)" type="number" value={form.areaM2} onChange={F("areaM2")}/>
              <Inp label="Local / Endereço" value={form.local} onChange={F("local")}/>
              <Inp label="UF" value={form.uf} onChange={F("uf")}/>
              <Sel label="Fonte" value={form.fonte} onChange={F("fonte")} options={[
                {v:"SINAPI",l:"SINAPI"},{v:"ORSE",l:"ORSE"},{v:"MISTO",l:"Misto (SINAPI + ORSE)"},{v:"EXTERNO",l:"Externo / Cotações"},
              ]}/>
              <Inp label="Data-base" value={form.dataBase} onChange={F("dataBase")} placeholder="Ex.: mai/2026"/>
              <Inp label="BDI (%)" type="number" value={form.bdi} onChange={F("bdi")}/>
              <Sel label="Status" value={form.status||"rascunho"} onChange={F("status")} options={[
                {v:"rascunho",l:"Rascunho"},{v:"revisao",l:"Em revisão"},{v:"enviado",l:"Enviado"},
              ]}/>
            </div>
            <label style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",cursor:"pointer",padding:"var(--arcd-space-2) var(--arcd-space-3)",background:form.desonerado?"color-mix(in srgb, var(--arcd-success-text) 3%, transparent)":"var(--arcd-surface-muted)",borderRadius:"var(--arcd-radius-control)",border:`1.5px solid ${form.desonerado?"var(--arcd-success-text)"+"55":"var(--arcd-border-default)"}`}}>
              <ChoiceControl type="checkbox" checked={form.desonerado!==false} onChange={e=>F("desonerado")(e.target.checked)}/>
              <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Encargos desonerados</span>
            </label>
          </div>
        </Modal>
      )}

      {bdiModal && bdiP && (() => {
        const r   = calcBDI(bdiP);
        const sit = situacaoBDI(r.bdi, bdiTipo);
        const t   = BDI_TCU.find(x => x.v === bdiTipo) || BDI_TCU[0];
        const P   = k => v => setBdiP(p => ({ ...p, [k]: v }));

        // Campo compacto de percentual
        // A faixa de cada componente vem de BDI_COMPONENTES_EDIF, não de texto
        // solto: os números do hint e os da validação passam a ser os mesmos.
        // A tabela do acórdão é de EDIFICAÇÕES - para os outros tipos de obra o
        // que o TCU audita é o BDI total, então a baliza por componente só
        // aparece quando o tipo escolhido é "edificios".
        // Funcao de render (nao componente): declarada aqui dentro, um
        // componente seria recriado a cada tecla e o campo perderia o foco.
        const pct = (label, k, hint) => {
          const ref  = bdiTipo === "edificios" ? BDI_COMPONENTES_EDIF[k] : null;
          const val  = Number(bdiP[k] || 0);
          const fora = ref && val > 0 && (val < ref.q1 || val > ref.q3);
          const dica = hint || (ref ? `TCU edif.: ${f2p(ref.q1)} - ${f2p(ref.q3)}` : null);
          return (
            <label key={k} style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}>
              <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",letterSpacing:"var(--arcd-letter-spacing-body)"}}>{label}</span>
              <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}>
                <StandardInput type="number" step="0.01" value={bdiP[k]}
                  onChange={e => P(k)(e.target.value)}
                  style={{width:"100%",background:"var(--arcd-surface-page)",
                          border:`1.5px solid ${fora ? "var(--arcd-warning-text)" : "var(--arcd-border-default)"}`,color:"var(--arcd-text-primary)",
                          padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",fontSize:"var(--arcd-type-control)",outline:"none",
                          fontFamily:"var(--arcd-font-sans)"}}/>
                <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>%</span>
              </div>
              {dica && (
                <span style={{fontSize:"var(--arcd-type-caption)",color: fora ? "var(--arcd-warning-text)" : "var(--arcd-text-secondary)"}}>
                  {fora ? "! " : ""}{dica}
                </span>
              )}
            </label>
          );
        };

        return (
          <Modal title="BDI - Acórdão 2622/2013 (TCU)" onClose={()=>setBdiModal(false)} wide>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>

              {/* Abas */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-1)"}}>
                {[["faixa","Faixa referencial"],["detalhado","Cálculo detalhado"]].map(([v,l])=>(
                  <StandardButton variant="secondary" key={v} onClick={()=>setBdiAba(v)}>{l}</StandardButton>
                ))}
              </div>

              {/* Tipo de obra - comum às duas abas */}
              <Sel label="Tipo de obra (define a faixa auditável)" value={bdiTipo} onChange={setBdiTipo}
                options={BDI_TCU.map(x=>({v:x.v,l:x.l}))}/>

              {/*  ABA: FAIXA REFERENCIAL  */}
              {bdiAba === "faixa" && (<>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
                  O TCU não fixa um BDI: fixa um <strong style={{color:"var(--arcd-text-primary)"}}>intervalo</strong>.
                  Dentro dele, o valor é aceito sem questionamento. Fora, é preciso justificar tecnicamente.
                </p>

                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"var(--arcd-space-2)"}}>
                  {[
                    ["1º Quartil", t.q1,  C.blue,   "Mínimo aceitável"],
                    ["Médio",      t.med, C.yellow, "Referência usual"],
                    ["3º Quartil", t.q3,  C.orange, "Máximo aceitável"],
                  ].map(([l,val,cor,sub])=>{
                    const atual = Math.abs(Number(orc.bdi) - val) < 0.005;
                    return (
                      <StandardButton variant="secondary" key={l} onClick={()=>aplicarBDI(val, bdiTipo, null)}>
                        <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>{l}</p>
                        <p style={{fontFamily:"var(--arcd-font-sans)",fontVariantNumeric:"tabular-nums",fontSize:"var(--arcd-type-section-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor,marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>
                          {fmtPct(val,2)}
                        </p>
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{sub}</p>
                        {atual && <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor,marginTop:"var(--arcd-space-half)",display:"flex",alignItems:"center",justifyContent:"center",gap:"var(--arcd-space-half)"}}><Ic n="check" s={10} color={cor}/> EM USO</p>}
                      </StandardButton>
                    );
                  })}
                </div>

                <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
                    Estes valores são o BDI <strong>total</strong>. Se você precisa demonstrar a
                    memória de cálculo (comum em perícia e em obra pública), use a aba
                    <strong style={{color:"var(--arcd-text-primary)"}}> Cálculo detalhado</strong>.
                  </p>
                </div>
              </>)}

              {/*  ABA: CÁLCULO DETALHADO  */}
              {bdiAba === "detalhado" && (<>
                <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginBottom:"var(--arcd-space-half)"}}>Fórmula do TCU</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",fontFamily:"var(--arcd-font-mono)",lineHeight:"var(--arcd-line-height-normal)"}}>
                    BDI = [ (1+AC+S+R+G) x (1+DF) x (1+L)  (1I) ]  1
                  </p>
                </div>

                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Componentes</p>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
                  {pct("AC - Administração Central", "ac")}
                  {pct("S - Seguro", "seguro")}
                  {pct("R - Risco", "risco")}
                  {pct("G - Garantia", "garantia", "Opcional")}
                  {pct("DF - Despesas Financeiras", "df")}
                  {pct("L - Lucro", "lucro")}
                </div>

                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",marginTop:"var(--arcd-space-half)"}}>
                  I - Tributos sobre o faturamento
                </p>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-2)"}}>
                  {pct("PIS", "pis", "Cumulativo: 0,65")}
                  {pct("COFINS", "cofins", "Cumulativo: 3,00")}
                  {pct("ISS", "iss", "Municipal: 2,00 - 5,00")}
                  {pct("CPRB", "cprb", "Só na folha desonerada: 4,50")}
                </div>

                {/* Coerência CPRB x tabela escolhida */}
                {(() => {
                  const usaDes = orc.desonerado !== false;
                  const temCprb = Number(bdiP.cprb || 0) > 0;
                  if (usaDes && !temCprb) return (
                    <div style={{background:"color-mix(in srgb, var(--arcd-warning-text) 6%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 27%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>! Orçamento desonerado sem CPRB</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>
                        Você escolheu a tabela <strong>desonerada</strong>, então a empresa recolhe CPRB (4,5% sobre a
                        receita) - e isso precisa estar nos tributos do BDI. Deixar em zero subestima o BDI.
                      </p>
                    </div>
                  );
                  if (!usaDes && temCprb) return (
                    <div style={{background:"color-mix(in srgb, var(--arcd-warning-text) 6%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 27%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>! Orçamento não desonerado com CPRB</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>
                        A tabela é <strong>não desonerada</strong> (encargos já na folha), logo não há CPRB.
                        Mantê-la infla o BDI indevidamente.
                      </p>
                    </div>
                  );
                  return null;
                })()}

                {/* Resultado */}
                <div style={{background:`${sit.cor}0A`,border:`2px solid ${sit.cor}`,borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-3) var(--arcd-space-4)"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <div>
                      <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)"}}>BDI calculado</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Tributos (I) = {fmtPct(r.tributos,2)}</p>
                    </div>
                    <p style={{fontFamily:"var(--arcd-font-mono)",fontVariantNumeric:"tabular-nums",fontSize:"var(--arcd-type-page-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:sit.cor,lineHeight:"var(--arcd-line-height-normal)"}}>
                      {r.erro ? "-" : fmtPct(r.bdi,2)}
                    </p>
                  </div>
                  <div style={{marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",borderTop:`var(--arcd-border-width) solid ${sit.cor}33`}}>
                    <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:sit.cor}}>
                      {sit.st==="dentro" ? "Dentro da faixa TCU" : sit.st==="acima" ? "Acima do 3º quartil" : "Abaixo do 1º quartil"}
                    </p>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:"var(--arcd-line-height-normal)"}}>
                      {r.erro || sit.msg}
                    </p>
                    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>
                      Faixa para <strong>{t.l.toLowerCase()}</strong>: {t.q1}% (1ºQ)  {t.med}% (médio)  {t.q3}% (3ºQ)
                    </p>
                  </div>
                </div>

                <Btn v="primary" full disabled={!!r.erro}
                  onClick={()=>aplicarBDI(r.bdi, bdiTipo, bdiP)}>
                  <Ic n="check"/> Aplicar {r.erro ? "" : fmtPct(r.bdi,2)} ao orçamento
                </Btn>
              </>)}

              <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",textAlign:"center",lineHeight:"var(--arcd-line-height-normal)"}}>
                Faixas do Acórdão 2622/2013-TCU-Plenário. Confira sempre contra a íntegra do
                acórdão antes de usar em processo.
              </p>
            </div>
          </Modal>
        );
      })()}

      {/* Modal: nova etapa / subnível / renomear */}
      {etapaModal && (
        <Modal
          title={etapaModal.modo==="editar" ? "Editar etapa e posição"
               : etapaModal.modo==="sub"    ? "Novo subnível"
               : "Nova etapa"}
          onClose={()=>{if(!stageSaving){setEtapaModal(null);setEtapaNome("");}}}
        >
          <HelpButton pageId="orc_estrutura" allowedTabs={['orc']} label="Ajuda da hierarquia"/>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            {etapaModal.modo==="editar" && <>
              <Inp label="Posição na lista" type="number" value={etapaModal.position}
                onChange={position=>setEtapaModal(current=>({...current,position}))}/>
              <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>Para mover a etapa 16 para o lugar da 7, informe 7. As demais etapas serão renumeradas automaticamente.</p>
              <Sel label="Etapa superior" value={etapaModal.paiId}
                onChange={paiId=>setEtapaModal(current=>({...current,paiId,position:1}))}
                options={[{v:"",l:"Nível 1 · Etapa principal"},
                  ...achatarArvore(calc.arvore).filter(row=>row.tipo==="etapa" && row.nivel<MAX_NIVEL && !idsDaSubarvore(orc.etapas,etapaModal.etapa.id).includes(row.id))
                    .map(row=>({v:row.id,l:`Dentro de ${row.codigo} · ${row.nome} (nível ${row.nivel+1})`}))]}/>
              <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>Os itens e subetapas serão movidos juntos. A numeração será atualizada e os vínculos da memória serão preservados.</p>
            </>}
            {etapaModal.paiId && (() => {
              const pai = orc.etapas.find(e=>e.id===etapaModal.paiId);
              const nivelPai = nivelDaEtapa(orc.etapas, etapaModal.paiId);
              return (
                <div style={{background:"var(--arcd-surface-muted)",border:"1.5px solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",fontWeight:"var(--arcd-font-weight-semibold)",letterSpacing:"var(--arcd-letter-spacing-body)"}}>Dentro de</p>
                  <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginTop:"var(--arcd-space-half)"}}>{pai?.nome}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                    Será o nível {nivelPai+1} de {MAX_NIVEL}
                  </p>
                </div>
              );
            })()}
            <Inp label="Nome da etapa *" value={etapaNome} onChange={setEtapaNome}
              placeholder={etapaModal.modo==="sub" ? "Ex.: Alvenaria de vedação" : "Ex.: PAREDES E PAINÉIS"}/>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <StandardButton variant="outline" disabled={stageSaving} onClick={()=>{setEtapaModal(null);setEtapaNome("");}}>Cancelar</StandardButton>
              <StandardButton disabled={stageSaving} onClick={salvarEtapa}>{stageSaving?'Salvando…':'Salvar'}</StandardButton>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: buscar composição */}
      {buscaModal && (
        <Modal title="Adicionar item à etapa" onClose={()=>{setBuscaModal(false);setBusca("");}} wide>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            <Sel label="Etapa que recebe o item" value={etapaAlvo} onChange={setEtapaAlvo}
              options={[{v:"",l:"Selecione uma etapa"},...achatarArvore(calc.arvore).filter(r=>r.tipo==="etapa").map(r=>({v:r.id,l:`${r.codigo} · ${r.nome}`}))]}/>
            <Inp label="Buscar por código ou descrição" value={busca} onChange={setBusca}
              placeholder={temBasePesquisa ? "Ex.: 93358, alvenaria, contrapiso..." : "Vincule uma base ou use seus favoritos"}/>

            {!temBasePesquisa && (
              <div style={{background:"var(--arcd-surface-muted)",border:"1.5px solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-4)",textAlign:"center"}}>
                <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)"}}>Nenhuma base vinculada. Cadastre ou vincule uma base SINAPI/ORSE neste orçamento.</p>
              </div>
            )}
            {buscaRemotaLoading && <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Pesquisando nas bases vinculadas...</p>}
            {buscaRemotaAviso && <div style={{background:"color-mix(in srgb, var(--arcd-warning-text) 4%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 27%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)"}}>{buscaRemotaAviso}</p></div>}

            {!busca && baseBusca.some(i=>i._fav) && (
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:"var(--arcd-letter-spacing-body)",display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}><Ic n="star" s={11} color={C.yellow}/> Seus favoritos</p>
            )}

            <div style={{maxHeight:340,overflowY:"auto",display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
              {resultados.map((r,i)=>(
                <StandardButton variant="secondary" key={`${r.codigo}-${i}`} onClick={()=>{setQtdModal(r);setQtd("");setBuscaModal(false);}} className="shrink-0 justify-start text-left">
                  <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"flex-start",flex:1,minWidth:0}}>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",lineHeight:"var(--arcd-line-height-normal)"}}>{r.descricao}</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",display:"flex",alignItems:"center",gap:"var(--arcd-space-half)",flexWrap:"wrap"}}>
                        {r._fav && <Ic n="star" s={9} color={C.yellow}/>}
                        <span style={{fontWeight:"var(--arcd-font-weight-semibold)",color:r.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{r.fonte||"SINAPI"}</span>
                        {" "}{r.codigo}  {r.unidade}
                        {r.dataBase?` · ${r.dataBase}`:""}{r.uf?` · ${r.uf}`:""}
                      </p>
                    </div>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",flexShrink:0}}>{fmt(precoDoItem(r, orc))}</p>
                  </div>
                </StandardButton>
              ))}
              {busca.trim().length>=2 && resultados.length===0 && !buscaRemotaLoading && (
                <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",textAlign:"center",padding:"var(--arcd-space-4)"}}>Nenhum resultado para "{busca}".</p>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: quantidade */}
      {qtdModal && (
        <Modal title="Quantidade" onClose={()=>{setQtdModal(null);setQtd("");}}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            {(() => {
              const pu = precoDoItem(qtdModal, orc);
              const substituido = precoFoiSubstituido(qtdModal, orc);
              return (<>
                <div style={{background:"var(--arcd-surface-muted)",border:"1.5px solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3)"}}>
                  <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",lineHeight:"var(--arcd-line-height-normal)"}}>{qtdModal.descricao}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)"}}>
                    <span style={{fontWeight:"var(--arcd-font-weight-semibold)",color:qtdModal.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{qtdModal.fonte||"SINAPI"}</span>
                    {" "}{qtdModal.codigo}  {fmt(pu)}/{qtdModal.unidade} <span style={{color:"var(--arcd-text-secondary)"}}>(sem BDI)</span>
                    {qtdModal.dataBase?` · ${qtdModal.dataBase}`:""}{qtdModal.uf?` · ${qtdModal.uf}`:""}
                  </p>
                  {qtdModal.detailUrl && <a href={qtdModal.detailUrl} target="_blank" rel="noreferrer" style={{display:"inline-block",fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",marginTop:"var(--arcd-space-1)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Ver composição oficial</a>}
                  {substituido && (
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",marginTop:"var(--arcd-space-1)",fontWeight:"var(--arcd-font-weight-semibold)"}}>
                      ! Preço {orc.desonerado!==false ? "não desonerado" : "desonerado"} - a coluna escolhida no orçamento está vazia nesta base.
                    </p>
                  )}
                </div>
                <Inp label={`Quantidade (${qtdModal.unidade}) *`} type="number" value={qtd} onChange={setQtd} placeholder="0,00"/>
                {qtd && Number(qtd)>0 && (
                  <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 7%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 27%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:"var(--arcd-space-half)"}}>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Custo direto</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{fmt(Number(qtd)*pu)}</p>
                    </div>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                      <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>Total c/ BDI {orc.bdi}%</p>
                      <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>
                        {fmt(Number(qtd)*pu*(1+Number(orc.bdi||0)/100))}
                      </p>
                    </div>
                  </div>
                )}
              </>);
            })()}
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="ghost" onClick={()=>{setQtdModal(null);setQtd("");}} full>Cancelar</Btn>
              <Btn onClick={addItem} full><Ic n="check"/> Adicionar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {compositionTarget?.budgetId===selOrc && compositionTarget.companyId===activeCompany() &&
        <ApplyBudgetCompositionDialog {...compositionTarget} triggerRef={compositionTrigger} update={update}
          onClose={()=>setCompositionTarget(null)} onApplied={unchanged=>{
            setCompositionTarget(null);
            showToast(unchanged?"Esta versão já está aplicada ao item.":"Composição aplicada somente a este item.");
          }}/>}

      {editItem && (
        <Modal title="Editar item do orçamento" onClose={()=>setEditItem(null)} wide>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
              <Inp label="Código" value={editItem.codigo||""} onChange={v=>setEditItem(x=>({...x,codigo:v}))}/>
              <Inp label="Fonte" value={editItem.fonte||""} onChange={v=>setEditItem(x=>({...x,fonte:v}))}/>
              <Inp label="Descrição *" value={editItem.descricao||""} onChange={v=>setEditItem(x=>({...x,descricao:v}))}/>
              <Inp label="Unidade" value={editItem.unidade||""} onChange={v=>setEditItem(x=>({...x,unidade:v}))}/>
              <Inp label="Quantidade" type="number" value={editItem.quantidade} onChange={v=>setEditItem(x=>({...x,quantidade:v}))}/>
              <Inp label="Preço unitário sem BDI" type="number" value={editItem.precoUnit} onChange={v=>setEditItem(x=>({...x,precoUnit:v}))}/>
            </div>
            <label style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
              <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Composição / memória de preços</span>
              <TextareaControl value={editItem.composicao||""} onChange={e=>setEditItem(x=>({...x,composicao:e.target.value}))}
                placeholder="Material, mão de obra, equipamentos, coeficientes e valores..." rows={5}
                style={{background:"var(--arcd-surface-page)",border:"1.5px solid var(--arcd-border-default)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderRadius:"var(--arcd-radius-control)",fontSize:"var(--arcd-type-control)",outline:"none",resize:"vertical",fontFamily:"var(--arcd-font-sans)"}}/>
            </label>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="ghost" onClick={()=>setEditItem(null)} full>Cancelar</Btn>
              <Btn onClick={salvarItemCompleto} full><Ic n="check"/> Salvar alterações</Btn>
            </div>
          </div>
        </Modal>
      )}

      {externoModal && (
        <Modal title="Nova composição externa / cotação" onClose={()=>setExternoModal(false)} wide>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
              Use para serviços próprios, cotações de fornecedores ou composições que não existem na base SINAPI/ORSE.
            </p>
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-2)"}}>
              <Inp label="Código (opcional)" value={externoForm.codigo} onChange={v=>setExternoForm(f=>({...f,codigo:v}))}/>
              <Inp label="Fonte" value={externoForm.fonte} onChange={v=>setExternoForm(f=>({...f,fonte:v}))} placeholder="EXTERNO ou COTAÇÃO"/>
              <Inp label="Descrição *" value={externoForm.descricao} onChange={v=>setExternoForm(f=>({...f,descricao:v}))}/>
              <Inp label="Unidade *" value={externoForm.unidade} onChange={v=>setExternoForm(f=>({...f,unidade:v}))}/>
              <Inp label="Quantidade *" type="number" value={externoForm.quantidade} onChange={v=>setExternoForm(f=>({...f,quantidade:v}))}/>
              <Inp label="Custo unitário sem BDI *" type="number" value={externoForm.precoUnit} onChange={v=>setExternoForm(f=>({...f,precoUnit:v}))}/>
            </div>
            <label style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
              <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Composição / detalhes da cotação</span>
              <TextareaControl value={externoForm.composicao} onChange={e=>setExternoForm(f=>({...f,composicao:e.target.value}))}
                rows={5} placeholder="Materiais, mão de obra, fornecedor, validade, coeficientes..."
                style={{background:"var(--arcd-surface-page)",border:"1.5px solid var(--arcd-border-default)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2) var(--arcd-space-3)",borderRadius:"var(--arcd-radius-control)",fontSize:"var(--arcd-type-control)",outline:"none",resize:"vertical",fontFamily:"var(--arcd-font-sans)"}}/>
            </label>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="ghost" onClick={()=>setExternoModal(false)} full>Cancelar</Btn>
              <Btn onClick={salvarExterno} full><Ic n="check"/> Adicionar ao orçamento</Btn>
            </div>
          </div>
        </Modal>
      )}
      </>}

      {orcAba==="insumos" && (
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:"var(--arcd-border-width) solid var(--arcd-action-primary)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginBottom:"var(--arcd-space-2)"}}>
              <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>CONSULTA ANALÍTICA DAS BASES</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Pesquise e abra separadamente os insumos ou as composições SINAPI/ORSE vinculadas.</p></div>
              <div style={{display:"flex",gap:"var(--arcd-space-1)"}}>{[["TODOS","TODOS"],["INSUMO","INSUMOS"],["COMPOSICAO","COMPOSIÇÕES"]].map(([valor,label])=><StandardButton variant="secondary" key={valor} onClick={()=>setCompTipoBusca(valor)}>{label}</StandardButton>)}</div>
            </div>
            <Inp value={compBusca} onChange={setCompBusca} placeholder={compTipoBusca==="INSUMO"?"Pesquisar insumo por código ou descrição...":compTipoBusca==="COMPOSICAO"?"Pesquisar composição por código ou descrição...":"Pesquisar insumo ou composição por código ou descrição..."}/>
            {(compBusca.trim().length>=2||compBuscaLoading)&&<div style={{marginTop:"var(--arcd-space-1)",maxHeight:250,overflowY:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}>
              {compBuscaLoading&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",padding:"var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)"}}>PESQUISANDO...</p>}
              {compBuscaAviso&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",padding:"var(--arcd-space-2)"}}>{compBuscaAviso}</p>}
              {compResultados.map((item,index)=><div key={`${item.fonte}-${item.codigo}-${index}`} style={{display:"grid",gridTemplateColumns:"115px minmax(0,1fr) 95px auto",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-2)",borderTop:index?"var(--arcd-border-width) solid var(--arcd-border-default)":"none",alignItems:"center"}}>
                <span><b style={{display:"block",fontSize:"var(--arcd-type-caption)",color:item.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{item.fonte} {item.codigo}</b><small style={{fontSize:"var(--arcd-type-caption)",color:item.tipoItem==="COMPOSICAO"?"var(--arcd-success-text)":"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{item.tipoItem==="COMPOSICAO"?"COMPOSIÇÃO":"INSUMO"}</small></span>
                <span title={item.descricao} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{item.descricao}</span>
                <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",textAlign:"right"}}>{fmt(precoDoItem(item,orc))}/{item.unidade}</span>
                <StandardButton variant="secondary" onClick={()=>analisarItemReferencia(item)}>Analisar</StandardButton>
              </div>)}
              {!compBuscaLoading&&!compResultados.length&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textAlign:"center",padding:"var(--arcd-space-2)"}}>Nenhum resultado.</p>}
            </div>}
          </div>

          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-1)",background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1)"}}>
            {[["insumos","CURVA ABC DE INSUMOS"],["composicoes","CURVA ABC DE COMPOSIÇÕES"]].map(([valor,label])=><StandardButton variant="secondary" key={valor} onClick={()=>{setAbcTipo(valor);setAbcFiltro("todas");setAbcInsumoFiltro("todas");}}>{label}</StandardButton>)}
          </div>

          {abcTipo==="insumos"&&<>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
            <div>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>QUANTITATIVOS DE INSUMOS</p>
              <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Expansão analítica das composições SINAPI, ORSE e próprias conforme as quantidades do orçamento. O que a base não abre em insumos fica marcado como COMPOSIÇÃO e não entra na curva de insumos.</p>
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap"}}>
              <Btn size="sm" v="info" onClick={carregarDetalhesComposicoes} disabled={detalhesLoading}>{detalhesLoading?"CARREGANDO...":"ATUALIZAR INSUMOS"}</Btn>
              <Btn size="sm" v="success" onClick={exportarABCInsumos}>EXCEL</Btn>
            </div>
          </div>
          {detalhesAviso&&<div style={{background:"color-mix(in srgb, var(--arcd-warning-text) 6%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 33%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)"}}>{detalhesAviso}</div>}

          {/* Alerta acionavel: nao basta dizer "faltam N composicoes da fonte X" -
              sem o codigo e a descricao, o administrador nao sabe qual composicao
              especifica precisa ir buscar/importar na base analitica. Ordenada por
              custo para a mais cara (mais urgente) aparecer primeiro. */}
          {composicoesNaoDocumentadas.length>0&&<div style={{background:"color-mix(in srgb, var(--arcd-warning-text) 6%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 40%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-warning-text)"}}>⚠ COMPOSIÇÕES SEM DOCUMENTAÇÃO ANALÍTICA - BUSQUE A COMPOSIÇÃO CORRESPONDENTE</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-half)"}}>
              Estas composições entraram inteiras na curva (marcadas como COMPOSIÇÃO) porque a base vinculada não tem a relação delas com insumos.
              Localize o código na fonte oficial (SINAPI ou ORSE) e reenvie a planilha/tabelas analíticas em Administração → Bases de preço para documentá-las.
            </p>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap",marginTop:"var(--arcd-space-2)"}}>
              {naoAbertasPorFonte.map(linha=>(
                <StandardButton variant="secondary" key={linha.fonte} onClick={()=>{setAbcInsumoTipo("COMPOSICAO");setAbcInsumoFiltro("todas");}}
                  title="Ver só as composições não abertas"
                  className="justify-start text-left">
                  <b style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:linha.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{linha.fonte}</b>
                  <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginLeft:"var(--arcd-space-1)"}}>{contar(linha.qtd,"composição","composições")} · {fmt(linha.custo)}</span>
                </StandardButton>
              ))}
            </div>
            <div style={{marginTop:"var(--arcd-space-2)",maxHeight:180,overflowY:"auto",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 20%, transparent)",borderRadius:"var(--arcd-radius-control)"}}>
              <table className="arcd-data-table__table" style={{width:"100%",borderCollapse:"collapse"}}>
                <thead><tr style={{background:"var(--arcd-surface-page)"}}>{["FONTE","CÓDIGO","DESCRIÇÃO","CUSTO NO ORÇAMENTO"].map(h=><th key={h} className="arcd-sticky-table-header" style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:h==="CUSTO NO ORÇAMENTO"?"right":"left",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",background:"var(--arcd-surface-page)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}</tr></thead>
                <tbody>{composicoesNaoDocumentadas.map(item=><tr key={`${item.fonte}-${item.codigo}`} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                  <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)",color:item.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{item.fonte}</td>
                  <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-primary)"}}>{item.codigo}</td>
                  <td title={item.descricao} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-primary)",maxWidth:320,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{item.descricao}</td>
                  <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-warning-text)"}}>{fmt(item.custo)}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </div>}
          <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-2)"}}>
            {[
              [abcInsumos.qtdInsumos,"INSUMOS CONSOLIDADOS",C.blue],
              [abcInsumos.qtdComposicoes,"COMPOSIÇÕES NÃO ABERTAS",abcInsumos.qtdComposicoes?C.orange:C.green],
              [fmt(abcInsumosCurva.total),abcInsumoTipo==="INSUMO"?"CUSTO EM INSUMOS":abcInsumoTipo==="COMPOSICAO"?"CUSTO EM COMPOSIÇÕES":"CUSTO ANALÍTICO",C.yellow],
              [abcInsumos.semPreco.length,"SEM PREÇO",abcInsumos.semPreco.length?C.red:C.green],
            ].map(([valor,label,cor])=><div key={label} style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:`3px solid ${cor}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
              <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:cor}}>{valor}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-half)"}}>{label}</p>
            </div>)}
          </div>
          {/* Familia primeiro: a curva e recalculada dentro do que voce escolheu. */}
          <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap",alignItems:"center"}}>
            <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",letterSpacing:"var(--arcd-letter-spacing-body)"}}>MOSTRAR</span>
            {[["INSUMO","SÓ INSUMOS"],["COMPOSICAO","SÓ COMPOSIÇÕES"],["TODOS","TUDO JUNTO"]].map(([valor,label])=>(
              <StandardButton variant="secondary" key={valor} onClick={()=>{setAbcInsumoTipo(valor);setAbcInsumoFiltro("todas");}}>{label}</StandardButton>
            ))}
          </div>
          <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap"}}>
            {["todas","A","B","C"].map(classe=><StandardButton variant="secondary" key={classe} onClick={()=>setAbcInsumoFiltro(classe)}>{classe==="todas"?"TODAS":`CLASSE ${classe}`}</StandardButton>)}
          </div>
          <div style={{overflowX:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)"}}>
            <table className="arcd-data-table__table" style={{width:"100%",minWidth:940,borderCollapse:"collapse"}}>
              <thead><tr style={{background:"var(--arcd-surface-muted)"}}>{["CL.","TIPO","FONTE","CÓDIGO","DESCRIÇÃO","UN.","QUANTIDADE","CUSTO UNIT.","CUSTO TOTAL","%","% ACUM."].map(h=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:h.includes("CUSTO")||h.includes("%")||h==="QUANTIDADE"?"right":"left",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
              <tbody>{abcInsumosCurva.itens.filter(item=>abcInsumoFiltro==="todas"||item.classe===abcInsumoFiltro).map(item=><tr key={`${item.tipo}-${item.fonte}-${item.codigo}-${item.unidade}`} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)",color:CLASSE_ABC[item.classe].cor}}>{item.classe}</td>
                <td title={item.tipo==="COMPOSICAO"?"Composição que a base analítica não abriu em insumos":"Insumo"} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)",fontSize:"var(--arcd-type-table)",color:item.tipo==="COMPOSICAO"?"var(--arcd-success-text)":"var(--arcd-warning-text)"}}>{item.tipo==="COMPOSICAO"?"COMPOSIÇÃO":"INSUMO"}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)",color:item.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{item.fonte}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-primary)"}}>{item.codigo}</td>
                <td title={item.descricao} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-primary)",maxWidth:440,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{item.descricao}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-secondary)"}}>{item.unidade}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",color:"var(--arcd-text-primary)"}}>{item.quantidade.toLocaleString("pt-BR",{maximumFractionDigits:6})}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",color:item.precoUnit?"var(--arcd-text-primary)":"var(--arcd-danger-text)"}}>{fmt(item.precoUnit)}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{fmt(item.custo)}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",color:"var(--arcd-text-secondary)"}}>{fmtPct(item.pct,2)}</td>
                <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:CLASSE_ABC[item.classe].cor}}>{fmtPct(item.pctAcum,2)}</td>
              </tr>)}</tbody>
            </table>
            {!abcInsumosCurva.itens.length&&!detalhesLoading&&<p style={{padding:"var(--arcd-space-5)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{abcInsumos.linhas.length?"Nenhuma linha nesta família. Troque o filtro acima.":"Nenhum quantitativo calculado. Confira se os itens possuem código, quantidade e custo unitário."}</p>}
          </div>
          {/* SEM DETALHAMENTO (chaves cruas fonte|codigo) some daqui - o alerta
              acionavel acima ja mostra a mesma informacao com codigo, descricao
              e custo, que e o que importa para ir buscar a composicao certa. */}
          {abcInsumos.semPreco.length>0&&<div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-danger-text)",lineHeight:"var(--arcd-line-height-normal)"}}><b>SEM PREÇO:</b> {abcInsumos.semPreco.slice(0,20).join(", ")}{abcInsumos.semPreco.length>20?"...":""}</p>
          </div>}
          </>}

          {abcTipo==="composicoes"&&<>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
              <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>CURVA ABC DE COMPOSIÇÕES</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Somente serviços e composições lançados no orçamento. Insumos analíticos não entram nesta curva.</p></div>
              <Btn size="sm" v="success" onClick={exportXLSXCurvaABC}>EXCEL</Btn>
            </div>
            <div style={{display:"grid",gridTemplateColumns:cols(2,4,4),gap:"var(--arcd-space-2)"}}>
              <div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:"3px solid var(--arcd-action-primary)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{abc?.itens?.length||0}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-half)"}}>COMPOSIÇÕES CONSOLIDADAS</p></div>
              <div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:"3px solid var(--arcd-action-primary)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{fmt(abc?.totalCD||0)}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-half)"}}>CUSTO DIRETO DAS COMPOSIÇÕES</p></div>
              {(abc?.resumo||[]).map(r=><div key={r.classe} style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderTop:`3px solid ${r.cor}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:r.cor}}>{r.qtd}</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-half)"}}>CLASSE {r.classe} · {r.pctValor.toFixed(1)}%</p></div>)}
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap"}}>
              {["todas","A","B","C"].map(classe=><StandardButton variant="secondary" key={classe} onClick={()=>setAbcFiltro(classe)}>{classe==="todas"?"TODAS":`CLASSE ${classe}`}</StandardButton>)}
            </div>
            <div style={{overflowX:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)"}}>
              <table className="arcd-data-table__table" style={{width:"100%",minWidth:940,borderCollapse:"collapse"}}>
                <thead><tr style={{background:"var(--arcd-surface-muted)"}}>{["CL.","FONTE","CÓDIGO","DESCRIÇÃO DA COMPOSIÇÃO","UN.","QUANTIDADE","CUSTO UNIT.","CUSTO TOTAL","%","% ACUM."].map(h=><th key={h} style={{padding:"var(--arcd-space-2)",textAlign:h.includes("CUSTO")||h.includes("%")||h==="QUANTIDADE"?"right":"left",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
                <tbody>{(abc?.itens||[]).filter(item=>abcFiltro==="todas"||item.classe===abcFiltro).map(item=><tr key={`${item.codigo}-${item.ordem}`} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                  <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)",color:CLASSE_ABC[item.classe].cor}}>{item.classe}</td><td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",fontWeight:"var(--arcd-font-weight-semibold)",color:item.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{item.fonte||"-"}</td><td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-primary)"}}>{item.codigo}</td>
                  <td title={item.descricao} style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-primary)",maxWidth:440,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{item.descricao}</td><td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",color:"var(--arcd-text-secondary)"}}>{item.unidade}</td>
                  <td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right"}}>{Number(item.quantidade||0).toLocaleString("pt-BR",{maximumFractionDigits:6})}</td><td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right"}}>{fmt(item.precoUnit)}</td><td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)"}}>{fmt(item.custoDireto)}</td><td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",color:"var(--arcd-text-secondary)"}}>{fmtPct(item.pct,2)}</td><td style={{padding:"var(--arcd-space-1) var(--arcd-space-2)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:CLASSE_ABC[item.classe].cor}}>{fmtPct(item.pctAcum,2)}</td>
                </tr>)}</tbody>
              </table>
              {!(abc?.itens||[]).length&&<p style={{padding:"var(--arcd-space-5)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhuma composição com quantidade e preço foi encontrada no orçamento.</p>}
            </div>
          </>}
        </div>
      )}

      {orcAba==="proprias" && <>
        <PageHeader section headingLevel={3} title="Exportar composições do orçamento"
          description={resumoComposicoes}
          secondaryActions={<StandardButton variant="secondary" loading={exportandoComposicoes}
            disabled={!quantidadeComposicoes} onClick={exportarComposicoesDoOrcamento}>
            <Ic n="download"/> Exportar em Excel
          </StandardButton>}
          primaryAction={<StandardButton variant="secondary" disabled={!quantidadeComposicoes || exportandoComposicoes} onClick={exportarComposicoesPDF}>
            <Ic n="file"/> Exportar em PDF
          </StandardButton>}/>
        <div style={{display:"grid",gridTemplateColumns:cols("1fr","1fr","300px minmax(0,1fr)"),gap:"var(--arcd-space-2)",alignItems:"start"}}>
          <div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-1)",marginBottom:"var(--arcd-space-2)"}}>
              <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>COMPOSIÇÕES SALVAS</p><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{contar(composicoesEmpresa.length,"cadastrada","cadastradas")} na empresa</p></div>
              <Btn size="sm" v="ghost" onClick={()=>novaComposicao()}>NOVA</Btn>
            </div>
            <Inp label="Buscar nas composições salvas" value={buscaComposicoesSalvas} onChange={setBuscaComposicoesSalvas} placeholder="Ex.: baldrame concreto — palavras em qualquer ordem"/>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>{composicoesEmpresa.filter(comp=>correspondeBuscaComposicao(comp,buscaComposicoesSalvas)).map(comp=>{
              const custo=(comp.itens||[]).reduce((s,item)=>s+Number(item.coeficiente||0)*Number(item.precoUnit||0),0);
              return <div key={comp.id} style={{border:`var(--arcd-border-width) solid ${compForm.id===comp.id?"var(--arcd-action-primary)":"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",background:compForm.id===comp.id?"color-mix(in srgb, var(--arcd-action-primary) 3%, transparent)":"var(--arcd-surface-muted)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{comp.codigo} · {comp.unidade}</p>
                <p title={comp.descricao} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",marginTop:"var(--arcd-space-half)"}}>{comp.descricao}</p>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",flexWrap:"wrap"}}>
                  <b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)"}}>{fmt(custo)}</b>
                  <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)",flexWrap:"wrap"}}>
                    <StandardButton variant="secondary" onClick={()=>setCompForm({...comp,itens:(comp.itens||[]).map(item=>({...item}))})} size="sm"><Ic n="edit" s={11}/> Editar</StandardButton>
                    <StandardButton variant="secondary" title="Criar uma nova composição a partir desta" onClick={()=>novaComposicao({...comp,id:"",itens:(comp.itens||[]).map(item=>({...item,id:uid()})),codigo:proximoCodigoProprio()})} size="sm"><Ic n="copy" s={11}/> Duplicar</StandardButton>
                    <StandardButton variant="secondary" onClick={()=>excluirComposicaoPropria(comp)} size="sm"><Ic n="trash" s={11}/> Excluir</StandardButton>
                  </div>
                </div>
              </div>;
            })}{!composicoesEmpresa.some(comp=>correspondeBuscaComposicao(comp,buscaComposicoesSalvas))&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textAlign:"center",padding:"var(--arcd-space-3)"}}>Nenhuma composição encontrada.</p>}</div>
          </div>
          <div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
              <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{compForm.id?"EDITAR COMPOSIÇÃO":"NOVA COMPOSIÇÃO PRÓPRIA"}</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Comece do zero ou traga uma composição pronta da base e ajuste coeficientes e preços. O custo unitário é calculado pelos coeficientes.</p></div>
              <Btn size="sm" v="info" onClick={()=>{setCompTipoBusca("COMPOSICAO");buscaCompRef.current?.focus();}}>
                <Ic n="copy"/> IMPORTAR DA BASE
              </Btn>
            </div>
            <div style={{display:"grid",gridTemplateColumns:formGrid(3),gap:"var(--arcd-space-2)"}}>
              <Inp label="Código automático" value={compForm.codigo} onChange={()=>{}} disabled/>
              <Inp label="Unidade *" value={compForm.unidade} onChange={valor=>setCompForm(form=>({...form,unidade:valor}))} placeholder="M2"/>
              <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 6%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 27%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>CUSTO UNITÁRIO</p><p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)",marginTop:"var(--arcd-space-half)"}}>{fmt(custoCompForm)}</p></div>
            </div>
            <Inp label="Descrição *" value={compForm.descricao} onChange={valor=>setCompForm(form=>({...form,descricao:valor}))} placeholder="DESCRIÇÃO DA COMPOSIÇÃO"/>
            {compForm.origemCodigo&&<div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 3%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 21%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}><p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>COMPOSIÇÃO COPIADA DE</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)",marginTop:"var(--arcd-space-half)"}}>{compForm.origemFonte} {compForm.origemCodigo}{compForm.origemDataBase?` · ${compForm.origemDataBase}`:""}{compForm.origemUf?` · ${compForm.origemUf}`:""}</p></div>}
            <div style={{position:"relative"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginBottom:"var(--arcd-space-1)"}}>
                <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>Pesquisar nas bases vinculadas</p>
                <div style={{display:"flex",gap:"var(--arcd-space-1)"}}>{[["TODOS","TODOS"],["INSUMO","INSUMOS"],["COMPOSICAO","COMPOSIÇÕES"]].map(([valor,label])=><StandardButton variant="secondary" key={valor} onClick={()=>setCompTipoBusca(valor)}>{label}</StandardButton>)}</div>
              </div>
              <Inp inputRef={buscaCompRef} value={compBusca} onChange={setCompBusca} placeholder={compTipoBusca==="INSUMO"?"Pesquisar insumo por código ou descrição...":compTipoBusca==="COMPOSICAO"?"Pesquisar composição pronta para importar...":"Pesquisar insumo ou composição..."}/>
              {compItemSubstituirId&&<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",marginTop:"var(--arcd-space-1)",padding:"var(--arcd-space-1) var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",background:"color-mix(in srgb, var(--arcd-warning-text) 6%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 27%, transparent)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)"}}><span>Selecione abaixo o insumo que substituirá a linha escolhida.</span><StandardButton variant="secondary" onClick={()=>{setCompItemSubstituirId("");setCompBusca("");}}>Cancelar</StandardButton></div>}
              {(compBusca.trim().length>=2||compBuscaLoading)&&<div style={{marginTop:"var(--arcd-space-1)",maxHeight:240,overflowY:"auto",border:"var(--arcd-border-width) solid var(--arcd-action-primary)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1)"}}>
                {compBuscaLoading&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",padding:"var(--arcd-space-1)"}}>PESQUISANDO...</p>}
                {compBuscaAviso&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",padding:"var(--arcd-space-1)"}}>{compBuscaAviso}</p>}
                {compResultados.map((item,index)=><div key={`${item.fonte}-${item.codigo}-${index}`} style={{display:"grid",gridTemplateColumns:"105px minmax(0,1fr) 82px auto",gap:"var(--arcd-space-2)",padding:"var(--arcd-space-1) var(--arcd-space-2)",borderTop:index?"var(--arcd-border-width) solid var(--arcd-border-default)":"none",alignItems:"center"}}>
                  <span><b style={{display:"block",fontSize:"var(--arcd-type-caption)",color:item.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{item.fonte} {item.codigo}</b><small style={{fontSize:"var(--arcd-type-caption)",color:item.tipoItem==="COMPOSICAO"?"var(--arcd-success-text)":"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{item.tipoItem==="COMPOSICAO"?"COMPOSIÇÃO":"INSUMO"}</small></span><span title={item.descricao} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{item.descricao}</span><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",textAlign:"right"}}>{fmt(precoDoItem(item,orc))}/{item.unidade}</span>
                  <span style={{display:"flex",gap:"var(--arcd-space-1)"}}>
                    <StandardButton variant="secondary" onClick={()=>analisarItemReferencia(item)}>Analisar</StandardButton>
                    <StandardButton variant="secondary" onClick={()=>adicionarItemComposicao(item)} title={item.tipoItem==="COMPOSICAO"?"Usar como composição auxiliar":"Adicionar insumo"}>+</StandardButton>
                    {item.tipoItem==="COMPOSICAO"&&<StandardButton variant="secondary" disabled={!!clonandoComposicao} onClick={()=>clonarComposicaoReferencia(item)} style={{whiteSpace:"nowrap"}}>{clonandoComposicao===`${item.fonte}|${item.codigo}`?"COPIANDO...":"CLONAR"}</StandardButton>}
                  </span>
                </div>)}
                {!compBuscaLoading&&!compResultados.length&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textAlign:"center",padding:"var(--arcd-space-2)"}}>Nenhum resultado.</p>}
              </div>}
              {compBusca.trim()&&compTipoBusca!=="COMPOSICAO"&&<StandardButton variant="secondary" onClick={()=>setNovoInsumo({descricao:compBusca.trim(),unidade:"UN",preco:"0"})} className="mt-[var(--arcd-space-1)]"><Ic n="plus"/> Criar insumo “{compBusca.trim().slice(0,55)}{compBusca.trim().length>55?"…":""}”</StandardButton>}
              {novoInsumo&&<Modal title="Criar insumo" onClose={()=>{if(!novoInsumo.salvando)setNovoInsumo(null);}} footer={<>
                <Btn v="secondary" disabled={novoInsumo.salvando} onClick={()=>setNovoInsumo(null)}>Cancelar</Btn>
                <Btn loading={novoInsumo.salvando} onClick={criarInsumoDaBusca}>Criar insumo</Btn>
              </>}>
                <div className="mrc-dialog-fields">
                  <p style={{color:"var(--arcd-text-secondary)"}}>Entra no cadastro de materiais da empresa e nesta composição.</p>
                  <Inp label="Descrição" value={novoInsumo.descricao} error={novoInsumo.erro?.descricao} onChange={v=>setNovoInsumo(f=>({...f,descricao:v}))}/>
                  <div className="mrc-dialog-fields__row">
                    <Inp label="Unidade" value={novoInsumo.unidade} error={novoInsumo.erro?.unidade} onChange={v=>setNovoInsumo(f=>({...f,unidade:v}))}/>
                    <Inp label="Preço unitário (R$)" value={novoInsumo.preco} error={novoInsumo.erro?.preco} onChange={v=>setNovoInsumo(f=>({...f,preco:v}))}/>
                  </div>
                  {novoInsumo.erro?.geral&&<p role="alert" style={{color:"var(--arcd-danger-text)"}}>{novoInsumo.erro.geral}</p>}
                </div>
              </Modal>}
            </div>
            <div style={{overflowX:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}><table className="arcd-data-table__table" style={{width:"100%",minWidth:750,borderCollapse:"collapse"}}>
              <thead><tr style={{background:"var(--arcd-surface-muted)"}}>{["TIPO","FONTE","CÓDIGO","DESCRIÇÃO","UN.","COEFICIENTE","PREÇO UNIT.","TOTAL",""] .map(h=><th key={h} style={{padding:"var(--arcd-space-1)",textAlign:h.includes("PREÇO")||h==="TOTAL"||h==="COEFICIENTE"?"right":"left",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}</tr></thead>
              <tbody>{(compForm.itens||[]).map(item=><tr key={item.id} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                <td style={{padding:"var(--arcd-space-1)",color:"var(--arcd-text-secondary)"}}>{item.tipoItem}</td><td style={{padding:"var(--arcd-space-1)",fontWeight:"var(--arcd-font-weight-semibold)",color:item.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{item.fonte}</td><td style={{padding:"var(--arcd-space-1)"}}>{item.codigo}</td>
                <td style={{padding:"var(--arcd-space-1)",maxWidth:300}}><StandardInput title="Edite para pesquisar e substituir este insumo" value={compItemSubstituirId===item.id?compBusca:item.descricao} onFocus={()=>{setCompItemSubstituirId(item.id);setCompTipoBusca("INSUMO");setCompBusca(item.descricao||"");}} onChange={e=>{setCompItemSubstituirId(item.id);setCompTipoBusca("INSUMO");setCompBusca(e.target.value);}} style={{width:"100%",boxSizing:"border-box",padding:"var(--arcd-space-1)",border:`var(--arcd-border-width) solid ${compItemSubstituirId===item.id?"var(--arcd-action-primary)":"var(--arcd-border-default)"}`,borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)",fontSize:"var(--arcd-type-control)"}}/></td><td style={{padding:"var(--arcd-space-1)"}}>{item.unidade}</td>
                <td style={{padding:"var(--arcd-space-1)"}}><StandardInput type="number" step="any" value={item.coeficiente} onChange={e=>setCompForm(form=>({...form,itens:form.itens.map(x=>x.id===item.id?{...x,coeficiente:e.target.value}:x)}))} style={{width:85,boxSizing:"border-box",padding:"var(--arcd-space-1)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)",textAlign:"right"}}/></td>
                <td style={{padding:"var(--arcd-space-1)"}}><StandardInput type="number" step="any" value={item.precoUnit} onChange={e=>setCompForm(form=>({...form,itens:form.itens.map(x=>x.id===item.id?{...x,precoUnit:e.target.value}:x)}))} style={{width:90,boxSizing:"border-box",padding:"var(--arcd-space-1)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)",textAlign:"right"}}/></td>
                <td style={{padding:"var(--arcd-space-1)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)"}}>{fmt(Number(item.coeficiente||0)*Number(item.precoUnit||0))}</td><td style={{padding:"var(--arcd-space-1)"}}><StandardButton variant="secondary" onClick={()=>setCompForm(form=>({...form,itens:form.itens.filter(x=>x.id!==item.id)}))}>x</StandardButton></td>
              </tr>)}</tbody>
            </table>{!(compForm.itens||[]).length&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",textAlign:"center",padding:"var(--arcd-space-3)"}}>Pesquise e adicione os insumos.</p>}</div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)",justifyContent:"flex-end"}}><Btn v="ghost" onClick={()=>novaComposicao()}>LIMPAR</Btn><Btn onClick={salvarComposicaoPropria}><Ic n="check"/> SALVAR COMPOSIÇÃO</Btn></div>
          </div>
        </div>
      </>}

          {addFloorOpen && <Modal title="Adicionar pavimento" onClose={()=>setAddFloorOpen(false)}>
            <AddFloorForm budget={orc} onCancel={()=>setAddFloorOpen(false)} onCreate={form=>{
              const next = addBudgetFloor(orc, form, uid);
              salvarOrc({etapas:next.etapas,itens:next.itens,memoriaCalculo:next.memoriaCalculo});
              setAddFloorOpen(false);
              showToast('Pavimento criado com quantitativos zerados.');
            }}/>
          </Modal>}
      {orcAba==="memoria" && (
        <div className="structural-memory" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-4)"}}>
          {memorySave?.id===selOrc && <div role="status" className="memory-sync-status">
            <strong>{memorySave.state==='saving'?'Salvando…':memorySave.state==='saved'?'Salvo':'Falha ao salvar'}</strong>
            {memorySave.message && <span>{memorySave.message}</span>}
            {memoryReceipt?.budgetId===selOrc && <>
              {memoryReceipt.changes.map(change=><div key={change.id}>{change.description}: {fmtNum(change.before,4)} → {fmtNum(change.after,4)} {change.unit}</div>)}
              <StandardButton variant="secondary" disabled={memorySave.state!=='saved'} onClick={desfazerAtualizacaoMemoria}>Desfazer última alteração do memorial</StandardButton>
            </>}
          </div>}
          {memoryIssues.length>0 && <details className="memory-disclosure">
            <summary>Conferência dos vínculos · {contar(memoryIssues.length,"ocorrência","ocorrências")}</summary>
            {memoryIssues.map(issue=><StandardButton variant="secondary" type="button" className="memory-audit-link" key={issue.source} onClick={()=>{
              setDisciplinaMemoria('estrutural');
              navegarParaSecaoMemoria(issue.scope,issue.scope==='fundacao'?null:issue.scope);
            }}>{issue.label} — {issue.message}</StandardButton>)}
          </details>}

          <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 4%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 20%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>
              Os quantitativos vinculados atualizam automaticamente o orçamento ao salvar as medidas. Os totais são recalculados. Dados ausentes ou incompatíveis preservam a quantidade anterior e aparecem na conferência abaixo.
            </p>
          </div>

          <div className="mrc-submenu" role="group" aria-label="Disciplinas da memória">
            {DISCIPLINAS_MEMORIA.map(([valor,label])=>(
              <StandardButton variant="secondary" key={valor} aria-pressed={disciplinaMemoria===valor} onClick={()=>setDisciplinaMemoria(valor)}>{label}</StandardButton>
            ))}
          </div>

          {!budgetIsImmutable(orc) && copiedFloorsToRecover.map(recovery=><div className="memory-sync-status" key={recovery.target}>
            <strong>{recovery.name}: os dados do projeto e os destinos estão em dois cadastros diferentes</strong>
            <p>A etapa criada por cópia reservou {recovery.count} destinos, mas ficou sem medidas. Unifique os cadastros para usar os dados já importados e atualizar os itens vinculados. O nível e a etapa serão mantidos.</p>
            <Btn onClick={async()=>{
              try{
                const current=(dataAtualRef.current.orcamentos || []).find(b=>b.id===selOrc);
                const next=recoverCopiedFloor(current,recovery.target);
                const result=await salvarOrc({etapas:next.etapas,memoriaCalculo:next.memoriaCalculo});
                if(result?.ok){setElementoAbertoMemoria(current=>({...current,[`${recovery.source}-pilares`]:true}));showToast('Pavimento unificado e quantidades vinculadas atualizadas.');}
              }catch(error){showToast(error.message,'warn');}
            }}>Unificar {recovery.name} e atualizar orçamento</Btn>
          </div>)}
          {disciplinaMemoria==="itens" && <ItemMemoryPanel key={selOrc} budget={orc} budgets={orcamentosParaCopia}
            readOnly={budgetIsImmutable(orc)} focusItemId={itemMemoryFocus}
            onNavigate={item=>abrirOcorrenciaOrcamento({destination:'budget',itemId:item.id,stageId:item.etapaId})}
            onOpenOwner={owner=>{setDisciplinaMemoria(owner.discipline);if(owner.scope){setElementoAbertoMemoria(current=>({...current,[owner.scope]:true}));requestAnimationFrame(()=>setAuditTarget(owner.scope));}}}
            onSave={async(itemId,record,options)=>{
              const current=(dataAtualRef.current.orcamentos || []).find(b=>b.id===selOrc);
              const next=saveItemMemory(current,itemId,record,options);
              return salvarOrc({itens:next.itens});
            }}
            onSaveModel={async model=>{
              const current=(dataAtualRef.current.orcamentos || []).find(b=>b.id===selOrc);
              return salvarOrc({modelosMemorial:[...(current.modelosMemorial || []).filter(m=>!(m.name===model.name && m.signature===model.signature)),model]});
            }}
            onOpenBox={()=>setDisciplinaMemoria('caixas')}/>}
          {disciplinaMemoria==="caixas" && <BoxMemoryPanel key={selOrc} budget={orc} readOnly={budgetIsImmutable(orc)}
            onOpenItemMemory={itemId=>{setItemMemoryFocus(itemId);setDisciplinaMemoria('itens');}}
            onUndo={desfazerAlteracaoOrcamento}
            canUndo={budgetReceipt?.budgetId===selOrc && budgetReceipt.keys.includes('elementosMemoria') && memorySave?.state==='saved' && !budgetIsImmutable(orc)}
            onSave={async(element,links)=>{
              try{
                const current=(dataAtualRef.current.orcamentos || []).find(b=>b.id===selOrc);
                const next=saveBoxElement(current,element,links);
                return await salvarOrc({elementosMemoria:next.elementosMemoria,itens:next.itens});
              }catch(error){return {ok:false,reason:error.message};}
            }}
            onRemove={async id=>{
              try{
                const current=(dataAtualRef.current.orcamentos || []).find(b=>b.id===selOrc);
                const next=removeBoxElement(current,id);
                return await salvarOrc({elementosMemoria:next.elementosMemoria,itens:next.itens});
              }catch(error){return {ok:false,reason:error.message};}
            }}/>}
          {disciplinaMemoria==="estrutural" && (<>
          {!budgetIsImmutable(orc) && <div><Btn onClick={()=>setAddFloorOpen(true)}>+ Adicionar pavimento</Btn></div>}
          <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1) var(--arcd-space-6)",alignItems:"center"}}>
            <span style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Resumo geral</span>
            <Metric label="Concreto total" value={fmtNum(resumoGeralMemoria.concreto)} unit="m³"/>
            <Metric label="Fôrma total" value={fmtNum(resumoGeralMemoria.forma)} unit="m²"/>
            <Metric label="Aço total" value={fmtNum(resumoGeralMemoria.aco,1)} unit="kg"/>
            <Metric label="Escavação" value={fmtNum(resumoGeralMemoria.escavacao)} unit="m³"/>
          </div>

          {!!avisosMemoria.length&&<details className="memory-disclosure">
            <summary>⚠ {avisosMemoria.length} alertas da importação · totais sujeitos a conferência</summary>
            {avisosMemoria.map((aviso,i)=><p key={i}>{aviso}</p>)}
          </details>}
          {sapatasFundacao.some(s=>s.geometriaPendente)&&<Warning>Totais parciais: há sapatas sem concreto/fôrmas conferidos. Esses valores não representam zero medido. Preencha os valores conferidos por peça abaixo.</Warning>}

          <details className="memory-disclosure">
            <summary>Importar projeto PDF</summary>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>IMPORTAR PROJETO (PDF)</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Sinalize qual documento é e o sistema tenta preencher a memória de cálculo sozinho - você sempre confere antes de aplicar.</p></div>
            <SelectControl aria-label="Tipo de documento do PDF" value={pdfTipoDocumento} onChange={e=>setPdfTipoDocumento(e.target.value)} className="max-w-[22.5rem]">
              <option value="estrutural-completo">Projeto estrutural completo - Fundação, Pilares, Vigas e Laje</option>
              <option value="quantitativos">Quantitativos de superfícies e volumes - concreto/fôrma de vigas e laje</option>
            </SelectControl>
            <FilePicker buttonLabel="Selecionar PDF" accept=".pdf" disabled={pdfProcessando} onChange={e=>{const arquivo=e.target.files?.[0];e.target.value="";if(arquivo)processarPdfProjeto(arquivo);}} onDragOver={e=>{e.preventDefault();setPdfArrastando(true);}} onDragLeave={()=>setPdfArrastando(false)}
              onDrop={e=>{e.preventDefault();setPdfArrastando(false);const arquivo=e.dataTransfer.files?.[0];if(arquivo)processarPdfProjeto(arquivo);}}
              style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"var(--arcd-space-1)",border:`1.5px dashed ${pdfArrastando?"var(--arcd-action-primary)":"var(--arcd-border-default)"}`,background:pdfArrastando?"color-mix(in srgb, var(--arcd-action-primary) 4%, transparent)":"transparent",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-2)",cursor:pdfProcessando?"wait":"pointer"}}>

              <Ic n="download" s={16} color={C.muted}/>
              <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{pdfProcessando?"Lendo PDF...":"Selecionar PDF"}</span>
              <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>ou arraste o arquivo aqui</span>
            </FilePicker>
            {pdfAviso&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",lineHeight:"var(--arcd-line-height-normal)"}}>{pdfAviso}</p>}
            {(pdfPreviewCompleto || pdfPreviewQuantitativos) && <div className="floor-create-form">
              <strong>Destino de cada pavimento do projeto</strong>
              <p>Escolha onde aplicar os dados. Os vínculos do destino serão preservados e suas quantidades atualizadas.</p>
              {fontesDoPdf().map(([source,label])=><label key={source}>{label} no PDF → pavimento do memorial
                <SelectControl value={pdfImportTargets[source] || source} onChange={e=>setPdfImportTargets(current=>({...current,[source]:e.target.value}))}>
                  {floors.map(f=><option key={f.id} value={f.id}>{f.nome}{f.origem?' · criado por cópia':''}</option>)}
                </SelectControl>
              </label>)}
            </div>}
            {pdfPreviewCompleto&&<div style={{border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-success-text) 33%, transparent)",background:"color-mix(in srgb, var(--arcd-success-text) 4%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-success-text)"}}>Encontrado - confira antes de aplicar.</p>
              {pdfPreviewCompleto.avisos?.map((aviso,i)=><Warning key={i}>{aviso}</Warning>)}
              <div style={{border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 33%, transparent)",background:"color-mix(in srgb, var(--arcd-warning-text) 7%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-warning-text)"}}>⚠ Reimportar substitui a versão anterior de cada pavimento - nunca soma/duplica. É possível desfazer a última alteração após salvar.</p>
              </div>

              {!!pdfPreviewCompleto.sapatas.length&&<div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>FUNDAÇÃO: {contar(pdfPreviewCompleto.sapatas.length,"tipo","tipos")} de sapata</p>
                {pdfPreviewCompleto.resumoAcoSapatas&&(()=>{
                  const totalCalculado=pdfPreviewCompleto.sapatas.reduce((s,sapata)=>s+calcularSapataTipo(sapata).pesoAcoTotal,0);
                  const diferenca=Math.abs(totalCalculado-pdfPreviewCompleto.resumoAcoSapatas.totalKg);
                  const bateu=diferenca<=pdfPreviewCompleto.resumoAcoSapatas.totalKg*0.02; // até 2% de diferença por arredondamento
                  return <div style={{border:`var(--arcd-border-width) solid ${bateu?"var(--arcd-success-text)":"var(--arcd-warning-text)"}55`,background:"var(--arcd-surface-card)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
                    <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:bateu?"var(--arcd-success-text)":"var(--arcd-warning-text)"}}>{bateu?"✓":"⚠"} Conferência com o Resumo Aço da folha</p>
                    <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Extraído (com os comprimentos resolvidos): <b>{totalCalculado.toFixed(1)} kg</b> · Total pronto do projeto: <b>{pdfPreviewCompleto.resumoAcoSapatas.totalKg.toFixed(1)} kg</b>{!bateu&&" - confira comprimentos, armaduras superiores, repetições e arredondamentos do projeto."}</p>
                  </div>;
                })()}
                <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)",maxHeight:160,overflowY:"auto"}}>
                  {pdfPreviewCompleto.sapatas.map(sapata=><div key={sapata.tipo} style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-primary)"}}>
                    <b>{sapata.tipo}</b> · {contar(sapata.qtd,"peça","peças")} · {(sapata.largura*100).toFixed(0)}x{(sapata.comprimento*100).toFixed(0)}cm · alt. do projeto {sapata.alturasProjetoCm}cm ({sapata.geometriaPendente ? "geometria não identificada" : "geometria extraída dos cortes"})
                    {" · X:"}{sapata.armaduraX.quantidade}∅{sapata.armaduraX.bitola}{sapata.armaduraX.comprimento?` (${sapata.armaduraX.comprimento.toFixed(2)}m)`:" (comprimento não identificado - complete à mão)"}
                    {" · Y:"}{sapata.armaduraY.quantidade}∅{sapata.armaduraY.bitola}{sapata.armaduraY.comprimento?` (${sapata.armaduraY.comprimento.toFixed(2)}m)`:" (comprimento não identificado - complete à mão)"}
                  </div>)}
                </div>
              </div>}

              <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}>
                {PAVIMENTOS_ESTRUTURA.map(([pav,label])=>{
                  const pilares=pdfPreviewCompleto.pilares[pav]||[];
                  const acoPilares=pdfPreviewCompleto.pilaresAcoPorBitola[pav];
                  const acoVigas=pdfPreviewCompleto.vigasAcoPorBitola[pav];
                  const acoLaje=pdfPreviewCompleto.lajesAcoPorBitola[pav];
                  if(!pilares.length&&!acoPilares&&!acoVigas&&!acoLaje)return null;
                  const concretoPilares=pilares.reduce((s,p)=>s+Number(p.concretoUnit||0)*Number(p.qtd||0),0);
                  const formaPilares=pilares.reduce((s,p)=>s+Number(p.formaUnit||0)*Number(p.qtd||0),0);
                  return <p key={pav} style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-primary)"}}>
                    <b>{label}:</b> {pilares.length>0?`pilares ${concretoPilares.toFixed(2)}m³ concreto / ${formaPilares.toFixed(2)}m² fôrma`:""}
                    {acoPilares?` · aço de pilares: ${acoPilares.totalKg.toFixed(1)}kg`:""}
                    {acoVigas?` · aço de vigas: ${acoVigas.totalKg.toFixed(1)}kg`:""}
                    {acoLaje?` · aço de laje: ${acoLaje.totalKg.toFixed(1)}kg`:""}
                  </p>;
                })}
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn size="sm" v="ghost" onClick={()=>setPdfPreviewCompleto(null)}>DESCARTAR</Btn><Btn size="sm" onClick={()=>setConfirmarAplicarPdf(true)}><Ic n="check"/> APLICAR (SUBSTITUI A VERSÃO ANTERIOR)</Btn></div>
            </div>}

            {pdfPreviewQuantitativos&&<div style={{border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-success-text) 33%, transparent)",background:"color-mix(in srgb, var(--arcd-success-text) 4%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-success-text)"}}>Pavimentos encontrados - confira antes de aplicar:</p>
              <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}>
                {pdfPreviewQuantitativos.map(grupo=><p key={grupo.pavimento} style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-primary)"}}>
                  <b>{grupo.pavimento}:</b> vigas {grupo.concretoVigasM3?.toFixed(2)}m³ concreto / {grupo.formaVigasM2?.toFixed(2)}m² fôrma{grupo.avisoConcretoIncorreto?<span style={{color:"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}> ⚠ o próprio projeto avisa que este volume pode estar incorreto - confira</span>:""}
                  {" · laje "}{grupo.volumeLajesM3?.toFixed(2)}m³{grupo.volumeLajesM3?` (${grupo.lajeMacicasM3?.toFixed(2)}m³ maciça + ${grupo.lajeVigotasM3?.toFixed(2)}m³ vigota)`:""}
                  {grupo.areaMacicaLajeM2||grupo.areaVigotaLajeM2?` · área da laje ${grupo.areaMacicaLajeM2?.toFixed(2)}m² maciça + ${grupo.areaVigotaLajeM2?.toFixed(2)}m² vigota`:""}
                </p>)}
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn size="sm" v="ghost" onClick={()=>setPdfPreviewQuantitativos(null)}>DESCARTAR</Btn><Btn size="sm" onClick={()=>setConfirmarAplicarQuantitativos(true)}><Ic n="check"/> APLICAR NAS TABELAS</Btn></div>
            </div>}
          </div>
          </details>

          <ConfirmDialog open={confirmarAplicarPdf} onOpenChange={aberto=>!aberto&&setConfirmarAplicarPdf(false)}
            title="Aplicar projeto estrutural completo" tone="danger" confirmLabel="Aplicar mesmo assim"
            description={descricaoSubstituicaoPdfCompleto()}
            onConfirm={()=>{aplicarPdfPreviewCompleto();setConfirmarAplicarPdf(false);}}/>
          <ConfirmDialog open={confirmarAplicarQuantitativos} onOpenChange={aberto=>!aberto&&setConfirmarAplicarQuantitativos(false)}
            title="Aplicar Quantitativos de superfícies e volumes" tone="danger" confirmLabel="Aplicar mesmo assim"
            description={descricaoSubstituicaoQuantitativos()}
            onConfirm={()=>{aplicarPdfPreviewQuantitativos();setConfirmarAplicarQuantitativos(false);}}/>

          {/* Memória de Cálculo Navegável (28/08/2026, pedido detalhado do
              usuário): resumo geral compacto + índice lateral sticky com
              destaque de leitura atual (scroll-spy) + accordion por
              elemento estrutural, pra responder rápido "em que pavimento/
              elemento estou" sem depender só de rolar a página inteira. */}
          {isMobile && (
            <SelectControl aria-label="Ir para seção da memória de cálculo" value={secaoAtivaMemoria}
              onChange={e=>{
                const item=ITENS_NAV_MEMORIA.find(i=>i.elementos.some(el=>el.id===e.target.value));
                navegarParaSecaoMemoria(e.target.value, item&&item.id!=="fundacao"?e.target.value:null);
              }}
              >
              {ITENS_NAV_MEMORIA.map(item=>(
                <optgroup key={item.id} label={item.label}>
                  {item.elementos.map(el=><option key={el.id} value={el.id}>{el.label}</option>)}
                </optgroup>
              ))}
            </SelectControl>
          )}

          <div style={{display:"flex",gap:"var(--arcd-space-5)",alignItems:"flex-start"}}>
            {!isMobile && (
              <nav aria-label="Índice da memória de cálculo" style={{position:"sticky",top:SCROLL_MARGIN,width:160,flexShrink:0,display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)",maxHeight:`calc(100vh - ${SCROLL_MARGIN+16}px)`,overflowY:"auto",paddingBottom:"var(--arcd-space-2)"}}>
                {ITENS_NAV_MEMORIA.map(item=>(
                  <div key={item.id} style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}>
                    <StandardButton variant="secondary" onClick={()=>navegarParaSecaoMemoria(item.id)} className="justify-start text-left">{item.label}</StandardButton>
                    {item.elementos.length>1 && item.elementos.map(el=>(
                      <StandardButton variant="secondary" key={el.id} onClick={()=>navegarParaSecaoMemoria(el.id,el.id)} aria-current={secaoAtivaMemoria===el.id?'location':undefined} className="justify-start text-left">{el.label}</StandardButton>
                    ))}
                  </div>
                ))}
              </nav>
            )}

            <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:"var(--arcd-space-6)"}}>
              <FloorSection id="fundacao" sectionRef={registrarSecaoMemoria("fundacao")} title="FUNDAÇÃO"
                resumo={<>
                  <Metric label="Escavação" value={fmtNum(resumoSapatasFundacao.totais.volumeEscavacao)} unit="m³"/>
                  <Metric label="Concreto" value={fmtNum(resumoSapatasFundacao.totais.volumeSapata)} unit="m³"/>
                  <Metric label="Aço" value={fmtNum(resumoSapatasFundacao.totais.pesoAco,1)} unit="kg"/>
                </>}>
                {renderDestinosMemoria("fundacao")}
                <details className="memory-disclosure">
                  <summary>Dimensões, armaduras e conferência das sapatas · {sapatasFundacao.length} tipos</summary>
            <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
                <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>SAPATAS</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Uma linha por tipo de sapata (peças com a mesma dimensão), com a quantidade de peças daquele tipo - mesmo agrupamento que o próprio projeto estrutural já usa.</p></div>
                <div style={{display:"flex",gap:"var(--arcd-space-1)",flexWrap:"wrap",alignItems:"center"}}>
                  <div title="Espaçamento das colunas na tela - vale para a memória de cálculo de todos os orçamentos até você trocar de novo" style={{display:"flex",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",overflow:"hidden"}}>
                    {[["compacto","COMPACTO"],["normal","NORMAL"],["confortavel","CONFORTÁVEL"]].map(([valor,label])=>(
                      <StandardButton variant="secondary" key={valor} aria-pressed={densidadeMemoria===valor} onClick={()=>salvarDensidadeMemoria(valor)}>{label}</StandardButton>
                    ))}
                  </div>
                  <Btn size="sm" v="ghost" onClick={exportPDFSapatas} title="Gera uma versão em A3 paisagem para imprimir ou salvar como PDF"><Ic n="file"/> PDF / IMPRIMIR</Btn>
                  <Btn size="sm" v="success" onClick={exportXLSXSapatas}><Ic n="download"/> EXCEL</Btn>
                  <Btn size="sm" v="info" onClick={adicionarSapataTipo}><Ic n="plus"/> NOVO TIPO</Btn>
                </div>
              </div>

              {/* Glossário sempre visível - achado da crítica Impeccable: antes só
                  existia como tooltip de hover em 2 colunas, inacessível por teclado
                  e invisível até passar o mouse por cima. */}
              <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-half) var(--arcd-space-4)"}}>
                {[["Folga","quanto a cova é maior que a sapata, de cada lado"],
                  ["Tronco","parte da sapata que sobe até o pilar, acima da base"],
                  ["Conc. magro","concreto pobre só de regularização, sob a sapata"],
                  ["Fôrmas","molde para a concretagem da base (perímetro x altura)"],
                  ["Bitola","diâmetro da barra de aço, em milímetros"]].map(([termo,def])=>(
                  <span key={termo} style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}><b style={{color:"var(--arcd-text-primary)"}}>{termo}:</b> {def}</span>
                ))}
              </div>

              {undoSapata && (
                <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 5%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 33%, transparent)",borderRadius:"var(--arcd-box-radius)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"var(--arcd-space-2)"}}>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>Tipo "{undoSapata.tipo?.tipo||"sem nome"}" removido.</p>
                  <Btn size="sm" v="ghost" onClick={desfazerRemocaoSapata}><Ic n="refresh" s={13}/> Desfazer</Btn>
                </div>
              )}

              <div style={{background:"color-mix(in srgb, var(--arcd-action-primary) 4%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 20%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Vai usar o padrão de folga (20cm) e profundidade (1,5m) de escavação em todas as sapatas, ou tipos diferentes precisam de valores próprios?</p>
                <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)"}}>Ajuste os dois valores abaixo e aplique de uma vez a todos os tipos - depois, se algum tipo específico precisar de um valor diferente (ex.: um pilar mais profundo), edite só a linha dele na tabela.</p>
                <div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap",alignItems:"flex-end"}}>
                  <label style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>FOLGA PADRÃO (m)</span><StandardInput type="number" step="any" min="0" value={padraoEscavacaoFundacao.folga} onChange={e=>salvarPadraoEscavacaoFundacao({folga:e.target.value.replace(",",".")})} style={{width:80,padding:"var(--arcd-space-1) var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-card)",color:"var(--arcd-text-primary)",textAlign:"right"}}/></label>
                  <label style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}><span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>PROFUNDIDADE PADRÃO (m)</span><StandardInput type="number" step="any" min="0" value={padraoEscavacaoFundacao.profundidade} onChange={e=>salvarPadraoEscavacaoFundacao({profundidade:e.target.value.replace(",",".")})} style={{width:90,padding:"var(--arcd-space-1) var(--arcd-space-2)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-card)",color:"var(--arcd-text-primary)",textAlign:"right"}}/></label>
                  <Btn size="sm" onClick={aplicarPadraoEscavacaoATodos} disabled={!sapatasFundacao.length}><Ic n="check"/> APLICAR A TODOS OS TIPOS</Btn>
                </div>
              </div>

              <details open={larguraColunasAberto} onToggle={e=>setLarguraColunasAberto(e.target.open)} style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                <summary style={{cursor:"pointer",fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>AJUSTAR LARGURA DAS COLUNAS <span style={{fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)"}}>(vale pra empresa inteira, até você trocar de novo)</span></summary>
                <div style={{display:"flex",flexWrap:"wrap",gap:"var(--arcd-space-1) var(--arcd-space-2)",marginTop:"var(--arcd-space-2)",maxHeight:180,overflowY:"auto"}}>
                  {COLUNAS_SAPATAS.filter(col=>col.chave!=="acoes").map(col=>(
                    <label key={col.chave} style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}>
                      <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",minWidth:98}}>{col.rotulo||"AÇÕES"}</span>
                      <StandardInput type="number" min={col.largura} step="1" value={larguraColunaEfetiva(col.chave)} onChange={e=>salvarLarguraColunaSapatas(col.chave,e.target.value)}
                        style={{width:52,padding:"var(--arcd-space-half) var(--arcd-space-1)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-card)",color:"var(--arcd-text-primary)",textAlign:"right",fontSize:"var(--arcd-type-control)"}}/>
                    </label>
                  ))}
                </div>
              </details>

              {/* Some inputs numéricos nativos (type=number) mostram setinhas de
                  incremento que comem ~20px do campo - numa coluna de 40-50px isso
                  cortava o valor digitado (achado do usuário via screenshot). */}
              <style>{`.sapata-num-input::-webkit-outer-spin-button,.sapata-num-input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}.sapata-num-input{-moz-appearance:textfield}`}</style>
              <p className="sapata-scroll-hint">Dimensões em metros. Quantitativos calculados para todas as peças de cada linha. Deslize a tabela para consultar os demais grupos.</p>
              <div className="sapata-table-scroll" role="region" aria-label="Dimensões e quantitativos das sapatas" tabIndex={0} style={{overflow:"auto",maxHeight:"62vh",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)"}}>
                <table className="arcd-data-table__table sapata-table" data-table-layout="editable-matrix" style={{width:"100%",minWidth:COLUNAS_SAPATAS.reduce((s,c)=>s+larguraColunaEfetiva(c.chave),0),tableLayout:"fixed",borderCollapse:"separate",borderSpacing:0,fontSize:dSapatas.fonte,userSelect:colunaArrastando?"none":"auto"}}>
                  <colgroup>{COLUNAS_SAPATAS.map(col=><col key={col.chave} style={{width:larguraColunaEfetiva(col.chave)}}/>)}</colgroup>
                  <thead className="arcd-sticky-table-header" style={{zIndex:4,background:"var(--arcd-surface-muted)"}}>
                    {/* Cabeçalho em dois níveis - agrupa as 23 colunas em blocos
                        (Dimensões/Escavação/Concreto/Armadura X/Armadura Y), achado
                        da crítica Impeccable contra a densidade da tabela. Rótulo
                        QUEBRA linha (sem nowrap) - achado do usuário: "nowrap"
                        forçava a coluna a ficar tão larga quanto o texto do título,
                        bem mais que o dado embaixo precisa. Cabeçalho inteiro (as
                        DUAS linhas) gruda no topo do próprio scroll da tabela -
                        pedido do usuário (28/08/2026), tabela ganhou altura máxima
                        com rolagem própria pra isso funcionar. */}
                    <tr style={{background:"var(--arcd-surface-muted)"}}>
                      <th colSpan={2} style={{position:"sticky",left:0,zIndex:2,background:"var(--arcd-surface-muted)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}/>
                      {GRUPOS_CABECALHO_SAPATAS.filter(g=>g.nome).map(g=>
                        <th key={g.nome} colSpan={g.span} style={{padding:dSapatas.pad,textAlign:"center",color:"var(--arcd-text-muted)",fontSize:dSapatas.fonteGrupo,fontWeight:"var(--arcd-font-weight-semibold)",letterSpacing:"var(--arcd-letter-spacing-body)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",borderLeft:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{g.nome}</th>
                      )}
                      <th colSpan={2} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}/>
                    </tr>
                    <tr style={{background:"var(--arcd-surface-muted)"}}>
                      {COLUNAS_SAPATAS.map((col,i)=><th key={col.chave} scope="col" style={{position:"relative",padding:dSapatas.padHeader,textAlign:/\(m|QTD|PEÇAS/.test(col.rotulo)?"right":"left",color:"var(--arcd-text-secondary)",fontSize:dSapatas.fonteHeader,borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",whiteSpace:"normal",wordBreak:"break-word",lineHeight:"var(--arcd-line-height-normal)",
                        ...(i===0?{position:"sticky",left:0,zIndex:2,background:"var(--arcd-surface-muted)"}:{}),
                        ...(i===1?{position:"sticky",left:larguraColunaEfetiva("tipo"),zIndex:2,background:"var(--arcd-surface-muted)",borderRight:"1px solid var(--arcd-border-default)"}:{}),
                      }}>{col.rotulo}
                        {col.chave!=="acoes"&&<span onMouseDown={e=>iniciarArrastoColuna(col.chave,e)} title="Arraste para ajustar a largura desta coluna" style={{position:"absolute",top:0,right:-4,bottom:0,width:8,cursor:"col-resize",zIndex:3,display:"flex",justifyContent:"center"}}>
                          <span style={{width:1,height:"100%",background:colunaArrastando?.chave===col.chave?"var(--arcd-action-primary)":"var(--arcd-border-default)"}}/>
                        </span>}
                      </th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {resumoSapatasFundacao.linhas.map(({tipo,calc})=>{
                      // "step=any" com type=number não aceita vírgula decimal (teclado
                      // brasileiro digita "0,2") - o navegador filtra a vírgula e deixa
                      // um valor truncado/inválido no campo. Normaliza para ponto antes
                      // de gravar.
                      const numInput=(campo,largura="100%",rotulo=ROTULO_CAMPO_SAPATA[campo])=><StandardInput type="number" step="any" min="0" className="sapata-num-input" aria-label={rotulo} value={tipo[campo]} onChange={e=>atualizarSapataTipo(tipo.id,{[campo]:e.target.value.replace(",",".")})}
                        style={{width:largura,boxSizing:"border-box",padding:dSapatas.pad,border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)",textAlign:"right",fontSize:dSapatas.fonte}}/>;
                      const resultadoGeometria = (valor, campoConferido) => {
                        const conferido = campoConferido && tipo[campoConferido] != null && tipo[campoConferido] !== "";
                        if (tipo.geometriaPendente && !conferido) return <span style={{color:"var(--arcd-warning-text)"}} title="Geometria ainda não conferida. Não representa quantidade zero.">Pendente</span>;
                        return valor.toFixed(2);
                      };
                      const alturaGeometria = campo => {
                        if (!tipo.alturasProjetoCm) return numInput(campo);
                        const alturas = alturasReferenciaSapata(tipo);
                        const valor = campo === "alturaBase" ? alturas?.base : alturas?.trechoInclinado;
                        return <span title={`Referência do PDF: ${tipo.alturasProjetoCm} cm (total / borda). O trecho superior é inclinado; seu volume depende das dimensões do topo.`} style={{color:"var(--arcd-text-primary)"}}>{Number.isFinite(valor) && valor >= 0 ? valor.toLocaleString("pt-BR",{minimumFractionDigits:2}) : "Pendente"}</span>;
                      };
                      const armInput=(direcao,campo,largura="100%")=><StandardInput type="number" step="any" min="0" className="sapata-num-input" aria-label={`${campo==="quantidade"?"Quantidade":"Comprimento"} da armadura ${direcao==="armaduraX"?"X":"Y"}`} value={tipo[direcao]?.[campo]} onChange={e=>atualizarSapataTipo(tipo.id,{[direcao]:{...tipo[direcao],[campo]:e.target.value.replace(",",".")}})}
                        style={{width:largura,boxSizing:"border-box",padding:dSapatas.pad,border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)",textAlign:"right",fontSize:dSapatas.fonte}}/>;
                      const armSelect=direcao=><SelectControl aria-label={`Bitola da armadura ${direcao==="armaduraX"?"X":"Y"}`} value={tipo[direcao]?.bitola} onChange={e=>atualizarSapataTipo(tipo.id,{[direcao]:{...tipo[direcao],bitola:e.target.value}})}
                        >
                        {BITOLAS_ACO.map(b=><option key={b} value={b}>∅{b}</option>)}
                      </SelectControl>;
                      // Vermelho ganha de laranja: escavação insuficiente é um erro de
                      // medida (mais grave) - precisaRevisar é só "ainda não conferi".
                      const corLinha = calc.escavacaoInsuficiente ? `${C.red}0a` : (tipo.precisaRevisar ? `${C.orange}08` : "transparent");
                      const corFixa = calc.escavacaoInsuficiente ? (C.red+"14") : (tipo.precisaRevisar ? (C.orange+"10") : C.bg);
                      return (
                        <tr key={tipo.id} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)",background:corLinha}}>
                          <td style={{padding:dSapatas.pad,position:"sticky",left:0,zIndex:1,background:corFixa}}>
                            <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-1)"}}>
                              {tipo.precisaRevisar&&<span title="Importado do PDF - ainda não revisado. Editar qualquer campo desta linha remove este aviso." style={{flexShrink:0,width:7,height:7,borderRadius:"var(--arcd-radius-pill)",background:"var(--arcd-warning-text)"}}/>}
                              <StandardInput aria-label="Tipo (referência dos pilares)" value={tipo.tipo} onChange={e=>atualizarSapataTipo(tipo.id,{tipo:e.target.value})} placeholder="Ex.: P1, P4, P5..." style={{width:"100%",boxSizing:"border-box",padding:dSapatas.pad,border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",background:"var(--arcd-surface-page)",color:"var(--arcd-text-primary)",fontSize:dSapatas.fonte}}/>
                            </div>

                          </td>
                          <td style={{padding:dSapatas.pad,position:"sticky",left:larguraColunaEfetiva("tipo"),zIndex:1,background:corFixa,borderRight:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{numInput("qtd")}</td>
                          <td style={{padding:dSapatas.pad}}>{numInput("largura")}</td>
                          <td style={{padding:dSapatas.pad}}>{numInput("comprimento")}</td>
                          <td style={{padding:dSapatas.pad}}>{alturaGeometria("alturaBase")}</td>
                          <td style={{padding:dSapatas.pad}}>{alturaGeometria("alturaTronco")}</td>
                          <td style={{padding:dSapatas.pad}} title="Quanto a cova é maior que a sapata, de cada lado (2x este valor soma em largura e em comprimento)">{numInput("folgaEscavacao")}</td>
                          <td style={{padding:dSapatas.pad}}>{numInput("profundidadeEscavacao")}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",color:calc.escavacaoInsuficiente?"var(--arcd-danger-text)":"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}} title={calc.escavacaoInsuficiente?`⚠ A cova (${calc.larguraEscavacaoUnit.toFixed(2)} x ${calc.comprimentoEscavacaoUnit.toFixed(2)}m) é menor que o volume de concreto da sapata - confira as medidas, a sapata não cabe nessa escavação.`:`Cova: ${calc.larguraEscavacaoUnit.toFixed(2)} x ${calc.comprimentoEscavacaoUnit.toFixed(2)}m`}>{calc.escavacaoInsuficiente?"⚠ ":""}{calc.volumeEscavacaoTotal.toFixed(2)}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",color:"var(--arcd-text-secondary)"}}>{calc.areaConcretoMagroTotal.toFixed(2)}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",color:"var(--arcd-text-secondary)"}} title="Laterais verticais da base e faces verticais do trecho superior, quando presentes">{resultadoGeometria(calc.formaAreaTotal,"formaConferidaM2")}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",color:"var(--arcd-text-secondary)"}}>{tipo.alturasProjetoCm && !tipo.geometriaProjeto ? <span title="O volume conferido da sapata não é decomposto em prismas nesta tabela">—</span> : calc.volumeBaseTotal.toFixed(2)}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",color:"var(--arcd-text-secondary)"}}>{tipo.alturasProjetoCm && !tipo.geometriaProjeto ? <span title="O volume conferido da sapata não é decomposto em prismas nesta tabela">—</span> : calc.volumeTroncoTotal.toFixed(2)}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{resultadoGeometria(calc.volumeSapataTotal,"volumeConferidoM3")}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",color:"var(--arcd-warning-text)"}}>{resultadoGeometria(calc.reaterroTotal)}</td>
                          <td style={{padding:dSapatas.pad}}>{armSelect("armaduraX")}</td>
                          <td style={{padding:dSapatas.pad}}>{armInput("armaduraX","quantidade")}</td>
                          <td style={{padding:dSapatas.pad}}>{armInput("armaduraX","comprimento")}</td>
                          <td style={{padding:dSapatas.pad}}>{armSelect("armaduraY")}</td>
                          <td style={{padding:dSapatas.pad}}>{armInput("armaduraY","quantidade")}</td>
                          <td style={{padding:dSapatas.pad}}>{armInput("armaduraY","comprimento")}</td>
                          <td style={{padding:dSapatas.pad,textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{calc.pesoAcoTotal.toFixed(1)}</td>
                          <td style={{padding:dSapatas.pad}}><div className="sapata-row-actions">
                            <StandardButton variant="secondary" aria-label="Duplicar este tipo" type="button" title="Duplicar" onClick={()=>duplicarSapataTipo(tipo.id)} style={{display:"flex"}}><Ic n="copy" s={13}/></StandardButton>
                            <StandardButton variant="secondary" aria-label="Remover este tipo" type="button" title="Remover" onClick={()=>removerSapataTipo(tipo.id)}>×</StandardButton>
                          </div></td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {resumoSapatasFundacao.linhas.length>0&&<tfoot>
                    <tr style={{background:"var(--arcd-surface-muted)",fontWeight:"var(--arcd-font-weight-semibold)"}}>
                      <td style={{padding:dSapatas.padHeader,position:"sticky",left:0,zIndex:1,background:"var(--arcd-surface-muted)"}}>TOTAIS</td>
                      <td style={{position:"sticky",left:larguraColunaEfetiva("tipo"),zIndex:1,background:"var(--arcd-surface-muted)",borderRight:"var(--arcd-border-width) solid var(--arcd-border-default)"}}/>
                      <td/><td/><td/><td/><td/><td/>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right",color:"var(--arcd-action-primary)"}}>{resumoSapatasFundacao.totais.volumeEscavacao.toFixed(2)}</td>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right"}}>{resumoSapatasFundacao.totais.areaConcretoMagro.toFixed(2)}</td>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right"}}>{resumoSapatasFundacao.totais.formaArea.toFixed(2)}</td>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right"}}>{resumoSapatasFundacao.totais.volumeBase.toFixed(2)}</td>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right"}}>{resumoSapatasFundacao.totais.volumeTronco.toFixed(2)}</td>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right"}}>{resumoSapatasFundacao.totais.volumeSapata.toFixed(2)}</td>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right",color:"var(--arcd-warning-text)"}}>{resumoSapatasFundacao.totais.reaterro.toFixed(2)}</td>
                      <td/><td/><td/><td/><td/><td/>
                      <td style={{padding:dSapatas.padHeader,textAlign:"right",color:"var(--arcd-action-primary)"}}>{resumoSapatasFundacao.totais.pesoAco.toFixed(1)}</td>
                      <td/>
                    </tr>
                  </tfoot>}
                </table>
                {!resumoSapatasFundacao.linhas.length&&<p style={{padding:"var(--arcd-space-5)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Nenhum tipo de sapata cadastrado. Clique em "NOVO TIPO" para começar.</p>}
              </div>

              <details className="memory-disclosure sapata-technical-details"><summary>Referências do projeto e armaduras superiores</summary>
              {sapatasFundacao.filter(s=>s.alturasProjetoCm||s.armadurasSuperiores?.length).map(s=><details key={s.id} id={`conferencia-sapata-${s.id}`} className="memory-disclosure">
                <summary>{s.tipo} · {s.geometriaProjeto ? "Geometria extraída do projeto" : s.geometriaPendente ? "⚠ Geometria pendente" : "Conferência do projeto"} · {contar(s.qtd || 0,"peça","peças")}</summary>
                {s.geometriaProjeto&&<div>
                  <p>Fonte: {s.geometriaProjeto.fonte}. Base {fmtNum(s.largura)} × {fmtNum(s.comprimento)} m; topo {fmtNum(s.geometriaProjeto.topoLargura)} × {fmtNum(s.geometriaProjeto.topoComprimento)} m.</p>
                  <p>Base: {fmtNum(s.alturaBase)} m de altura. Trecho inclinado: {fmtNum(s.alturaTronco)} m. Volume = base retangular + prismoide de topo retangular. Fôrma = laterais verticais da base + faces verticais do trecho superior quando o topo chega à borda. Reaterro = escavação − volume da sapata.</p>
                  <p>Por peça: {fmtNum(calcularSapataTipo(s).volumeSapataUnit,4)} m³ de concreto · {fmtNum(calcularSapataTipo(s).formaAreaUnit,4)} m² de fôrma.</p>
                </div>}
                {s.alturasProjetoCm&&!s.geometriaProjeto&&<>
                  <p>Alturas impressas: {s.alturasProjetoCm} cm. Informe os quantitativos conferidos por peça, considerando o topo inclinado. As colunas de base/tronco não decompõem esse volume conferido.</p>
                  <EditableField label="CONCRETO CONFERIDO (M³/PEÇA)" value={s.volumeConferidoM3??""} onChange={v=>atualizarSapataTipo(s.id,{volumeConferidoM3:v,geometriaPendente:!(v!==""&&Number(v)>0&&Number(s.formaConferidaM2)>0)})}/>
                  <EditableField label="FÔRMA CONFERIDA (M²/PEÇA)" value={s.formaConferidaM2??""} onChange={v=>atualizarSapataTipo(s.id,{formaConferidaM2:v,geometriaPendente:!(v!==""&&Number(v)>0&&Number(s.volumeConferidoM3)>0)})}/>
                </>}
                {(s.armadurasSuperiores||[]).map((a,i)=><div key={i}>
                  <p>Armadura superior {i===0?"X":"Y"}: {a.quantidade} barras Ø{a.bitola}. Comprimento médio, conferir barras variáveis.</p>
                  <EditableField label="COMPRIMENTO SUPERIOR (M)" value={a.comprimento} onChange={v=>atualizarSapataTipo(s.id,{armadurasSuperiores:s.armadurasSuperiores.map((arm,j)=>j===i?{...arm,comprimento:v}:arm)})}/>
                </div>)}
              </details>)}
              </details>
              {resumoSapatasFundacao.acoPorBitola.length>0&&<div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>RESUMO DE AÇO POR BITOLA (já com 10% de perda)</p>
                <div style={{display:"flex",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginTop:"var(--arcd-space-1)"}}>
                  {resumoSapatasFundacao.acoPorBitola.map(l=><div key={l.bitola} style={{border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)"}}>
                    <b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>∅{l.bitola}mm</b><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginLeft:"var(--arcd-space-1)"}}>{l.kg.toFixed(1)} kg</span>
                  </div>)}
                  <div style={{border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-action-primary) 33%, transparent)",background:"color-mix(in srgb, var(--arcd-action-primary) 5%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-1) var(--arcd-space-2)"}}>
                    <b style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)"}}>TOTAL</b><span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",marginLeft:"var(--arcd-space-1)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{resumoSapatasFundacao.totais.pesoAco.toFixed(1)} kg</span>
                  </div>
                </div>
              </div>}

            </div>
                </details>
              </FloorSection>

              {floorPairs.map(([pav,label])=>{
                const totaisPav = totaisDoPavimento(pav);
                return (
                  <FloorSection key={pav} id={pav} sectionRef={registrarSecaoMemoria(pav)} title={`${label}${floors.find(f=>f.id===pav)?.nivelM != null ? ` · Nível ${fmtNum(floors.find(f=>f.id===pav).nivelM)} m` : ""}`}
                    resumo={<>
                      <Metric label="Concreto" value={fmtNum(totaisPav.concreto)} unit="m³"/>
                      <Metric label="Fôrma" value={fmtNum(totaisPav.forma)} unit="m²"/>
                      <Metric label="Aço" value={fmtNum(totaisPav.aco,1)} unit="kg"/>
                    </>}>
                    <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
                      {renderCardPilar(pav)}
                      {renderCardViga(pav)}
                      {floorsWithSlab.includes(pav) && renderCardLaje(pav)}
                      {renderCardAlvenaria(pav)}
                    </div>
                  </FloorSection>
                );
              })}
            </div>
          </div>
          </>)}

          {disciplinaMemoria==="hidrossanitario" && (() => {
            const hidro = hidrossanitarioDoOrc();
            const totalPecas = CHAVES_TABELAS_HIDROSSANITARIO
              .filter(([chave]) => chave!=="tubosRigidos" && chave!=="tubosFlexiveis")
              .reduce((s,[chave]) => s + somaQuantidade(hidro[chave]), 0);
            const totalMetrosTubo = somaComprimento(hidro.tubosRigidos) + somaComprimento(hidro.tubosFlexiveis);
            const secaoHidro = (chave, titulo, colunas, novaLinha, totalLabel, totalFn) => {
              const idSecao = `hidro-${chave}`;
              const lista = hidro[chave] || [];
              return (
                <StructuralElementSection key={chave} id={idSecao} sectionRef={registrarSecaoMemoria(idSecao)}
                  title={titulo} open={elementoEstaAberto(idSecao, chave==="conexoesAguaFria")} onToggle={()=>alternarElementoMemoria(idSecao, chave==="conexoesAguaFria")}
                  resumo={<Metric label="Linhas" value={lista.length}/>}>
                  <TabelaEditavel colunas={colunas} linhas={lista}
                    onChange={(i,patch)=>salvarTabelaHidrossanitario(chave, lista.map((l,idx)=>idx===i?{...l,...patch}:l))}
                    onAdd={()=>salvarTabelaHidrossanitario(chave, [...lista, novaLinha()])}
                    onRemove={i=>salvarTabelaHidrossanitario(chave, lista.filter((_,idx)=>idx!==i))}
                    totalLabel={totalLabel} totalValor={totalFn?totalFn(lista):""}/>
                </StructuralElementSection>
              );
            };
            return (
              <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                <div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                  <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>IMPORTAR PROJETO HIDROSSANITÁRIO (PDF)</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Lê a folha "Tabelas e Detalhes" do projeto (a que consolida o quantitativo da obra inteira) e preenche as 8 tabelas abaixo - você sempre confere antes de aplicar.</p></div>
                  <FilePicker buttonLabel="Selecionar PDF" accept=".pdf" disabled={pdfProcessando} onChange={e=>{const arquivo=e.target.files?.[0];e.target.value="";if(arquivo)processarPdfProjeto(arquivo,"hidrossanitario");}} onDragOver={e=>{e.preventDefault();setPdfArrastando(true);}} onDragLeave={()=>setPdfArrastando(false)}
                    onDrop={e=>{e.preventDefault();setPdfArrastando(false);const arquivo=e.dataTransfer.files?.[0];if(arquivo)processarPdfProjeto(arquivo,"hidrossanitario");}}
                    style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"var(--arcd-space-1)",border:`1.5px dashed ${pdfArrastando?"var(--arcd-action-primary)":"var(--arcd-border-default)"}`,background:pdfArrastando?"color-mix(in srgb, var(--arcd-action-primary) 4%, transparent)":"transparent",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3) var(--arcd-space-2)",cursor:pdfProcessando?"wait":"pointer"}}>

                    <Ic n="download" s={16} color={C.muted}/>
                    <span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-action-primary)"}}>{pdfProcessando?"Lendo PDF...":"Selecionar PDF"}</span>
                    <span style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>ou arraste o arquivo aqui</span>
                  </FilePicker>
                  {pdfAviso&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",lineHeight:"var(--arcd-line-height-normal)"}}>{pdfAviso}</p>}
                  {pdfPreviewHidrossanitario&&<div style={{border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-success-text) 33%, transparent)",background:"color-mix(in srgb, var(--arcd-success-text) 4%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                    <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-success-text)"}}>Encontrado - confira antes de aplicar.</p>
                    <div style={{border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 33%, transparent)",background:"color-mix(in srgb, var(--arcd-warning-text) 7%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
                      <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-warning-text)"}}>⚠ Reimportar substitui cada tabela inteira - nunca soma/duplica. É possível desfazer a última alteração após salvar.</p>
                    </div>
                    <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}>
                      {CHAVES_TABELAS_HIDROSSANITARIO.filter(([chave])=>pdfPreviewHidrossanitario[chave]?.length).map(([chave,label])=>(
                        <p key={chave} style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-primary)"}}><b>{label}:</b> {contar(pdfPreviewHidrossanitario[chave].length,"linha","linhas")}</p>
                      ))}
                    </div>
                    <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn size="sm" v="ghost" onClick={()=>setPdfPreviewHidrossanitario(null)}>DESCARTAR</Btn><Btn size="sm" onClick={()=>setConfirmarAplicarHidrossanitario(true)}><Ic n="check"/> APLICAR (SUBSTITUI A VERSÃO ANTERIOR)</Btn></div>
                  </div>}
                </div>

                <ConfirmDialog open={confirmarAplicarHidrossanitario} onOpenChange={aberto=>!aberto&&setConfirmarAplicarHidrossanitario(false)}
                  title="Aplicar tabelas do hidrossanitário" tone="danger" confirmLabel="Aplicar mesmo assim"
                  description={descricaoSubstituicaoHidrossanitario()}
                  onConfirm={()=>{aplicarPdfPreviewHidrossanitario();setConfirmarAplicarHidrossanitario(false);}}/>

                <div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-3)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
                    <div>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>ASSOCIAR ÀS COMPOSIÇÕES (IA)</p>
                      <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",maxWidth:520}}>Busca a composição SINAPI/ORSE mais próxima nas bases vinculadas a este orçamento para cada peça/conexão/tubo já lançado - associa direto quando só existe um candidato compatível, e só chama a IA para desempatar quando sobra mais de uma opção plausível. Só propõe - nada é adicionado ao orçamento sozinho, você confere e adiciona manualmente na aba Itens.</p>
                    </div>
                    <Btn size="sm" onClick={executarAssociacaoIA} disabled={matchIACarregando}>
                      <Ic n="ia" s={14}/> {matchIACarregando?"Associando...":"Associar automaticamente"}
                    </Btn>
                  </div>
                  {matchIAAviso&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)",lineHeight:"var(--arcd-line-height-normal)"}}>{matchIAAviso}</p>}
                  {matchIA&&(() => {
                    const porItemId = new Map(matchIA.matches.map(m=>[m.itemId,m]));
                    const associados = matchIA.matches.filter(m=>m.status==="associado").length;
                    const porRegra = matchIA.matches.filter(m=>m.status==="associado"&&m.origem==="regra").length;
                    const porIA = associados - porRegra;
                    return (
                      <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}>
                        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>
                          {associados} de {contar(matchIA.itens.length,"item","itens")} com composição sugerida.
                          {associados>0&&<span style={{fontWeight:"var(--arcd-font-weight-medium)",color:"var(--arcd-text-secondary)"}}> ({porRegra} por candidato único, {porIA} desempatados pela IA)</span>}
                        </p>
                        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)",maxHeight:420,overflow:"auto"}}>
                          {matchIA.itens.map(item => {
                            const m = porItemId.get(item.id);
                            const associado = m?.status==="associado";
                            return (
                              <div key={item.id} style={{border:`var(--arcd-border-width) solid ${associado?"var(--arcd-success-text)"+"44":"var(--arcd-warning-text)"+"44"}`,background:associado?"color-mix(in srgb, var(--arcd-success-text) 3%, transparent)":"color-mix(in srgb, var(--arcd-warning-text) 3%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",display:"flex",flexDirection:"column",gap:"var(--arcd-space-half)"}}>
                                <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"baseline"}}>
                                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{item.descricao} <span style={{color:"var(--arcd-text-secondary)",fontWeight:"var(--arcd-font-weight-medium)"}}>({fmtNum(item.quantidade)} {item.unidade})</span></p>
                                  <span style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:associado?"var(--arcd-success-text)":"var(--arcd-warning-text)",whiteSpace:"nowrap"}}>{associado?"ASSOCIADO":"PENDENTE"}</span>
                                </div>
                                {associado ? (
                                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-primary)"}}>
                                    <span style={{fontWeight:"var(--arcd-font-weight-semibold)",color:m.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{m.fonte}</span> {m.codigo} - {m.descricao}
                                    <span style={{color:"var(--arcd-text-secondary)"}}> · {Math.round((m.confianca||0)*100)}% confiança · {m.origem==="ia"?"desempate por IA":"candidato único"}</span>
                                  </p>
                                ) : null}
                                {m?.justificativa&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",fontStyle:"italic"}}>{m.justificativa}</p>}
                                {associado&&(
                                  <div style={{display:"flex",gap:"var(--arcd-space-3)",alignItems:"center"}}>
                                    <StandardButton variant="secondary" onClick={()=>{navigator.clipboard?.writeText(m.codigo);showToast("Código copiado.");}}>Copiar código</StandardButton>
                                    <StandardButton variant="secondary" onClick={()=>abrirAplicarMatchIA(m,item)}>+ Adicionar ao orçamento</StandardButton>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <FloorSection id="hidrossanitario" sectionRef={registrarSecaoMemoria("hidrossanitario")} title="HIDROSSANITÁRIO"
                  resumo={<>
                    <Metric label="Peças e conexões" value={fmtNum(totalPecas,0)} unit="un"/>
                    <Metric label="Tubulação" value={fmtNum(totalMetrosTubo)} unit="m"/>
                  </>}>
                  <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
                    {secaoHidro("conexoesAguaFria","Conexões - água fria",
                      [{chave:"codigo",rotulo:"Código",largura:"70px"},{chave:"descricao",rotulo:"Descrição"},{chave:"quantidade",rotulo:"Qtd",largura:"64px",numero:true}],
                      novaLinhaConexao, "Total de peças", lista=>fmtNum(somaQuantidade(lista),0))}
                    {secaoHidro("conexoesEsgoto","Conexões - esgoto",
                      [{chave:"codigo",rotulo:"Código",largura:"70px"},{chave:"descricao",rotulo:"Descrição"},{chave:"quantidade",rotulo:"Qtd",largura:"64px",numero:true}],
                      novaLinhaConexao, "Total de peças", lista=>fmtNum(somaQuantidade(lista),0))}
                    {secaoHidro("caixasRalosComplementos","Caixas, ralos e complementos",
                      [{chave:"descricao",rotulo:"Descrição"},{chave:"tipoSistema",rotulo:"Tipo de sistema",largura:"140px"},{chave:"quantidade",rotulo:"Qtd",largura:"64px",numero:true}],
                      novaLinhaCaixa, "Total", lista=>fmtNum(somaQuantidade(lista),0))}
                    {secaoHidro("pecasHidraulicasSanitarias","Peças hidráulicas e sanitárias",
                      [{chave:"descricao",rotulo:"Descrição"},{chave:"abreviatura",rotulo:"Abreviatura",largura:"120px"},{chave:"tipoSistema",rotulo:"Tipo de sistema",largura:"120px"},{chave:"quantidade",rotulo:"Qtd",largura:"64px",numero:true}],
                      novaLinhaPeca, "Total", lista=>fmtNum(somaQuantidade(lista),0))}
                    {secaoHidro("registrosAcessorios","Registros e acessórios",
                      [{chave:"descricao",rotulo:"Descrição"},{chave:"quantidade",rotulo:"Qtd",largura:"64px",numero:true}],
                      novaLinhaContagem, "Total", lista=>fmtNum(somaQuantidade(lista),0))}
                    {secaoHidro("calhasPluviais","Calhas pluviais",
                      [{chave:"descricao",rotulo:"Descrição"},{chave:"quantidade",rotulo:"Qtd",largura:"64px",numero:true}],
                      novaLinhaContagem, "Total", lista=>fmtNum(somaQuantidade(lista),0))}
                    {secaoHidro("tubosRigidos","Tubos rígidos",
                      [{chave:"descricao",rotulo:"Descrição"},{chave:"abreviatura",rotulo:"Abrev.",largura:"80px"},{chave:"sistema",rotulo:"Sistema",largura:"90px"},{chave:"diametroMm",rotulo:"Ø (mm)",largura:"70px",numero:true},{chave:"comprimentoM",rotulo:"Compr. (m)",largura:"80px",numero:true}],
                      novaLinhaTuboRigido, "Total", lista=>`${fmtNum(somaComprimento(lista))} m`)}
                    {secaoHidro("tubosFlexiveis","Tubos flexíveis",
                      [{chave:"descricao",rotulo:"Descrição"},{chave:"diametroMm",rotulo:"Ø (mm)",largura:"70px",numero:true},{chave:"comprimentoM",rotulo:"Compr. (m)",largura:"80px",numero:true}],
                      novaLinhaTuboFlexivel, "Total", lista=>`${fmtNum(somaComprimento(lista))} m`)}
                  </div>
                </FloorSection>
              </div>
            );
          })()}
        </div>
      )}

      {checkEdit&&<Modal title="Revisar item do orçamento" onClose={()=>setCheckEdit(null)} wide>
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
          <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{checkEdit.titulo}</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-1)"}}>{checkEdit.detalhe}</p>{checkEdit.acaoSugerida&&<p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",lineHeight:"var(--arcd-line-height-normal)",marginTop:"var(--arcd-space-1)"}}><b>Próxima ação sugerida:</b> {checkEdit.acaoSugerida}</p>}</div>
          <div><p style={{fontSize:"var(--arcd-type-caption)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-secondary)",textTransform:"uppercase",marginBottom:"var(--arcd-space-1)"}}>Decisão do operador</p><div style={{display:"grid",gridTemplateColumns:formGrid(3),gap:"var(--arcd-space-1)"}}>{[["pendente","Pendente",C.orange],["corrigido","Corrigido",C.green],["ignorado","Ignorar",C.muted]].map(([status,label,color])=><StandardButton variant="secondary" key={status} onClick={()=>setCheckEdit(item=>({...item,status}))}>{label}</StandardButton>)}</div></div>
          <label style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-1)"}}><span style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>Observação {checkEdit.status==="ignorado"?"*":""}</span><TextareaControl rows={4} value={checkEdit.observacao||""} onChange={e=>setCheckEdit(item=>({...item,observacao:e.target.value}))} placeholder={checkEdit.status==="corrigido"?"Descreva o que foi corrigido e onde conferir.":checkEdit.status==="ignorado"?"Justifique por que o item não se aplica ao escopo.":"Registre a dúvida, responsável ou ação combinada."} style={{background:"var(--arcd-surface-page)",border:"1.5px solid var(--arcd-border-default)",color:"var(--arcd-text-primary)",padding:"var(--arcd-space-2)",borderRadius:"var(--arcd-radius-control)",fontSize:"var(--arcd-type-control)",outline:"none",resize:"vertical",fontFamily:"var(--arcd-font-sans)"}}/></label>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>A decisão ficará vinculada a este orçamento com operador e data. A IA nunca marca um item como corrigido ou ignorado automaticamente.</p>
          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}><Btn v="ghost" onClick={()=>setCheckEdit(null)} full>Cancelar</Btn><Btn onClick={salvarRevisaoChecklist} full><Ic n="check"/> Salvar revisão</Btn></div>
        </div>
      </Modal>}

      {analiseReferencia&&<Modal title={`${analiseReferencia.tipoItem==="COMPOSICAO"?"Composição":"Insumo"} ${analiseReferencia.fonte} ${analiseReferencia.codigo}`} onClose={()=>{setAnaliseReferencia(null);setAnaliseComponentes([]);setAnaliseReferenciaAviso("");}} wide>
        <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-2)"}}>
          <div style={{background:"var(--arcd-surface-muted)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)"}}>
            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>{analiseReferencia.descricao}</p>
            <div style={{display:"flex",gap:"var(--arcd-space-3)",flexWrap:"wrap",marginTop:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>
              <span><b>Tipo:</b> {analiseReferencia.tipoItem==="COMPOSICAO"?"Composição":"Insumo"}</span>
              <span><b>Unidade:</b> {analiseReferencia.unidade||"UN"}</span>
              <span><b>Preço:</b> {fmt(precoDoItem(analiseReferencia,orc))}</span>
              {analiseReferencia.doOrcamento&&<span><b>Quantidade no orçamento:</b> {Number(analiseReferencia.quantidadeOrc||0).toLocaleString("pt-BR",{maximumFractionDigits:4})} {analiseReferencia.unidade||"UN"}</span>}
              {analiseReferencia.doOrcamento&&<span><b>Custo da linha:</b> {fmt(Number(analiseReferencia.quantidadeOrc||0)*precoDoItem(analiseReferencia,orc))}</span>}
              <span><b>Data-base:</b> {analiseReferencia.dataBase||orc?.dataBase||"-"}</span>
              {analiseReferencia.uf&&<span><b>UF:</b> {analiseReferencia.uf}</span>}
              {analiseReferencia.classificacao&&<span><b>Classificação:</b> {analiseReferencia.classificacao}</span>}
              {analiseReferencia.versaoAplicada&&<span><b>Versão aplicada:</b> {analiseReferencia.versaoAplicada}</span>}
            </div>
          </div>

          {analiseReferenciaLoading&&<p style={{padding:"var(--arcd-space-4)",textAlign:"center",fontSize:"var(--arcd-type-label)",color:"var(--arcd-action-primary)",fontWeight:"var(--arcd-font-weight-semibold)"}}>CARREGANDO ANÁLISE...</p>}
          {analiseReferenciaAviso&&<div style={{background:"color-mix(in srgb, var(--arcd-warning-text) 6%, transparent)",border:"var(--arcd-border-width) solid color-mix(in srgb, var(--arcd-warning-text) 33%, transparent)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2)",fontSize:"var(--arcd-type-label)",color:"var(--arcd-warning-text)"}}>{analiseReferenciaAviso}</div>}

          {analiseReferencia.memoriaTexto&&<div style={{background:"var(--arcd-surface-page)",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)",marginBottom:"var(--arcd-space-1)"}}>MEMÓRIA DE PREÇOS DO ITEM</p>
            <pre style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:"var(--arcd-line-height-normal)",whiteSpace:"pre-wrap",fontFamily:"var(--arcd-font-sans)",margin:0}}>{analiseReferencia.memoriaTexto}</pre>
          </div>}

          {analiseReferencia.tipoItem==="COMPOSICAO"&&!analiseReferenciaLoading&&analiseComponentes.length>0&&<>
            <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"center"}}><p style={{fontSize:"var(--arcd-type-body)",fontWeight:"var(--arcd-font-weight-semibold)",color:"var(--arcd-text-primary)"}}>COMPOSIÇÃO ANALÍTICA DIRETA</p><b style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-action-primary)"}}>{fmt(analiseComponentes.reduce((s,item)=>s+Number(item.coeficiente||0)*precoDoItem(item,orc),0))}</b></div>
            <div style={{overflowX:"auto",border:"var(--arcd-border-width) solid var(--arcd-border-default)",borderRadius:"var(--arcd-radius-control)",maxHeight:390,overflowY:"auto"}}><table className="arcd-data-table__table" style={{width:"100%",minWidth:760,borderCollapse:"collapse"}}>
              <thead className="arcd-sticky-table-header" style={{zIndex:1}}><tr style={{background:"var(--arcd-surface-muted)"}}>{["TIPO","FONTE","CÓDIGO","DESCRIÇÃO","UN.","COEFICIENTE","PREÇO UNIT.","TOTAL"].map(h=><th key={h} style={{padding:"var(--arcd-space-2) var(--arcd-space-1)",textAlign:["COEFICIENTE","PREÇO UNIT.","TOTAL"].includes(h)?"right":"left",color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-label)",borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>{h}</th>)}</tr></thead>
              <tbody>{analiseComponentes.map((item,index)=><tr key={`${item.itemType}-${item.itemCode}-${index}`} style={{borderBottom:"var(--arcd-border-width) solid var(--arcd-border-default)"}}>
                <td style={{padding:"var(--arcd-space-1)",color:item.itemType==="COMPOSICAO"?"var(--arcd-success-text)":"var(--arcd-warning-text)",fontWeight:"var(--arcd-font-weight-semibold)"}}>{item.itemType}</td>
                <td style={{padding:"var(--arcd-space-1)",fontWeight:"var(--arcd-font-weight-semibold)",color:item.fonte==="ORSE"?"var(--arcd-action-primary)":"var(--arcd-action-primary)"}}>{item.fonte}</td><td style={{padding:"var(--arcd-space-1)"}}>{item.itemCode}</td>
                <td title={item.descricao} style={{padding:"var(--arcd-space-1)",maxWidth:310,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{item.descricao}</td><td style={{padding:"var(--arcd-space-1)"}}>{item.unidade}</td>
                <td style={{padding:"var(--arcd-space-1)",textAlign:"right"}}>{Number(item.coeficiente||0).toLocaleString("pt-BR",{maximumFractionDigits:8})}</td><td style={{padding:"var(--arcd-space-1)",textAlign:"right"}}>{fmt(precoDoItem(item,orc))}</td><td style={{padding:"var(--arcd-space-1)",textAlign:"right",fontWeight:"var(--arcd-font-weight-semibold)"}}>{fmt(Number(item.coeficiente||0)*precoDoItem(item,orc))}</td>
              </tr>)}</tbody>
            </table></div>
          </>}

          <div style={{display:"flex",justifyContent:"flex-end",gap:"var(--arcd-space-2)",flexWrap:"wrap"}}>
            {/* Clonar so faz sentido para composicao que vive na base de referencia.
                Composicao propria e cotacao ja sao da empresa - para essas o
                caminho e editar/duplicar na aba Próprias. */}
            {analiseReferencia.tipoItem==="COMPOSICAO"
              && !/^(PR[ÓO]PRIA|EXTERNO|COTA[CÇ][AÃ]O)$/.test(String(analiseReferencia.fonte||"").toUpperCase())
              && !analiseReferencia.memoriaTexto
              && <Btn v="success" onClick={()=>{const item=analiseReferencia;setAnaliseReferencia(null);clonarComposicaoReferencia(item);}}>CLONAR PARA A EMPRESA</Btn>}
            <Btn v="ghost" onClick={()=>{setAnaliseReferencia(null);setAnaliseComponentes([]);setAnaliseReferenciaAviso("");}}>FECHAR</Btn>
          </div>
        </div>
      </Modal>}

      <ConfirmDialog open={!!confirmDelEtapa} onOpenChange={aberto=>!aberto&&setConfirmDelEtapa(null)}
        title="Excluir etapa" tone="danger" confirmLabel="Excluir"
        description={confirmDelEtapa?.aviso}
        onConfirm={executarDelEtapa}/>
    </div>
  );
}
