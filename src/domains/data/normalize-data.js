// Normalização do snapshot da empresa (carregar e salvar). Saiu de
// src/LegacyApp.jsx em 14/12/2026 sem mudança de regra.
import { normalizeApprovalInstances } from "../aprovacoes/index.js";
import { normalizeRealEstateCommercial } from "../comercial/real-estate";
import { UNIDADES_PADRAO } from "../compras/LegacySupport.jsx";
import { APP_SCHEMA_VERSION, finalizeNormalizedData } from "./record-schema";
import { valorPagamentoNota } from "../financeiro/payables";
import { CONDOMINIOS_PADRAO } from "../licenciamento/catalog.js";
import { DIA_VENC_1_PADRAO, DIA_VENC_2_PADRAO } from "../licenciamento/legacy-checklists.js";
import { normalizeUnionDuesConfig } from "../ponto/union-dues";
import { migrateSupplyData } from "../suprimentos/migration";
import { formatarCodigoArcd, maiusculoOrcamento, uid } from "../../legacy/format.js";
import { companyIsolationActive } from "../../lib/company-scope.js";

//
// KANBAN - fases do fluxo de obra
//
//
// As colunas do quadro. São CADASTRÁVEIS: estas são só o ponto de partida,
// espelhando o fluxo típico (estudo → aprovações → executivo → obra).
// Renomear, recolorir, reordenar e excluir é tudo pela interface.
const FASES_PADRAO = [
  { nome: "Estudo Preliminar",      cor: "#6B6459" },
  { nome: "Anteprojeto",            cor: "#0D47A1" },
  { nome: "Projeto Legal",          cor: "#4A148C" },
  { nome: "Análise do Condomínio",  cor: "#B71C1C" },
  { nome: "Análise da Prefeitura",  cor: "#C2185B" },
  { nome: "Projeto Executivo",      cor: "#1E6B31" },
  { nome: "Orçamento e Planejamento", cor: "#00796B" },
  { nome: "Obra",                   cor: "#D4AF37" },
  { nome: "Concluída",              cor: "#3D3530" },
];


export const DEFAULT = () => ({
  schemaVersion: APP_SCHEMA_VERSION,
  userName: "",
  config: {
    companyName: "ArcD Obras",
    productName: "Gestão de Equipes",
    hrEmail: "",
    hrName: "",
    hrPhone: "",
    whatsappCompras: "",
    cnpj: "",
    aliquotaISS: 0,
    aliquotaPIS: 0,
    aliquotaCOFINS: 0,
    aliquotaIR: 0,
    aliquotaCSLL: 0,
    approverEmail: companyIsolationActive() ? "" : "hygorlp@gmail.com",
    // Pasta geral compartilhada pelo administrador. Os arquivos continuam no
    // OneDrive; o banco guarda apenas este link e o link de cada obra.
    oneDriveRootUrl: companyIsolationActive() ? "" : "https://1drv.ms/f/c/a55d2e2d0945f9e2/IgBoeuUoNoRhQ7ZCB6BqyWItATrPGETdoIzn_C95Np35poA?e=zfeVfe",
    paymentHolidays: [],
    unionDues: normalizeUnionDuesConfig(),
  },
  unidades: UNIDADES_PADRAO.map(u => ({ id: uid(), sigla: u.sigla, nome: u.nome })),
  fases: FASES_PADRAO.map((f, i) => ({ id: uid(), nome: f.nome, cor: f.cor, ordem: i })),
  obras: [
    { id: uid(), name: "Obra 1", address: "", condominioId:"", condominioNome:"", quadra:"", lote:"", engineer: "", engineerId: "", startDate: "", status: "active", areaM2: 0, oneDriveUrl: "", contractType: "fixed_labor", contractValue: 0, adminPercentage: 0, billingType: "mensal_fixo", parcelaMensal: 0, contractStart: "", contractEnd: "", totalParcelas: 0, billingFrequency: "mensal", diaVenc1: DIA_VENC_1_PADRAO, diaVenc2: DIA_VENC_2_PADRAO, entrada: 0, entradaDate: "", hasCaixa: false },
    { id: uid(), name: "Obra 2", address: "", condominioId:"", condominioNome:"", quadra:"", lote:"", engineer: "", engineerId: "", startDate: "", status: "active", areaM2: 0, oneDriveUrl: "", contractType: "fixed_labor", contractValue: 0, adminPercentage: 0, billingType: "mensal_fixo", parcelaMensal: 0, contractStart: "", contractEnd: "", totalParcelas: 0, billingFrequency: "mensal", diaVenc1: DIA_VENC_1_PADRAO, diaVenc2: DIA_VENC_2_PADRAO, entrada: 0, entradaDate: "", hasCaixa: false },
  ],
  condominios: CONDOMINIOS_PADRAO.map(x=>({...x})),
  engineeringProjects: [],
  workFileCabinets: [],
  licencas: [],
  employees: [],
  titulosFolha: [],
  attendance: {},
  advances: [],
  payments: [],
  medicoes: [],
  outrasDesp: [],
  despesasEmpresa: [],   // despesas fixas e variáveis da empresa
  caixaObra: [],         // caixa de obra (aportes do cliente + gastos)
  notasFiscais: [],      // recepção fiscal; arquivos ficam no OneDrive
  fechamentosFinanceiros: [], // snapshots imutáveis do fechamento mensal
  documentosMovimentacoes: [], // anexos auditáveis das linhas do administrativo financeiro
  orcamentos: [],        // orçamentos (itens com preço congelado na data-base)
  conferencias: [],      // vistorias técnicas e pendências rastreadas por obra
  qualidadeRegistros: [],// FVS/FVM e não conformidades auditáveis
  baseFavoritos: [],     // composições usadas com frequência (base curada)
  solicitacoesCompra: [],// requisições da engenharia/obra para o setor de compras
  comercial: {
    leads:[], atividades:[], reunioes:[], propostas:[], contratos:[], clientes:[], parceiros:[], metas:[], comissoes:[], vendas:[],
    empreendimentos:[], unidadesImobiliarias:[], imoveisAvulsos:[], reservasImobiliarias:[],
    vendasImobiliarias:[], visitasImobiliarias:[], corretores:[], funilImobiliario:[],
  },
  usuarios: [],   // sistema de login e permissões
  terceirizados: [],
  pagsTerceiros: [],
  rescisoes: [],
  attendanceLocks: {},
  quinzenasArquivadas: {},   // marcador local: quinzenas movidas para linhas proprias
  unlockRequests: [],
  dailyCheckDate: "",
  changeLog: [],
  // Pendências de dados históricos que não podem ser "consertadas" pela
  // normalização. A Central do Administrador passa a tratá-las com auditoria.
  qualidadeDados: [],
  // Módulo versionado de marcos e Curva A. As listas começam vazias para não
  // alterar nenhum fato legado durante a migração idempotente.
  suprimentosConfig: {},
  curvaAbcSnapshots: [],
  planosSuprimento: [],
  marcosSuprimento: [],
  alertasSuprimento: [],
  reservasEstoque: [],
});

// ---------------------------------------------------------------------------
//  MERGE DE DADOS (resolução de conflito entre dois editores)
//  O banco é um blob único, então quando duas pessoas salvam quase juntas, a
//  segunda é recusada. Em vez de escolher "tudo meu" ou "tudo dele", mesclamos
//  por seção e por id:
//   - servidor = o que já foi salvo (inclui o trabalho da outra pessoa)
//   - meu      = o que EU tentei salvar
//   - base     = a versão que EU tinha quando comecei (para saber o que EU mudei)
//  Regra por lista com id: parte do servidor; para cada item que EU alterei ou
//  criei (comparando com a base), aplico a MINHA versão. Item que só a outra
//  pessoa tocou fica como está no servidor. Item que EU apaguei (estava na base,
//  sumiu do meu) é removido. Campos escalares (não-lista) que eu mudei em
//  relação à base vencem; o resto fica do servidor.
// ---------------------------------------------------------------------------
export const normalizeData = incoming => {
  const base = DEFAULT();
  const d = migrateSupplyData(incoming && typeof incoming === "object" ? incoming : {});
  // Migração única e estável dos códigos internos. Códigos ARCD já gravados
  // são preservados; composições antigas (CP-001, códigos livres etc.) recebem
  // o próximo número disponível sem colidir com insumos já cadastrados.
  const reservados=new Set((d.materiais||[]).map(x=>String(x.codigo||"").trim().toUpperCase()).filter(c=>/^ARCD\d+$/.test(c)));
  [...(d.composicoesEmpresa||[]),...(d.composicoes||[])].forEach(x=>{const c=String(x.codigo||"").trim().toUpperCase();if(/^ARCD\d+$/.test(c))reservados.add(c);});
  const atribuidos=new Set(); let sequenciaArcd=1;
  const migrarCodigoArcd=codigo=>{
    const atual=String(codigo||"").trim().toUpperCase();
    if(/^ARCD\d+$/.test(atual)&&!atribuidos.has(atual)){atribuidos.add(atual);return atual;}
    let novo; do{novo=formatarCodigoArcd(sequenciaArcd++);}while(reservados.has(novo)||atribuidos.has(novo));
    reservados.add(novo);atribuidos.add(novo);return novo;
  };
  const codigosEmpresa=(d.composicoesEmpresa||[]).map(x=>migrarCodigoArcd(x.codigo));
  const codigosEstoque=(d.composicoes||[]).map(x=>migrarCodigoArcd(x.codigo));
  const mapaCodigoComposicao=new Map((d.composicoesEmpresa||[]).map((x,i)=>[maiusculoOrcamento(x.codigo).trim(),codigosEmpresa[i]]).filter(([antigo])=>antigo));
  const codigoMigrado=(codigo,fonte="")=>["PRÓPRIA","PROPRIA"].includes(maiusculoOrcamento(fonte))?(mapaCodigoComposicao.get(maiusculoOrcamento(codigo).trim())||maiusculoOrcamento(codigo)):maiusculoOrcamento(codigo);
  const composicaoSerializadaMigrada=valor=>{
    if(!valor||typeof valor!=="string")return valor||"";
    try{return JSON.stringify(JSON.parse(valor).map(item=>item?.tipoItem==="COMPOSICAO"?{...item,codigo:codigoMigrado(item.codigo,"PRÓPRIA")}:item));}
    catch{return valor;}
  };

  const normalized = {
    ...base,
    ...d,
    config: {
      ...base.config,
      ...(d.config || {}),
      approverEmail: d.config?.approverEmail || (companyIsolationActive() ? "" : "hygorlp@gmail.com"),
      oneDriveRootUrl: d.config?.oneDriveRootUrl ?? (companyIsolationActive() ? "" : base.config.oneDriveRootUrl),
      hrPhone: d.config?.hrPhone || "",
      whatsappCompras: d.config?.whatsappCompras || "",
      aliquotaISS:    Number(d.config?.aliquotaISS    || 0),
      aliquotaPIS:    Number(d.config?.aliquotaPIS    || 0),
      aliquotaCOFINS: Number(d.config?.aliquotaCOFINS || 0),
      aliquotaIR:     Number(d.config?.aliquotaIR     || 0),
      aliquotaCSLL:   Number(d.config?.aliquotaCSLL   || 0),
      paymentHolidays: Array.isArray(d.config?.paymentHolidays) ? d.config.paymentHolidays : [],
      unionDues: normalizeUnionDuesConfig(d.config?.unionDues),
    },
    comercial: (()=>{
      const c=d.comercial&&typeof d.comercial==="object"?d.comercial:{};
      return normalizeRealEstateCommercial({
        ...c,
        leads:Array.isArray(c.leads)?c.leads.map(l=>({...l,id:l.id||uid(),nome:l.nome||"",tipoPessoa:l.tipoPessoa||"PF",telefone:l.telefone||"",whatsapp:l.whatsapp||"",email:l.email||"",cidade:l.cidade||"",origem:l.origem||"",indicadoPorClienteId:l.indicadoPorClienteId||"",indicadoPorObraId:l.indicadoPorObraId||"",indicadoPorNome:l.indicadoPorNome||"",responsavelId:l.responsavelId||"",servico:l.servico||"",orcamentoEstimado:Number(l.orcamentoEstimado||0),prazoDesejado:l.prazoDesejado||"",probabilidade:Number(l.probabilidade||10),fechamentoPrevisto:l.fechamentoPrevisto||"",temperatura:l.temperatura||"morno",observacoes:l.observacoes||"",endereco:l.endereco||"",condominio:l.condominio||"",lote:l.lote||"",areaTerreno:Number(l.areaTerreno||0),areaConstrucao:Number(l.areaConstrucao||0),pavimentos:Number(l.pavimentos||0),tipoServico:l.tipoServico||"",prazoPretendido:l.prazoPretendido||"",padrao:l.padrao||"alto",orcamentoDisponivel:Number(l.orcamentoDisponivel||0),projetosExistentes:l.projetosExistentes||"",etapa:l.etapa||"novo",etapaDesde:l.etapaDesde||l.createdAt||new Date().toISOString(),proximaAtividade:l.proximaAtividade||"",proximaAtividadeEm:l.proximaAtividadeEm||"",status:l.status||"ativo",createdAt:l.createdAt||new Date().toISOString(),updatedAt:l.updatedAt||"",documentos:Array.isArray(l.documentos)?l.documentos:[],historico:Array.isArray(l.historico)?l.historico:[],motivoPerda:l.motivoPerda||"",concorrente:l.concorrente||"",valorConcorrente:Number(l.valorConcorrente||0),reativacaoEm:l.reativacaoEm||"",qualificacao:l.qualificacao||"",documento:l.documento||"",campanha:l.campanha||"",empreendimentoInteresseId:l.empreendimentoInteresseId||"",unidadesInteresse:Array.isArray(l.unidadesInteresse)?l.unidadesInteresse:[],tipoImovel:l.tipoImovel||"",finalidade:l.finalidade||"compra",faixaPreco:Number(l.faixaPreco||0),valorEntrada:Number(l.valorEntrada||0),rendaMensal:Number(l.rendaMensal||0),necessitaFinanciamento:l.necessitaFinanciamento===true,usaFgts:l.usaFgts===true,prazoCompra:l.prazoCompra||"",bairroDesejado:l.bairroDesejado||"",caracteristicasDesejadas:l.caracteristicasDesejadas||"",consentimentoDados:l.consentimentoDados===true,ultimaInteracao:l.ultimaInteracao||"",score:Number(l.score||0)})):[],
        atividades:Array.isArray(c.atividades)?c.atividades.map(a=>({...a,id:a.id||uid(),leadId:a.leadId||"",tipo:a.tipo||"followup",titulo:a.titulo||"",dataHora:a.dataHora||"",responsavelId:a.responsavelId||"",status:a.status||"pendente",observacoes:a.observacoes||"",createdAt:a.createdAt||new Date().toISOString()})):[],
        reunioes:Array.isArray(c.reunioes)?c.reunioes.map(r=>({...r,id:r.id||uid(),leadId:r.leadId||"",dataHora:r.dataHora||"",tipo:r.tipo||"presencial",local:r.local||"",participantes:r.participantes||"",responsavelComercialId:r.responsavelComercialId||"",responsavelTecnicoId:r.responsavelTecnicoId||"",pauta:r.pauta||"",resumo:r.resumo||"",necessidades:r.necessidades||"",objecoes:r.objecoes||"",orcamentoDisponivel:Number(r.orcamentoDisponivel||0),proximosPassos:r.proximosPassos||"",proximoContato:r.proximoContato||"",status:r.status||"agendada",documentos:Array.isArray(r.documentos)?r.documentos:[]})):[],
        propostas:Array.isArray(c.propostas)?c.propostas.map(p=>({...p,id:p.id||uid(),numero:p.numero||"",versao:Number(p.versao||1),leadId:p.leadId||"",clienteId:p.clienteId||"",objeto:p.objeto||"",escopo:p.escopo||"",inclusos:p.inclusos||"",exclusos:p.exclusos||"",entregaveis:p.entregaveis||"",prazo:p.prazo||"",valor:Number(p.valor||0),formaPagamento:p.formaPagamento||"",validade:p.validade||"",responsabilidades:p.responsabilidades||"",premissas:p.premissas||"",status:p.status||"rascunho",createdAt:p.createdAt||new Date().toISOString(),enviadoEm:p.enviadoEm||"",visualizadoEm:p.visualizadoEm||"",aceitoEm:p.aceitoEm||"",rejeitadoEm:p.rejeitadoEm||"",desconto:Number(p.desconto||0),documentos:Array.isArray(p.documentos)?p.documentos:[],historico:Array.isArray(p.historico)?p.historico:[],negociacoes:Array.isArray(p.negociacoes)?p.negociacoes:[]})):[],
        contratos:Array.isArray(c.contratos)?c.contratos.map(k=>({...k,id:k.id||uid(),numero:k.numero||"",leadId:k.leadId||"",propostaId:k.propostaId||"",clienteId:k.clienteId||"",contratante:k.contratante||"",objeto:k.objeto||"",escopo:k.escopo||"",valor:Number(k.valor||0),entrada:Number(k.entrada||0),parcelas:Number(k.parcelas||1),diaVencimento:Number(k.diaVencimento||5),prazo:k.prazo||"",inicio:k.inicio||"",conclusao:k.conclusao||"",responsabilidades:k.responsabilidades||"",responsavelComercialId:k.responsavelComercialId||"",responsavelTecnicoId:k.responsavelTecnicoId||"",status:k.status||"elaboracao",elaboradoEm:k.elaboradoEm||new Date().toISOString(),enviadoEm:k.enviadoEm||"",visualizadoEm:k.visualizadoEm||"",assinadoEm:k.assinadoEm||"",documentosRecebidos:!!k.documentosRecebidos,entradaPaga:!!k.entradaPaga,entradaPagaEm:k.entradaPagaEm||"",recebimentosEntrada:Array.isArray(k.recebimentosEntrada)?k.recebimentosEntrada.map(r=>({id:r.id||uid(),valor:Number(r.valor||0),data:r.data||"",origem:r.origem||"manual",transacaoId:r.transacaoId||"",conciliado:!!r.conciliado,observacao:r.observacao||""})):[],escopoValidado:!!k.escopoValidado,obraId:k.obraId||"",documentos:Array.isArray(k.documentos)?k.documentos:[]})):[],
        // Pesquisa de satisfacao na entrega. Nota 0-10 (NPS): 9-10 promotor,
        // 7-8 neutro, 0-6 detrator. Promotor e candidato natural a indicar;
        // detrator e risco de anti-indicacao e precisa de acao antes de virar
        // caso perdido.
        pesquisas:Array.isArray(c.pesquisas)?c.pesquisas.map(p=>({
          id:p.id||uid(), clienteId:p.clienteId||"", obraId:p.obraId||"",
          nota:Math.max(0,Math.min(10,Number(p.nota||0))),
          comentario:p.comentario||"", data:p.data||"",
          indicaria:p.indicaria!==false,
          pediuIndicacao:!!p.pediuIndicacao,
          createdAt:p.createdAt||new Date().toISOString(),
        })):[],
        clientes:Array.isArray(c.clientes)?c.clientes.map(x=>({...x,id:x.id||uid(),leadId:x.leadId||"",nome:x.nome||"",tipoPessoa:x.tipoPessoa||"PF",documento:x.documento||"",rg:x.rg||"",orgaoExpedidor:x.orgaoExpedidor||"",dataNascimento:x.dataNascimento||"",nacionalidade:x.nacionalidade||"Brasileira",estadoCivil:x.estadoCivil||"",regimeBens:x.regimeBens||"",profissao:x.profissao||"",conjugeNome:x.conjugeNome||"",conjugeCpf:x.conjugeCpf||"",telefone:x.telefone||"",whatsapp:x.whatsapp||"",email:x.email||"",cep:x.cep||"",endereco:x.endereco||"",numero:x.numero||"",complemento:x.complemento||"",bairro:x.bairro||"",cidade:x.cidade||"",uf:x.uf||"PE",razaoSocial:x.razaoSocial||"",nomeFantasia:x.nomeFantasia||"",inscricaoEstadual:x.inscricaoEstadual||"",inscricaoMunicipal:x.inscricaoMunicipal||"",representanteNome:x.representanteNome||"",representanteCpf:x.representanteCpf||"",representanteRg:x.representanteRg||"",representanteOrgaoExpedidor:x.representanteOrgaoExpedidor||"",representanteCargo:x.representanteCargo||"",representanteNacionalidade:x.representanteNacionalidade||"Brasileira",representanteEstadoCivil:x.representanteEstadoCivil||"",representanteProfissao:x.representanteProfissao||"",observacoes:x.observacoes||"",createdAt:x.createdAt||new Date().toISOString(),updatedAt:x.updatedAt||""})):[],
        parceiros:Array.isArray(c.parceiros)?c.parceiros.map(x=>({...x,id:x.id||uid(),nome:x.nome||"",tipo:x.tipo||"indicador",telefone:x.telefone||"",email:x.email||"",comissaoPct:Number(x.comissaoPct||0),ativo:x.ativo!==false,observacoes:x.observacoes||""})):[],
        metas:Array.isArray(c.metas)?c.metas.map(x=>({...x,id:x.id||uid(),responsavelId:x.responsavelId||"",equipe:x.equipe||"",periodo:x.periodo||"",receita:Number(x.receita||0),contratos:Number(x.contratos||0),ticketMedio:Number(x.ticketMedio||0),conversao:Number(x.conversao||0)})):[],
        comissoes:Array.isArray(c.comissoes)?c.comissoes.map(x=>({...x,id:x.id||uid(),vendaId:x.vendaId||"",responsavelId:x.responsavelId||"",parceiroId:x.parceiroId||"",base:Number(x.base||0),percentual:Number(x.percentual||0),valor:Number(x.valor||0),status:x.status||"prevista"})):[],
        vendas:Array.isArray(c.vendas)?c.vendas.map(x=>({...x,id:x.id||uid(),leadId:x.leadId||"",contratoId:x.contratoId||"",clienteId:x.clienteId||"",obraId:x.obraId||"",valor:Number(x.valor||0),fechadaEm:x.fechadaEm||new Date().toISOString(),responsavelId:x.responsavelId||""})):[],
        schemaVersion:Number(c.schemaVersion||0),opportunities:Array.isArray(c.opportunities)?c.opportunities:[],stageEvents:Array.isArray(c.stageEvents)?c.stageEvents:[],
      });
    })(),
    obras: Array.isArray(d.obras) ? d.obras.map(o => ({
      id: o.id || uid(),
      name: o.name || "Obra sem nome",
      clienteId: o.clienteId || "",
      cliente: o.cliente || "",
      address: o.address || "",
      condominioId: o.condominioId || "",
      condominioNome: o.condominioNome || "",
      quadra: o.quadra || "",
      lote: o.lote || "",
      engineer: (d.usuarios||[]).find(u=>u.id===o.engineerId&&u.role==="engenheiro"&&u.active!==false)?.nome || o.engineer || "",
      engineerId: o.engineerId || (d.usuarios||[]).find(u=>u.role==="engenheiro"&&u.active!==false&&u.nome===o.engineer)?.id || "",
      startDate: o.startDate || "",
      status: o.status || "active",
      areaM2: Number(o.areaM2 || 0),
      // Imagem de capa da obra (URL do Storage). Da identidade visual ao
      // painel - a obra deixa de ser uma linha e vira um lugar.
      capaUrl:  o.capaUrl  || "",
      oneDriveUrl: o.oneDriveUrl || "",
      oneDriveDriveId: o.oneDriveDriveId || "",
      oneDriveFolderId: o.oneDriveFolderId || "",
      oneDriveFolders: o.oneDriveFolders && typeof o.oneDriveFolders === "object" ? o.oneDriveFolders : {},
      oneDriveStructureVersion: Number(o.oneDriveStructureVersion || 0),
      oneDriveStructureSyncedAt: o.oneDriveStructureSyncedAt || "",
      documentosOneDrive: Array.isArray(o.documentosOneDrive) ? o.documentosOneDrive : [],
      portalCliente: {
        ativo: !!o.portalCliente?.ativo,
        token: o.portalCliente?.token || "",
        publicarFotos: o.portalCliente?.publicarFotos !== false,
        publicarCronograma: o.portalCliente?.publicarCronograma !== false,
        publicarFinanceiro: !!o.portalCliente?.publicarFinanceiro,
        publicarDocumentos: o.portalCliente?.publicarDocumentos !== false,
        publicarCaixaObra: !!o.portalCliente?.publicarCaixaObra,
        publicarAdministracaoEquipe: !!o.portalCliente?.publicarAdministracaoEquipe,
        publicarCustos: !!o.portalCliente?.publicarCustos,
        publicarOrcamentoEtapas: !!o.portalCliente?.publicarOrcamentoEtapas,
        publicarNotasFiscais: !!o.portalCliente?.publicarNotasFiscais,
        publicarCompras: !!o.portalCliente?.publicarCompras,
        publicarCotacoes: !!o.portalCliente?.publicarCotacoes,
        mensagem: o.portalCliente?.mensagem || "",
        atualizadoEm: o.portalCliente?.atualizadoEm || "",
      },
      contractType: o.contractType || "fixed_labor",
      contractValue: Number(o.contractValue || 0),
      adminPercentage: Number(o.adminPercentage || 0),
      billingType: o.billingType || "mensal_fixo",
      parcelaMensal: Number(o.parcelaMensal || 0),
      contractStart: o.contractStart || "",
      contractEnd:   o.contractEnd   || "",
      totalParcelas: Number(o.totalParcelas || 0),
      billingFrequency: o.billingFrequency || "mensal",
      // Dias de vencimento das parcelas. Obras antigas nao tinham esses campos:
      // caem no padrao contratual (15 e 30) em vez de ficarem indefinidas.
      diaVenc1: Number(o.diaVenc1 || DIA_VENC_1_PADRAO),
      diaVenc2: Number(o.diaVenc2 || DIA_VENC_2_PADRAO),
      entrada:    Number(o.entrada    || 0),
      entradaDate: o.entradaDate || "",
      hasCaixa:   !!o.hasCaixa,
      faseId:     o.faseId || "",   // coluna do Kanban ("" = ainda não posicionada)
    })) : base.obras,
    condominios: Array.isArray(d.condominios) ? d.condominios.map(x=>({
      id:x.id||uid(), nome:x.nome||"Condomínio sem nome", cidade:x.cidade||"", uf:x.uf||"PE",
      cep:x.cep||"", endereco:x.endereco||"", contato:x.contato||"", telefone:x.telefone||"", email:x.email||"",
      checklistTipo:x.checklistTipo||"generico", atendimento:x.atendimento||"", observacoes:x.observacoes||"",
      ativo:x.ativo!==false, createdAt:x.createdAt||new Date().toISOString(), updatedAt:x.updatedAt||"",
    })) : CONDOMINIOS_PADRAO.map(x=>({...x,createdAt:new Date().toISOString(),updatedAt:""})),
    fases: Array.isArray(d.fases) && d.fases.length ? d.fases.map((f, i) => ({
      id:    f.id   || uid(),
      nome:  f.nome || "Fase",
      cor:   f.cor  || "#6B6459",
      ordem: Number.isFinite(f.ordem) ? f.ordem : i,
    })).sort((a,b) => a.ordem - b.ordem)
      : FASES_PADRAO.map((f, i) => ({ id: uid(), nome: f.nome, cor: f.cor, ordem: i })),
    employees: Array.isArray(d.employees) ? d.employees.map(e => ({
      id: e.id || uid(),
      name: e.name || "",
      role: e.role || "",
      workArea: ["campo","administrativo"].includes(e.workArea)
        ? e.workArea
        : (e.obra||e.lastObra ? "campo" : "administrativo"),
      cpf: e.cpf || "",
      phone: e.phone || "",
      pixKey: e.pixKey || "",
      paymentInstructions:e.paymentInstructions||"",
      payModeDecisions:Array.isArray(e.payModeDecisions)?e.payModeDecisions:[],
      pixType: e.pixType || "",
      pixHolder: e.pixHolder || "",
      dailyRate: Number(e.dailyRate || 0),
      remunerationMode:["clt","mei"].includes(e.remunerationMode)?e.remunerationMode:"daily",
      meiMonthlyValue:Number(e.meiMonthlyValue||0),
      meiCnpj:e.meiCnpj||"",
      monthlySalary:Number(e.monthlySalary||0),
      remunerationEffectiveFrom:e.remunerationEffectiveFrom||"",
      remunerationHistory:Array.isArray(e.remunerationHistory)?e.remunerationHistory:[],
      cltPayroll:e.cltPayroll&&typeof e.cltPayroll==="object"?e.cltPayroll:null,
      laborProvisions:e.laborProvisions&&typeof e.laborProvisions==="object"?e.laborProvisions:null,
      payModeSimulations:e.payModeSimulations&&typeof e.payModeSimulations==="object"?e.payModeSimulations:null,
      vtDaily: Number(e.vtDaily || 0),
      vrDaily: Number(e.vrDaily || 0),
      obra: e.obra || "",
      active: e.active !== false,
      startDate: e.startDate || "",
      endDate: e.endDate || "",
      terminationReason: e.terminationReason || "",
      lastObra: e.lastObra || "",
      version:Number(e.version||0),
      createdAt:e.createdAt||"",
      createdById:e.createdById||"",
      createdBy:e.createdBy||"",
      updatedAt:e.updatedAt||"",
      updatedById:e.updatedById||"",
      updatedBy:e.updatedBy||"",
    })) : [],

    equipmentUnavailability: Array.isArray(d.equipmentUnavailability) ? d.equipmentUnavailability.map(item=>({
      id:item.id||uid(),equipmentId:item.equipmentId||item.equipment_id||"",
      equipmentUnitId:item.equipmentUnitId||item.equipment_unit_id||"",
      equipmentUnitIds:Array.isArray(item.equipmentUnitIds)?item.equipmentUnitIds.map(String):[],
      equipmentLotId:item.equipmentLotId||"",
      quantity:Math.max(1,Number(item.quantity||1)),type:item.type||"administrative_block",
      startDate:item.startDate||item.start_date||"",endDate:item.endDate||item.end_date||"",
      reason:item.reason||"",status:item.status||"ativa",workId:item.workId||item.work_id||"",
      maintenanceId:item.maintenanceId||item.maintenance_id||"",rentalId:item.rentalId||item.rental_id||"",
      transferId:item.transferId||"",affectsCapacity:item.affectsCapacity!==false,
      version:Number(item.version||0),createdAt:item.createdAt||item.created_at||"",
      createdBy:item.createdBy||item.created_by||"",updatedAt:item.updatedAt||"",
      operationalHistory:Array.isArray(item.operationalHistory)?item.operationalHistory:[],
    })) : [],
    equipmentModels:Array.isArray(d.equipmentModels)?d.equipmentModels:[],
    equipmentLots:Array.isArray(d.equipmentLots)?d.equipmentLots:[],
    equipmentUnits:Array.isArray(d.equipmentUnits)?d.equipmentUnits:[],
    // attendance: { empId: { "2026-07-01": { status, ot, note, obraId } } }
    // obraId é NOVO. Registros antigos não têm - o cálculo cai na obra de
    // lotação para eles, preservando os valores históricos.
    attendance: d.attendance || {},
    advances: Array.isArray(d.advances) ? d.advances.map(a=>({
      ...a,id:a.id||uid(),empId:a.empId||a.employeeId||a.funcionarioId||"",
      date:a.date||a.data||"",amount:Number(a.amount??a.valor??0),
      description:a.description||a.descricao||"Adiantamento",
      firstDueDate:a.firstDueDate||a.primeiroDesconto||a.date||a.data||"",
      installmentCount:Number(a.installmentCount||a.numeroParcelas||a.installments?.length||1),
      frequency:a.frequency||a.frequencia||"quinzenal",
      installments:Array.isArray(a.installments)?a.installments.map((item,index)=>({
        ...item,id:item.id||`${a.id}:parcela:${index+1}`,number:Number(item.number||index+1),
        dueDate:item.dueDate||item.vencimento||"",amount:Number(item.amount??item.valor??0),
        status:item.status||"programada",
      })):[],
      status:a.status||"ativo",version:Number(a.version||0),
    })) : [],
    payments: Array.isArray(d.payments) ? d.payments.map(p => ({
      ...p, id:p.id||uid(), obraId:p.obraId||"", date:p.date||p.data||"",
      amount:Number(p.amount??p.valor??0), description:p.description||p.descricao||"",
      tipo:p.tipo||"recebimento_avulso", origem:p.origem||"manual",
      transacaoId:p.transacaoId||"", conciliado:p.conciliado===true,
      medicaoId:p.medicaoId||"", contratoId:p.contratoId||"",
    })) : [],
    medicoes: Array.isArray(d.medicoes) ? d.medicoes.map(m => ({
      ...m,
      id:                  m.id || uid(),
      obraId:              m.obraId || "",
      competencia:         m.competencia || "",
      dataVencimento:      m.dataVencimento || "",
      numeroParcela:       m.numeroParcela  || "",
      tipo:                m.tipo || "mensal_fixo",
      percentualAcumulado: Number(m.percentualAcumulado || 0),
      percentualPeriodo:   Number(m.percentualPeriodo   || 0),
      valorMOFixo:         Number(m.valorMOFixo   || 0),
      valorAdminPct:       Number(m.valorAdminPct || 0),
      valorPrevisto:       Number(m.valorPrevisto || 0),
      valorRecebido:       Number(m.valorRecebido || 0),
      dataPagamento:       m.dataPagamento || "",
      descricao:           m.descricao     || "",
      medicaoTecnicaId:    m.medicaoTecnicaId || "",
      dataEmissao:         m.dataEmissao || "",
      status:              m.status || "emitida",
      snapshotTecnico:     m.snapshotTecnico || null,
      recebido:            !!m.recebido,
      // Histórico de recebimentos (permite receber em partes sem perder o
      // registro de cada entrada). `valorRecebido`/`recebido`/`dataPagamento`
      // continuam sendo mantidos como espelho do total, para não quebrar
      // quem ainda lê só os campos antigos.
      recebimentos: Array.isArray(m.recebimentos) ? m.recebimentos.map(r => ({
        ...r,
        id: r.id || uid(), valor: Number(r.valor || 0), data: r.data || "",
        origem: r.origem || "", transacaoId: r.transacaoId || "",
      })) : [],
    })) : [],
    // Medições de obra confirmadas (boletins de medição física). Cada uma é uma
    // fotografia APROVADA do avanço de cada serviço numa data, conferida contra
    // o diário. Diferente de `medicoes` (que é faturamento/financeiro), esta é a
    // medição TÉCNICA: o que o fiscal confirma que foi executado. Guarda, por
    // tarefa, o progresso confirmado e o que o diário sugeria, para deixar
    // registrada a divergência que o fiscal aceitou.
    medicoesObra: Array.isArray(d.medicoesObra) ? d.medicoesObra.map(m => ({
      id:     m.id     || uid(),
      obraId: m.obraId || "",
      // Um registro sem data é um dado pendente, não uma medição feita hoje.
      // `data` continua como alias de compatibilidade para as telas legadas;
      // `dataMedicao` torna explícito o dia efetivo da verificação.
      data:   m.dataMedicao || m.data || "",
      dataMedicao: m.dataMedicao || m.data || "",
      numero: Number(m.numero || 0),
      responsavel: m.responsavel || "",
      observacao:  m.observacao  || "",
      itens: Array.isArray(m.itens) ? m.itens.map(i => ({
        tarefaId:      i.tarefaId || "",
        nome:          i.nome     || "",
        pctDiario:     Number(i.pctDiario || 0),   // o que o diário indicava
        pctConfirmado: Number(i.pctConfirmado || 0), // o que o fiscal aprovou
        custo:         Number(i.custo || 0),
      })) : [],
      // Avanço físico ponderado no momento da confirmação (congelado).
      avancoFisico: Number(m.avancoFisico || 0),
      status: m.status || "confirmada", motivoCancelamento:m.motivoCancelamento||"",
      canceladaEm:m.canceladaEm||"",canceladaPorId:m.canceladaPorId||"",canceladaPor:m.canceladaPor||"",
    })) : [],
    terceirizados: Array.isArray(d.terceirizados) ? d.terceirizados.map(t => ({
      ...t,
      // `id` identifica o CONTRATO. `prestadorId` identifica o cadastro único
      // do terceirizado e pode se repetir em vários contratos/obras.
      id: t.id || uid(),
      prestadorId: t.prestadorId || t.id || "",
      name: t.name || "",
      specialty: t.specialty || "outros",
      obraId: t.obraId || "",
      contractValue: Number(t.contractValue || 0),
      weeklyRate: Number(t.weeklyRate || 0),
      phone: t.phone || "",
      pixKey: t.pixKey || "",
      notes: t.notes || "",
      active: t.active !== false,
      startDate: t.startDate || "",
      // Situacao do contrato. `active` continua existindo (o resto do app le
      // ele); `situacao` e quem manda no Kanban. Contrato antigo sem situacao
      // deriva de active para nao nascer em coluna errada.
      situacao: t.situacao || (t.active === false ? "pausado" : "andamento"),
      endDate: t.endDate || "",
      // Identificacao fiscal
      tipoPessoa:  t.tipoPessoa || "PJ",
      documento:   t.documento  || "",   // CNPJ ou CPF, so digitos
      razaoSocial: t.razaoSocial || "",
      inscEstadual:  t.inscEstadual  || "",
      inscMunicipal: t.inscMunicipal || "",
      // Contato e endereco
      email:      t.email      || "",
      responsavel:t.responsavel|| "",
      cep:        t.cep        || "",
      endereco:   t.endereco   || "",
      cidade:     t.cidade     || "",
      ufEnd:      t.ufEnd      || "",
      // Pagamento
      tipoContrato: t.tipoContrato || "medicao",   // medicao | empreitada | semanal | diaria
      // Campo legado: versões antigas definiam o pagador no contrato. Novos
      // pagamentos perguntam a origem do recurso no momento do lançamento e
      // congelam essa escolha no próprio pagamento.
      pagador: t.pagador === "empresa" ? "empresa" : "obra",
      banco:    t.banco    || "",
      agencia:  t.agencia  || "",
      conta:    t.conta    || "",
      retISS:   Number(t.retISS  || 0),
      retINSS:  Number(t.retINSS || 0),
      // Quem recolhe cada imposto. "fonte" = empresa retém (prestador recebe
      // líquido, obra arca com o bruto); "prestador" = empresa paga o cheio e o
      // prestador se acerta com o fisco (retenção não afeta o desembolso). O
      // percentual só tem efeito quando o regime é "fonte".
      retISSQuem:  t.retISSQuem  === "prestador" ? "prestador" : "fonte",
      retINSSQuem: t.retINSSQuem === "prestador" ? "prestador" : "fonte",
      // Documentos com validade (CND, FGTS, CNDT, ART/RRT, apolice...)
      documentos: Array.isArray(t.documentos) ? t.documentos.map(doc => ({
        id: doc.id || uid(), tipo: doc.tipo || "CND",
        numero: doc.numero || "", validade: doc.validade || "",
      })) : [],
      // Subdivisao do contrato. A soma dos valores das etapas deveria fechar
      // com contractValue - a tela avisa quando nao fecha, mas nao impede:
      // contrato em andamento costuma ser detalhado aos poucos.
      etapas: Array.isArray(t.etapas) ? t.etapas.map((e, i) => ({
        id:    e.id   || uid(),
        nome:  e.nome || "Etapa",
        valor: Number(e.valor || 0),
        ordem: Number(e.ordem ?? i),
      })).sort((a, b) => a.ordem - b.ordem) : [],
    })) : [],
    pagsTerceiros: Array.isArray(d.pagsTerceiros) ? d.pagsTerceiros.map(p => ({
      // Cada pagamento guarda sua própria origem. Registros antigos sem esse
      // campo permanecem como pagos pela obra, preservando os DREs históricos.
      ...p, pagador: p.pagador === "empresa" ? "empresa" : "obra",
      // `amount` sempre foi o valor que onera a obra (o bruto). Pagamento antigo
      // nao tinha retencao: liquido = bruto.
      issRetido:  Number(p.issRetido  || 0),
      inssRetido: Number(p.inssRetido || 0),
      liquido:    p.liquido != null ? Number(p.liquido) : Number(p.amount || 0),
      // Vínculo com a conciliação bancária que originou/confirmou este
      // pagamento (quando existir). Ausência = pagamento lançado manualmente.
      conciliado:   !!p.conciliado,
      transacaoId:  p.transacaoId || "",
      medicaoTercId: p.medicaoTercId || "",
      aprovacaoInstanciaId: p.aprovacaoInstanciaId || "",
    })) : [],
    // Medicao de contrato de terceiro. Cada medicao grava o percentual
    // ACUMULADO por etapa e o percentual anterior: o valor da medicao e a
    // diferenca entre os dois. Guardar o acumulado (e nao so o avanco) e o que
    // permite corrigir uma medicao a maior sem reescrever o historico.
    medicoesTerc: Array.isArray(d.medicoesTerc) ? d.medicoesTerc.map(m => ({
      ...m,
      id:     m.id     || uid(),
      tercId: m.tercId || "",
      obraId: m.obraId || "",
      data:   m.dataMedicao || m.data || "",
      dataMedicao: m.dataMedicao || m.data || "",
      numero: Number(m.numero || 0),
      itens: Array.isArray(m.itens) ? m.itens.map(i => ({
        etapaId:     i.etapaId || "",
        pctAnterior: Number(i.pctAnterior || 0),
        pctAcum:     Number(i.pctAcum || 0),
        valor:       Number(i.valor || 0),
      })) : [],
      total:       Number(m.total || 0),
      observacao:  m.observacao  || "",
      pagamentoId: m.pagamentoId || "",
      notaFiscalId: m.notaFiscalId || "",
      responsavelEvidenciaId: m.responsavelEvidenciaId || "",
      responsavelEvidencia: m.responsavelEvidencia || "",
      responsavelEvidenciaRole: m.responsavelEvidenciaRole || "",
      fotos: Array.isArray(m.fotos) ? m.fotos.map(f => ({
        id:f.id||uid(), url:f.url||"", path:f.path||f.id||"", nome:f.nome||"Evidência fotográfica",
        legenda:f.legenda||"", enviadoPorId:f.enviadoPorId||"", enviadoPor:f.enviadoPor||"",
        enviadoPorRole:f.enviadoPorRole||"", enviadoEm:f.enviadoEm||"",
      })) : [],
    })) : [],
    rescisoes: Array.isArray(d.rescisoes) ? d.rescisoes : [],
    outrasDesp: Array.isArray(d.outrasDesp) ? d.outrasDesp.map(x => ({
      ...x,
      id: x.id || uid(),
      obraId: x.obraId || "",
      competencia: x.competencia || "",
      categoria: x.categoria || "outros",
      descricao: x.descricao || "",
      valor: Number(x.valor || 0),
      // Só material pode ficar fora da taxa de administração; ausência do
      // campo (dado antigo) equivale a true - sempre contou até aqui.
      contaAdmin: x.contaAdmin !== false,
    })) : [],
    despesasEmpresa: Array.isArray(d.despesasEmpresa) ? d.despesasEmpresa.map(x => ({
      ...x,
      id:          x.id          || uid(),
      competencia: x.competencia || "",
      categoria:   x.categoria   || "outros",
      descricao:   x.descricao   || "",
      valor:       Number(x.valor || 0),
      recorrente:  !!x.recorrente,
      fornecedor:  x.fornecedor  || "",
      documento:   x.documento   || "",
      centroCusto: x.centroCusto || "escritorio",
      vencimento:  x.vencimento  || "",
      formaPagamento:x.formaPagamento || "",
      cartao:      x.cartao      || "",
      parcelas:    Math.max(1, Number(x.parcelas || 1)),
      pago:        x.pago === true,
      dataPagamento:x.dataPagamento || "",
      observacao:  x.observacao  || "",
    })) : [],
    //  CONCILIAÇÃO BANCÁRIA
    // Contas bancárias cadastradas. Sem isso não dá para saber se um débito
    // numa conta e um crédito noutra são a mesma transferência interna.
    contasBancarias: Array.isArray(d.contasBancarias) ? d.contasBancarias.map(c => ({
      id: c.id || uid(), nome: c.nome || "", banco: c.banco || "",
      agencia: c.agencia || "", conta: c.conta || "", tipo: c.tipo || "corrente",
      titular: c.titular || "", documentoTitular: c.documentoTitular || "",
      // Chave PIX da própria conta - usada pela Conciliação para reconhecer
      // automaticamente um crédito/débito vindo de outra conta da empresa.
      pixKey: c.pixKey || "",
      ativa: c.ativa !== false, saldoInicial: Number(c.saldoInicial || 0),
      criadoEm: c.criadoEm || new Date().toISOString(), atualizadoEm: c.atualizadoEm || "",
    })) : [],

    extratos: Array.isArray(d.extratos) ? d.extratos.map(x => ({
      ...x,
      id:          x.id     || uid(),
      contaBancariaId: x.contaBancariaId || "",
      banco:       x.banco  || "",
      conta:       x.conta  || "",
      arquivo:     x.arquivo || "",
      hashArquivo: x.hashArquivo || "",
      dataInicio:  x.dataInicio || "",
      dataFim:     x.dataFim    || "",
      saldoInicial: x.saldoInicial != null ? Number(x.saldoInicial) : null,
      saldoFinal:   x.saldoFinal   != null ? Number(x.saldoFinal)   : null,
      importadoEm: x.importadoEm || new Date().toISOString(),
      importadoPorId: x.importadoPorId || "", importadoPor: x.importadoPor || "",
      qtd:         Number(x.qtd || 0),
      qtdDuplicadas: Number(x.qtdDuplicadas || 0),
      qtdErros:      Number(x.qtdErros || 0),
      // "ativo" | "arquivado" - substitui a exclusão destrutiva: um extrato
      // com transações já conciliadas não pode ser apagado, só arquivado.
      status:      x.status || "ativo",
      arquivadoEm: x.arquivadoEm || "",
    })) : [],

    transacoes: Array.isArray(d.transacoes) ? d.transacoes.map(x => ({
      ...x,
      id:        x.id        || uid(),
      extratoId: x.extratoId || "",
      contaBancariaId: x.contaBancariaId || "",
      data:      x.data      || "",
      dataEfetivacao: x.dataEfetivacao || "",
      descricao: x.descricao || "",
      descricaoNormalizada: x.descricaoNormalizada || "",
      valor:     Number(x.valor || 0),          // negativo = saída
      // Chave de deduplicação. FITID é o ID único que o banco emite no OFX;
      // sem ele (CSV), caímos num hash de data+valor+descrição.
      chave:     x.chave     || "",
      fitid:     x.fitid     || "",
      externalId: x.externalId || "", endToEndId: x.endToEndId || "", txid: x.txid || "",
      documento: x.documento || "", tipoOperacao: x.tipoOperacao || "", direcao: x.direcao || (Number(x.valor || 0) >= 0 ? "entrada" : "saida"),
      contraparteNome: x.contraparteNome || "", contraparteDocumento: x.contraparteDocumento || "",
      contraparteBanco: x.contraparteBanco || "", contraparteAgencia: x.contraparteAgencia || "",
      contraparteConta: x.contraparteConta || "", chavePix: x.chavePix || x.pixKey || "", tipoChavePix: x.tipoChavePix || "",
      descricaoOriginal: x.descricaoOriginal || x.descricao || "", metadadosImportacao: x.metadadosImportacao && typeof x.metadadosImportacao === "object" ? x.metadadosImportacao : {},
      statusBancario: x.statusBancario || "",
      status:    x.status    || "pendente",     // pendente | conciliado | ignorado
      valorConciliado: Number(x.valorConciliado || 0),
      valorPendente:   x.valorPendente != null ? Number(x.valorPendente) : Number(x.valor || 0),
      risco:     x.risco || "", alertas: Array.isArray(x.alertas) ? x.alertas : [],
      // Rateio: um pagamento pode se dividir entre várias obras e a empresa.
      // A soma dos rateios TEM que fechar com o valor da transação. Mantido
      // como formato legado - a fonte primária de conciliação N:N agora é
      // `conciliacoes`, mas rateios antigos continuam sendo lidos.
      rateios:   Array.isArray(x.rateios) ? x.rateios.map(r => ({
        destino:   r.destino || r.destination || "obra",       // "obra" | "empresa"
        obraId:    r.obraId    || "",
        categoria: r.categoria || r.category || "outros",
        valor:     Number(r.valor ?? r.value ?? 0),
        competencia: r.competencia || "",
      })) : [],
      // Ids dos lançamentos gerados - permite desfazer sem deixar lixo no DRE
      gerados:   Array.isArray(x.gerados) ? x.gerados : [],
      // Vínculo com o registro que esta transação quitou/confirmou.
      vinculo:   x.vinculo && x.vinculo.tipo ? { ...x.vinculo, tipo:x.vinculo.tipo, id:x.vinculo.id } : null,
      obs:       x.obs || "",
      ignoradoMotivo:x.ignoradoMotivo||"",
      statusAtualizadoEm:x.statusAtualizadoEm||"",
      statusAtualizadoPorId:x.statusAtualizadoPorId||"",
      statusAtualizadoPor:x.statusAtualizadoPor||"",
    })) : [],

    // Títulos de folha: obrigação e liquidação bancária são separados do
    // custo reconhecido pelo ponto. Dados legados sem título continuam válidos.
    titulosFolha: Array.isArray(d.titulosFolha) ? d.titulosFolha.map(t => ({
      ...t,
      id:t.id||uid(), employeeId:t.employeeId||"", funcionarioNome:t.funcionarioNome||"", documentoFuncionario:t.documentoFuncionario||"",
      periodKey:t.periodKey||"", closingId:t.closingId||"", waiveDelayDeduction:t.waiveDelayDeduction===true,
      version:Number(t.version||0), fechadoFolhaEm:t.fechadoFolhaEm||"", fechadoFolhaPor:t.fechadoFolhaPor||"",
      periodoInicio:t.periodoInicio||"", periodoFim:t.periodoFim||"", competencia:t.competencia||"", vencimento:t.vencimento||"",
      bruto:Number(t.bruto||0), beneficios:Number(t.beneficios||0), adiantamentos:Number(t.adiantamentos||0), descontos:Number(t.descontos||0), liquido:Number(t.liquido||0),
      valorPago:Number(t.valorPago||0), saldo:t.saldo != null ? Number(t.saldo) : Math.max(0,Number(t.liquido||0)-Number(t.valorPago||0)), status:t.status||"em_aberto",
      rateiosPorObra:Array.isArray(t.rateiosPorObra)?t.rateiosPorObra:[], snapshotCalculo:t.snapshotCalculo||{}, chavePix:t.chavePix||"", titularPix:t.titularPix||"",
      liquidacoes:Array.isArray(t.liquidacoes)?t.liquidacoes:[], criadoEm:t.criadoEm||new Date().toISOString(), fechadoEm:t.fechadoEm||"", fechadoPor:t.fechadoPor||"",
    })) : [],
    reconciliationLinks: Array.isArray(d.reconciliationLinks) ? d.reconciliationLinks : [],

    historicoConc: Array.isArray(d.historicoConc) ? d.historicoConc.map(x=>({
      id:x.id||uid(),transacaoId:x.transacaoId||"",extratoId:x.extratoId||"",acao:x.acao||"atualizacao",
      statusAnterior:x.statusAnterior||"",statusNovo:x.statusNovo||"",descricao:x.descricao||"",
      valor:Number(x.valor||0),detalhes:x.detalhes||"",operadorId:x.operadorId||"",
      operador:x.operador||"Sistema",criadoEm:x.criadoEm||new Date().toISOString(),loteId:x.loteId||"",
    })) : [],

    // Conciliações N:N (vários movimentos quitando vários lançamentos, com
    // ajustes de juros/multa/desconto/tarifa). `transacoes[].vinculo` com
    // tipo "conciliacao_multipla" aponta para o id aqui.
    conciliacoes: Array.isArray(d.conciliacoes) ? d.conciliacoes.map(c => ({
      id: c.id || uid(),
      movimentos: Array.isArray(c.movimentos) ? c.movimentos : [],
      itens: Array.isArray(c.itens) ? c.itens : [],
      ajustes: Array.isArray(c.ajustes) ? c.ajustes : [],
      valorMovimentosCentavos: Number(c.valorMovimentosCentavos || 0),
      valorItensCentavos: Number(c.valorItensCentavos || 0),
      diferencaCentavos: Number(c.diferencaCentavos || 0),
      status: c.status || "confirmada", modo: c.modo || "muitos_para_muitos",
      score: c.score || null, motivos: Array.isArray(c.motivos) ? c.motivos : [],
      alertas: Array.isArray(c.alertas) ? c.alertas : [],
      automatica: !!c.automatica,
      confirmadoPorId: c.confirmadoPorId || "", confirmadoPor: c.confirmadoPor || "",
      confirmadoEm: c.confirmadoEm || "",
      desfeitaPorId: c.desfeitaPorId || "", desfeitaPor: c.desfeitaPor || "",
      desfeitaEm: c.desfeitaEm || "", motivoDesfazer: c.motivoDesfazer || "",
    })) : [],

    // Regras de auto-classificação aprendidas do uso
    regrasConc: Array.isArray(d.regrasConc) ? d.regrasConc.map(x => ({
      id:        x.id        || uid(),
      nome:      x.nome      || "",
      ativa:     x.ativa !== false,
      prioridade: Number(x.prioridade || 0),
      direction: ["entrada","saida"].includes(x.direction) ? x.direction : "",
      padrao:    x.padrao    || "",             // trecho da descrição (compat legado)
      condicoes: Array.isArray(x.condicoes) ? x.condicoes : [],
      acao:      x.acao || "",
      destino:   x.destino   || "obra",
      obraId:    x.obraId    || "",
      categoria: x.categoria || "outros",
      contaBancariaId: x.contaBancariaId || "",
      limiteValorCentavos: x.limiteValorCentavos != null ? Number(x.limiteValorCentavos) : null,
      exigirConfirmacao: x.exigirConfirmacao !== false,
      aplicacoes: Number(x.aplicacoes || 0), confirmacoes: Number(x.confirmacoes || 0),
      rejeicoes: Number(x.rejeicoes || 0), taxaAcerto: Number(x.taxaAcerto || 0),
      criadoPorId: x.criadoPorId || "", criadoPor: x.criadoPor || "",
      criadoEm: x.criadoEm || new Date().toISOString(), atualizadoEm: x.atualizadoEm || "",
    })) : [],

    // Só guarda decisões NEGATIVAS (sugestão rejeitada) - decisões positivas
    // já ficam registradas no próprio vínculo/historicoConc, recalculável.
    rejeicoesConc: Array.isArray(d.rejeicoesConc) ? d.rejeicoesConc.map(r => ({
      id: r.id || uid(), transacaoId: r.transacaoId || "",
      candidatoTipo: r.candidatoTipo || "", candidatoId: r.candidatoId || "",
      motivo: r.motivo || "", operadorId: r.operadorId || "", operador: r.operador || "",
      criadoEm: r.criadoEm || new Date().toISOString(),
    })) : [],

    aprendizadoConc: Array.isArray(d.aprendizadoConc) ? d.aprendizadoConc.map(a => ({
      id:a.id||uid(), chave:a.chave||"", padrao:a.padrao||"", destino:a.destino||"obra", obraId:a.obraId||"", categoria:a.categoria||"outros",
      direction:["entrada","saida"].includes(a.direction)?a.direction:"",
      confirmacoes:Number(a.confirmacoes||0), ultimaConfirmacaoEm:a.ultimaConfirmacaoEm||"", ultimoOperador:a.ultimoOperador||"",
    })) : [],

    fechamentosBancarios: Array.isArray(d.fechamentosBancarios) ? d.fechamentosBancarios.map(f => ({
      id: f.id || uid(), contaBancariaId: f.contaBancariaId || "",
      dataInicio: f.dataInicio || "", dataFim: f.dataFim || "",
      saldoInicialCentavos: Number(f.saldoInicialCentavos || 0),
      creditosCentavos: Number(f.creditosCentavos || 0), debitosCentavos: Number(f.debitosCentavos || 0),
      saldoCalculadoCentavos: Number(f.saldoCalculadoCentavos || 0),
      saldoBancoCentavos: f.saldoBancoCentavos != null ? Number(f.saldoBancoCentavos) : null,
      diferencaCentavos: Number(f.diferencaCentavos || 0),
      pendencias: Array.isArray(f.pendencias) ? f.pendencias : [],
      status: f.status || "aberto",
      fechadoPorId: f.fechadoPorId || "", fechadoPor: f.fechadoPor || "", fechadoEm: f.fechadoEm || "",
      reabertoPorId: f.reabertoPorId || "", reabertoPor: f.reabertoPor || "", reabertoEm: f.reabertoEm || "",
      motivoReabertura: f.motivoReabertura || "",
    })) : [],

    // Rastreabilidade de pagamento de folha via banco (não gera custo - o
    // DRE já deriva o custo de mão de obra do ponto). Permite registrar
    // quando o PIX caiu num titular diferente do próprio funcionário.
    pagamentosFolha: Array.isArray(d.pagamentosFolha) ? d.pagamentosFolha.map(p => ({
      ...p,
      id: p.id || uid(), employeeId: p.employeeId || "", data: p.data || "",
      valor: Number(p.valor || 0), transacaoId: p.transacaoId || "",
      pixHolder: p.pixHolder || "", alertaTitularDivergente: !!p.alertaTitularDivergente,
      registradoPorId: p.registradoPorId || "", registradoPor: p.registradoPor || "",
      registradoEm: p.registradoEm || new Date().toISOString(),
    })) : [],

    //  ESTOQUE
    //
    // ATENÇÃO AO REGIME. Na ARCD o material vira custo NA COMPRA (quando o
    // dinheiro sai), e a Conciliação já lança essa despesa no DRE.
    //
    // Portanto o estoque é um livro FÍSICO, não contábil. Ele NÃO cria
    // lançamento em outrasDesp. Se criasse, o mesmo saco de cimento seria
    // contado duas vezes: uma na compra, outra na baixa.
    //
    // O que o estoque entrega: saldo por obra, alerta de mínimo, curva ABC
    // e - o que realmente importa - consumo REAL contra o ORÇADO.
    //  COMPRAS
    //
    // REGRA CONTÁBIL: um pedido é COMPROMISSO, não despesa. Ninguém pagou
    // nada ainda. A despesa nasce quando o dinheiro sai - e quem lança isso
    // é a Conciliação, lendo o extrato. Compras NÃO escreve no DRE.
    //
    // O elo físico é o RECEBIMENTO: quando o material chega, o pedido gera
    // uma entrada em movEstoque. É aí que Compras encosta no Estoque.
    solicitacoesCompra: Array.isArray(d.solicitacoesCompra) ? d.solicitacoesCompra.map(x => ({
      ...x,
      id:x.id||uid(),numero:x.numero||"",obraId:x.obraId||"",solicitanteId:x.solicitanteId||"",
      version:Number(x.version||0),
      solicitanteNome:x.solicitanteNome||"",criadoEm:x.criadoEm||"",necessidade:x.necessidade||"",
      prioridade:x.prioridade||"normal",status:x.status||"enviada",observacao:x.observacao||"",
      analisadoEm:x.analisadoEm||"",analisadoPor:x.analisadoPor||"",pedidoId:x.pedidoId||"",
      // Cotações abertas a partir desta solicitação. Estava sendo gravado em
      // runtime mas faltava aqui - se perdia (voltava []) a cada load/save.
      cotacaoIds:Array.isArray(x.cotacaoIds)?x.cotacaoIds:[],
      // Instância do motor de aprovação vinculada a esta solicitação (ver
      // domains/aprovacoes/). Ausente = fluxo legado sem aprovação configurada.
      aprovacaoInstanciaId:x.aprovacaoInstanciaId||"",
      itens:Array.isArray(x.itens)?x.itens.map(i=>({id:i.id||uid(),materialId:i.materialId||"",referenciaId:i.referenciaId||"",
        fonteRef:i.fonteRef||"PRÓPRIO",codigoRef:i.codigoRef||"",descricaoRef:i.descricaoRef||"",
        unidadeRef:i.unidadeRef||"UN",quantidade:Number(i.quantidade||0),precoRef:Number(i.precoRef||0),
        unidadeCompra:i.unidadeCompra||i.unidadeRef||"UN",
        fatorConversao:Number(i.fatorConversao||1),comprimentoBarra:Number(i.comprimentoBarra||0),
        dataBaseRef:i.dataBaseRef||"",ufRef:i.ufRef||"",orcItemId:i.orcItemId||"",
        orcNivel1Id:i.orcNivel1Id||"",
        ...(i.budgetReferenceQuantity!=null?{budgetReferenceQuantity:Number(i.budgetReferenceQuantity)}:{}),
        observacao:i.observacao||""})):[],
      // Fornecedores contatados por WhatsApp para esta solicitacao - registrado
      // ao clicar em "COTAR POR WHATSAPP" (ver ModalCotacaoWhatsApp/onContato).
      // Nao prova que o fornecedor recebeu, so que o link foi aberto.
      contatos:Array.isArray(x.contatos)?x.contatos.map(c=>({
        fornecedorId:c.fornecedorId||"",fornecedorNome:c.fornecedorNome||"",enviadoEm:c.enviadoEm||"",
      })):[],
    })) : [],

    //  MOTOR DE APROVAÇÃO CONFIGURÁVEL (domains/aprovacoes/)
    //
    // Genérico por natureza: não fixa cargos nem quantidade de aprovadores no
    // código. Sem nenhuma política ativa, tudo se aprova automaticamente e o
    // motivo fica registrado em auditoriaAprovacao - o app nunca trava sozinho
    // por falta de configuração (ver domains/aprovacoes/engine.js).
    politicasAprovacao: Array.isArray(d.politicasAprovacao) ? d.politicasAprovacao.map(p => ({
      id: p.id || uid(), nome: p.nome || "", descricao: p.descricao || "",
      ativa: p.ativa !== false, prioridade: Number(p.prioridade || 0),
      entidadeTipo: p.entidadeTipo || "solicitacaoCompra",
      empresaId: p.empresaId || "",
      vigenciaInicio: p.vigenciaInicio || "", vigenciaFim: p.vigenciaFim || "",
      versao: Number(p.versao || 1),
      condicoes: Array.isArray(p.condicoes) ? p.condicoes.map(c => ({
        id: c.id || uid(), campo: c.campo || "", operador: c.operador || "igual", valor: c.valor, grupoLogico: c.grupoLogico || "",
      })) : [],
      etapas: Array.isArray(p.etapas) ? p.etapas.map((e, i) => ({
        id: e.id || uid(), ordem: Number(e.ordem ?? i), nome: e.nome || `Etapa ${i + 1}`,
        tipoAprovador: e.tipoAprovador || "administrador",
        referenciasAprovadores: Array.isArray(e.referenciasAprovadores) ? e.referenciasAprovadores : [],
        modoQuorum: e.modoQuorum || "qualquer", // qualquer | todos | minimo | primeiro
        quantidadeMinima: Number(e.quantidadeMinima || 1),
        prazoValor: Number(e.prazoValor || 0), prazoUnidade: e.prazoUnidade || "dias_uteis",
        acaoNoVencimento: e.acaoNoVencimento || "escalonar",
        substitutos: Array.isArray(e.substitutos) ? e.substitutos : [], grupoSubstituto: e.grupoSubstituto || "",
        semAprovadorAcao: e.semAprovadorAcao || "enviar_administrador",
        consolidarAprovadorRepetido: e.consolidarAprovadorRepetido || "manter",
        condicoes: Array.isArray(e.condicoes) ? e.condicoes.map(c => ({ id: c.id || uid(), campo: c.campo || "", operador: c.operador || "igual", valor: c.valor, grupoLogico: c.grupoLogico || "" })) : [],
      })) : [],
      autoaprovacao: { modo: p.autoaprovacao?.modo || "proibida", valorLimite: Number(p.autoaprovacao?.valorLimite || 0), perfis: Array.isArray(p.autoaprovacao?.perfis) ? p.autoaprovacao.perfis : [] },
      criadoPorId: p.criadoPorId || "", criadoPor: p.criadoPor || "", criadoEm: p.criadoEm || new Date().toISOString(),
      atualizadoPor: p.atualizadoPor || "", atualizadoEm: p.atualizadoEm || "",
    })) : [],
    instanciasAprovacao: normalizeApprovalInstances(d.instanciasAprovacao),
    decisoesAprovacao: Array.isArray(d.decisoesAprovacao) ? d.decisoesAprovacao : [],
    delegacoesAprovacao: Array.isArray(d.delegacoesAprovacao) ? d.delegacoesAprovacao.map(dl => ({
      id: dl.id || uid(), usuarioOrigemId: dl.usuarioOrigemId || "", usuarioDestinoId: dl.usuarioDestinoId || "",
      usuarioDestinoNome: dl.usuarioDestinoNome || "", inicio: dl.inicio || "", fim: dl.fim || "",
      escopo: dl.escopo || "", ativo: dl.ativo !== false, criadoEm: dl.criadoEm || new Date().toISOString(),
    })) : [],
    auditoriaAprovacao: Array.isArray(d.auditoriaAprovacao) ? d.auditoriaAprovacao : [],
    // Comportamento quando nenhuma política se aplica - recomendado manter
    // "auto_aprovar" até o administrador configurar as alçadas de verdade.
    configAprovacao: { comportamentoSemPolitica: d.configAprovacao?.comportamentoSemPolitica || "auto_aprovar" },

    // EQUIPAMENTOS LOCADOS PARA AS OBRAS
    // Proprietários: a própria empresa OU terceiros externos (locadoras/pessoas).
    // O dono "empresa" é implícito (proprietarioId vazio = empresa).
    proprietariosEquip: Array.isArray(d.proprietariosEquip) ? d.proprietariosEquip.map(p => ({
      id:       p.id       || uid(),
      nome:     p.nome     || "",
      tipo:     p.tipo     || "terceiro",     // sempre terceiro aqui; a empresa é o dono implícito
      documento:p.documento|| "",             // CPF/CNPJ
      telefone: p.telefone || "",
      email:    p.email    || "",
      chavePix: p.chavePix || "",
      obs:      p.obs      || "",
      ativo:    p.ativo !== false,
    })) : [],

    // Cadastro do equipamento em si (a máquina/ferramenta).
    equipamentos: Array.isArray(d.equipamentos) ? d.equipamentos.map(e => ({
      id:        e.id        || uid(),
      nome:      e.nome      || "",           // ex.: Betoneira 400L
      categoria: e.categoria || "",           // ex.: Concretagem, Elevação, Compactação
      patrimonio:e.patrimonio|| "",           // nº de patrimônio/série
      // Propriedade: vazio = da empresa; preenchido = de terceiro (id do proprietário).
      proprietarioId: e.proprietarioId || "",
      // Valores de referência da locação. O valor efetivo fica no contrato de
      // locação (por obra), mas guardamos um padrão pra facilitar.
      valorDiaria:    Number(e.valorDiaria || 0),    // o que a empresa COBRA por dia
      custoDiaria:    Number(e.custoDiaria || 0),    // o que a empresa PAGA ao dono terceiro por dia (0 se próprio)
      // Tabela de tarifas: o mesmo equipamento tem preço por dia, semana,
      // quinzena e mês, e eles NAO sao proporcionais. Na hora de cobrar, o
      // sistema monta a combinacao mais barata para o periodo (ver melhorTarifa).
      // Tarifa vazia (0) = nao oferecida. A diaria antiga vira tarifas.dia.
      tarifas: {
        dia:      Number(e.tarifas?.dia      ?? e.valorDiaria ?? 0),
        semana:   Number(e.tarifas?.semana   || 0),
        quinzena: Number(e.tarifas?.quinzena || 0),
        mes:      Number(e.tarifas?.mes      || 0),
      },
      // O que a empresa PAGA ao dono terceiro, nas mesmas modalidades.
      tarifasCusto: {
        dia:      Number(e.tarifasCusto?.dia      ?? e.custoDiaria ?? 0),
        semana:   Number(e.tarifasCusto?.semana   || 0),
        quinzena: Number(e.tarifasCusto?.quinzena || 0),
        mes:      Number(e.tarifasCusto?.mes      || 0),
      },
      // Quantos a empresa possui deste item. Equipamento unico (betoneira,
      // compactador) = 1. Itens de lote (andaime, plataforma, sapata) tem
      // varias unidades e podem ir varias para a mesma obra.
      quantidadeTotal: Math.max(1, Number(e.quantidadeTotal || 1)),
      // Situação atual do bem.
      status:    e.status    || "disponivel",  // disponivel | locado | manutencao | inativo
      obraAtualId: e.obraAtualId || "",         // onde está agora (se locado)
      aquisicao: e.aquisicao || "",             // data de aquisição (próprios)
      valorAquisicao: Number(e.valorAquisicao || 0),
      // Vínculo com o insumo oficial do SINAPI usado como referência de compra.
      sinapiReferenciaId: e.sinapiReferenciaId || "",
      sinapiFonte: e.sinapiFonte || "",
      sinapiCodigo: e.sinapiCodigo || "",
      sinapiDescricao: e.sinapiDescricao || "",
      sinapiUnidade: e.sinapiUnidade || "",
      sinapiPreco: Number(e.sinapiPreco || 0),
      sinapiDataBase: e.sinapiDataBase || "",
      sinapiUf: e.sinapiUf || "",
      sinapiDesonerado: e.sinapiDesonerado !== false,
      imagemUrl: e.imagemUrl || "",
      imagemTipo: e.imagemTipo || "auto",
      obs:       e.obs       || "",
      ativo:     e.ativo !== false,
      version:   Number(e.version || 0),
      createdAt: e.createdAt || "",
      createdById:e.createdById || "",
      updatedAt: e.updatedAt || "",
      inativadoEm:e.inativadoEm || "",
      inativadoPorId:e.inativadoPorId || "",
      motivoInativacao:e.motivoInativacao || "",
      operationalHistory:Array.isArray(e.operationalHistory) ? e.operationalHistory : [],
    })) : [],

    // Contratos de locação: um equipamento alocado a uma obra por um período,
    // com valor cobrado do cliente e desconto concedido. É daqui que sai a
    // RECEITA. Pode estar em aberto (sem fim) ou encerrado.
    locacoesEquip: Array.isArray(d.locacoesEquip) ? d.locacoesEquip.map(l => ({
      id:          l.id          || uid(),
      equipamentoId:l.equipamentoId || "",
      obraId:      l.obraId      || "",
      inicio:      l.inicio      || "",         // YYYY-MM-DD
      fim:         l.fim         || "",         // vazio = em andamento
      // Quantas unidades deste equipamento foram para a obra. Para itens de
      // lote (andaimes, plataformas) costuma ser > 1; o valor cobrado e a
      // tarifa do periodo MULTIPLICADA pela quantidade.
      quantidade:  Math.max(1, Number(l.quantidade || 1)),
      valorDiaria: Number(l.valorDiaria || 0),  // cobrado do cliente (por dia) - legado
      custoDiaria: Number(l.custoDiaria || 0),  // pago ao dono terceiro (por dia); 0 se próprio - legado
      // Tarifas negociadas SO para este contrato. Vazias = usa a tabela do
      // equipamento. Permite fechar um preço especial numa obra sem mexer no cadastro.
      tarifas: {
        dia:      Number(l.tarifas?.dia      || 0),
        semana:   Number(l.tarifas?.semana   || 0),
        quinzena: Number(l.tarifas?.quinzena || 0),
        mes:      Number(l.tarifas?.mes      || 0),
      },
      tarifasCusto: {
        dia:      Number(l.tarifasCusto?.dia      || 0),
        semana:   Number(l.tarifasCusto?.semana   || 0),
        quinzena: Number(l.tarifasCusto?.quinzena || 0),
        mes:      Number(l.tarifasCusto?.mes      || 0),
      },
      descontoPct: Number(l.descontoPct || 0),  // desconto concedido ao cliente (%)
      descontoValor: Number(l.descontoValor || 0), // desconto fixo total (R$), alternativa ao %
      commercialSnapshot: l.commercialSnapshot ? {
        tarifas: {
          dia:Number(l.commercialSnapshot.tarifas?.dia||0),
          semana:Number(l.commercialSnapshot.tarifas?.semana||0),
          quinzena:Number(l.commercialSnapshot.tarifas?.quinzena||0),
          mes:Number(l.commercialSnapshot.tarifas?.mes||0),
        },
        tarifasCusto: {
          dia:Number(l.commercialSnapshot.tarifasCusto?.dia||0),
          semana:Number(l.commercialSnapshot.tarifasCusto?.semana||0),
          quinzena:Number(l.commercialSnapshot.tarifasCusto?.quinzena||0),
          mes:Number(l.commercialSnapshot.tarifasCusto?.mes||0),
        },
        descontoPct:Number(l.commercialSnapshot.descontoPct||0),
        descontoValor:Number(l.commercialSnapshot.descontoValor||0),
        regraTarifaria:l.commercialSnapshot.regraTarifaria||"menor_combinacao",
        negociadoEm:l.commercialSnapshot.negociadoEm||"",
        negociadoPorId:l.commercialSnapshot.negociadoPorId||"",
        negociadoPor:l.commercialSnapshot.negociadoPor||"",
        origemTabela:l.commercialSnapshot.origemTabela||"equipamento",
        versaoTabela:Number(l.commercialSnapshot.versaoTabela||0),
      } : null,
      obs:         l.obs         || "",
      status:      l.status      || (l.fim ? "encerrada" : "ativa"),
      lifecycleState:l.lifecycleState||"",
      lifecycleHistory:Array.isArray(l.lifecycleHistory)?l.lifecycleHistory:[],
      rentalCheckpoints:Array.isArray(l.rentalCheckpoints)?l.rentalCheckpoints:[],
      plannedEndDate:l.plannedEndDate||l.dataPrevistaFim||"",
      rentalAmendments:Array.isArray(l.rentalAmendments)?l.rentalAmendments:[],
      renewalPeriods:Array.isArray(l.renewalPeriods)?l.renewalPeriods:[],
      rentalReplacements:Array.isArray(l.rentalReplacements)?l.rentalReplacements:[],
      version:     Number(l.version || 0),
      createdAt:   l.createdAt || "",
      createdById: l.createdById || "",
      updatedAt:   l.updatedAt || "",
      encerradoEm: l.encerradoEm || "",
      encerradoPorId:l.encerradoPorId || "",
      canceladoEm:l.canceladoEm || "",
      canceladoPorId:l.canceladoPorId || "",
      motivoCancelamento:l.motivoCancelamento || "",
      operationalHistory:Array.isArray(l.operationalHistory) ? l.operationalHistory : [],
    })) : [],

    // Manutenções: custo que reduz o lucro do equipamento. Corretiva ou preventiva.
    manutencoesEquip: Array.isArray(d.manutencoesEquip) ? d.manutencoesEquip.map(m => ({
      id:          m.id          || uid(),
      equipamentoId:m.equipamentoId || "",
      equipmentUnitId:m.equipmentUnitId||"",
      equipmentUnitIds:Array.isArray(m.equipmentUnitIds)?m.equipmentUnitIds.map(String):[],
      equipmentLotId:m.equipmentLotId||"",
      data:        m.data        || "",
      inicio:      m.inicio      || m.data || "",
      fim:         m.fim         || m.dataConclusao || m.inicio || m.data || "",
      quantidade:  Math.max(1,Number(m.quantidade||1)),
      status:      m.status      || "programada",
      tipo:        m.tipo        || "corretiva",  // corretiva | preventiva
      descricao:   m.descricao   || "",
      custo:       Number(m.custo || 0),
      // Quem bancou: empresa (padrão) ou o dono terceiro. Só o que a empresa
      // banca entra no cálculo de lucro da empresa.
      pagoPor:     m.pagoPor     || "empresa",    // empresa | proprietario
      fornecedor:  m.fornecedor  || "",
      obs:         m.obs         || "",
      obraId:      m.obraId      || "",
      version:     Number(m.version || 0),
      createdAt:   m.createdAt || "",
      createdById: m.createdById || "",
      updatedAt:   m.updatedAt || "",
      operationalHistory:Array.isArray(m.operationalHistory) ? m.operationalHistory : [],
    })) : [],

    // Histórico de transferências entre obras (para rastreabilidade).
    transferenciasEquip: Array.isArray(d.transferenciasEquip) ? d.transferenciasEquip.map(t => ({
      id:          t.id          || uid(),
      equipamentoId:t.equipamentoId || "",
      equipmentUnitId:t.equipmentUnitId||"",
      equipmentUnitIds:Array.isArray(t.equipmentUnitIds)?t.equipmentUnitIds.map(String):[],
      equipmentLotId:t.equipmentLotId||"",
      quantidade:Number(t.quantidade||1),deLocationId:t.deLocationId||"",
      physicalRegistryMovement:t.physicalRegistryMovement===true,
      deObraId:    t.deObraId    || "",
      paraObraId:  t.paraObraId  || "",
      data:        t.data        || "",
      responsavel: t.responsavel || "",
      obs:         t.obs         || "",
      version:     Number(t.version || 0),
      createdAt:   t.createdAt || "",
      createdById: t.createdById || "",
    })) : [],

    fornecedores: Array.isArray(d.fornecedores) ? d.fornecedores.map(x => ({
      id:        x.id       || uid(),
      nome:      x.nome     || "",
      nomeFantasia: x.nomeFantasia || "",
      cnpj:      x.cnpj     || "",
      contato:   x.contato  || "",
      telefone:  x.telefone || "",
      email:     x.email    || "",
      // Ramos que ele fornece (chaves de RAMOS_FORNECIMENTO). Um fornecedor
      // pode atender varios. Alimenta a sugestao de fornecedor nos pedidos.
      categorias: Array.isArray(x.categorias) ? x.categorias : [],
      // Endereco: util para frete, retirada e para achar o mais proximo da obra.
      razaoSocial: x.razaoSocial || "",
      situacaoCadastral: x.situacaoCadastral || "",
      dataAbertura: x.dataAbertura || "",
      atividadeCnae: x.atividadeCnae || "",   // atividade principal na Receita
      cep:       x.cep      || "",
      endereco:  x.endereco || "",
      numero:    x.numero   || "",
      complemento:x.complemento || "",
      bairro:    x.bairro   || "",
      cidade:    x.cidade   || "",
      uf:        x.uf       || "",
      obs:       x.obs      || "",
      ativo:     x.ativo !== false,
      version:   Number(x.version || 0),
      atualizadoEm:x.atualizadoEm||x.updatedAt||"",
      atualizadoPor:x.atualizadoPor||x.updatedBy||"",
      atualizadoPorId:x.atualizadoPorId||x.updatedById||"",
    })) : [],

    cotacoes: Array.isArray(d.cotacoes) ? d.cotacoes.map(x => ({
      ...x,
      id:         x.id         || uid(),
      obraId:     x.obraId     || "",
      materialId: x.materialId || "",
      qtd:        Number(x.qtd || 0),
      unidadeCompra:x.unidadeCompra||"",
      fatorConversao:Number(x.fatorConversao||1),
      unidadeRef:x.unidadeRef||"",
      precoRef:Number(x.precoRef||0),
      data:       x.data       || "",
      orcItemId:  x.orcItemId  || "",
      orcNivel1Id:x.orcNivel1Id||"",
      // Vínculo com a solicitação de origem. Estava sendo gravado em runtime
      // mas faltava aqui - se perdia (voltava "") a cada load/save.
      solicitacaoId: x.solicitacaoId || "",
      status:     x.status     || "aberta",   // aberta | decidida | cancelada
      propostas: Array.isArray(x.propostas) ? x.propostas.map(p => ({
        ...p,
        id:           p.id           || uid(),
        fornecedorId: p.fornecedorId || "",
        precoUnit:    Number(p.precoUnit || 0),
        // Mapa de cotação (C1.3): preço por item da cotação.
        ...(p.precos&&typeof p.precos==="object"?{precos:{...p.precos}}:{}),
        prazoDias:    p.prazoDias==null||p.prazoDias===""?null:Number(p.prazoDias),
        obs:          p.obs || "",
        documentos: Array.isArray(p.documentos) ? p.documentos.map(a=>({
          id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento da cotação",
          url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),
          enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||"",
        })).filter(a=>a.url) : [],
      })) : [],
      escolhida:  x.escolhida  || "",         // id da proposta vencedora
      pedidoId:   x.pedidoId   || "",         // pedido gerado a partir dela
      decididoPorId:x.decididoPorId||"",
      decididoPorNome:x.decididoPorNome||"",
      decididoEm:x.decididoEm||"",
      justificativaEscolha:x.justificativaEscolha||"",
      economia:Number(x.economia||0),
    })) : [],

    pedidos: Array.isArray(d.pedidos) ? d.pedidos.map(x => ({
      ...x,
      id:           x.id           || uid(),
      numero:       x.numero       || "",
      obraId:       x.obraId       || "",
      fornecedorId: x.fornecedorId || "",
      data:         x.data         || "",
      previsao:     x.previsao     || "",     // previsão de entrega
      // rascunho → enviado → parcial → recebido | cancelado
      status:       x.status       || "rascunho",
      referenciaId:x.referenciaId || "",
      solicitacaoId:x.solicitacaoId || "",
      itens: Array.isArray(x.itens) ? x.itens.map(i => ({
        ...i,
        id:          i.id         || uid(),
        materialId:  i.materialId || "",
        qtd:         Number(i.qtd || 0),
        precoUnit:   Number(i.precoUnit || 0),
        qtdRecebida: Number(i.qtdRecebida || 0),   // permite entrega parcial
        recebimentos:Array.isArray(i.recebimentos)?i.recebimentos.map(r=>({
          id:r.id||uid(),data:r.data||x.data||"",qtd:Number(r.qtd||0),
          precoUnit:Number(r.precoUnit||i.precoUnit||0),responsavelId:r.responsavelId||"",
          responsavel:r.responsavel||"",registradoEm:r.registradoEm||"",
        })).filter(r=>r.qtd>0):[],
        // Apropriação: a qual linha do orçamento esta compra pertence.
        // A comparação é em R$, não em quantidade: o orçamento fala em
        // SERVIÇO (m de alvenaria) e a compra em MATERIAL (sacos de cimento).
        // As unidades não batem - o dinheiro, sim.
        orcItemId:   i.orcItemId  || "",
        orcNivel1Id: i.orcNivel1Id || "",
        referenciaId:i.referenciaId || x.referenciaId || "",
        fonteRef:    i.fonteRef    || "",
        codigoRef:   i.codigoRef   || "",
        descricaoRef:i.descricaoRef|| "",
        unidadeRef:  i.unidadeRef  || "",
        unidadeCompra:i.unidadeCompra||i.unidadeRef||"",
        fatorConversao:Number(i.fatorConversao||1),comprimentoBarra:Number(i.comprimentoBarra||0),
        precoRef:    Number(i.precoRef || 0),
        dataBaseRef: i.dataBaseRef || "",
        ufRef:       i.ufRef       || "",
      })) : [],
      cotacaoId:   x.cotacaoId   || "",
      transacaoId: x.transacaoId || "",       // casado com o pagamento no extrato
      origemPagamento: x.origemPagamento === "cliente_direto" ? "cliente_direto" : x.origemPagamento === "empresa" ? "empresa" : "caixa_obra",
      pagamentos:Array.isArray(x.pagamentos)?x.pagamentos.map(pg=>({
        ...pg,
        id:pg.id||uid(),data:pg.data||x.data||"",valor:Number(pg.valor||0),
        origem:pg.origem==="cliente_direto"?"cliente_direto":(pg.origem==="empresa"||pg.origem==="banco")?"empresa":"caixa_obra",...(pg.viaExtrato===true||pg.origem==="banco"?{viaExtrato:true}:{}),
        conciliado:!!pg.conciliado,transacaoId:pg.transacaoId||"",referencia:pg.referencia||"",observacao:pg.observacao||"",
        comprovantes:Array.isArray(pg.comprovantes)?pg.comprovantes.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Comprovante de pagamento",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
        registradoPorId:pg.registradoPorId||"",registradoPor:pg.registradoPor||"",registradoEm:pg.registradoEm||"",
      })).filter(pg=>pg.valor>0):[],
      liberadoEntregaEm:x.liberadoEntregaEm||"",liberadoEntregaPor:x.liberadoEntregaPor||"",
      documentos:Array.isArray(x.documentos)?x.documentos.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento da compra",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
      analiseIA:x.analiseIA||null,
      ajustes:Array.isArray(x.ajustes)?x.ajustes.map(a=>({
        id:a.id||uid(),motivo:a.motivo||"",usuarioId:a.usuarioId||"",usuario:a.usuario||"",
        criadoEm:a.criadoEm||"",totalAnterior:Number(a.totalAnterior||0),totalNovo:Number(a.totalNovo||0),
        resumo:a.resumo||"",
      })):[],
      criadoPorId:x.criadoPorId||"",criadoPor:x.criadoPor||"",criadoEm:x.criadoEm||"",
      obs:         x.obs || "",
    })) : [],

    notasFiscais:Array.isArray(d.notasFiscais)?d.notasFiscais.map(n=>({
      ...n,
      id:n.id||uid(),tipo:n.tipo||"nfe",numero:n.numero||"",serie:n.serie||"",chave:n.chave||"",
      emissao:n.emissao||"",vencimento:n.vencimento||"",fornecedorId:n.fornecedorId||"",fornecedorNome:n.fornecedorNome||"",documentoFornecedor:n.documentoFornecedor||"",
      obraId:n.obraId||"",pedidoId:n.pedidoId||"",medicaoTercId:n.medicaoTercId||"",valorBruto:Number(n.valorBruto||0),valorLiquido:valorPagamentoNota(n),
      retencoes:{iss:Number(n.retencoes?.iss||0),inss:Number(n.retencoes?.inss||0),irrf:Number(n.retencoes?.irrf||0),pis:Number(n.retencoes?.pis||0),cofins:Number(n.retencoes?.cofins||0),csll:Number(n.retencoes?.csll||0),outros:Number(n.retencoes?.outros||0)},
      rateios:Array.isArray(n.rateios)?n.rateios.map(r=>({id:r.id||uid(),obraId:r.obraId||"",etapaId:r.etapaId||"",percentual:Number(r.percentual||0),valor:Number(r.valor||0)})):[],
      documentos:Array.isArray(n.documentos)?n.documentos.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento fiscal",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
      status:n.status||"recebida",divergencias:Array.isArray(n.divergencias)?n.divergencias:[],threeWayMatch:n.threeWayMatch||null,analiseIA:n.analiseIA||null,
      descricao:n.descricao||"",categoria:n.categoria||"",pastaDrive:n.pastaDrive||"",criadoPorId:n.criadoPorId||"",criadoPor:n.criadoPor||"",
      aprovadoPorId:n.aprovadoPorId||"",aprovadoPor:n.aprovadoPor||"",aprovadoEm:n.aprovadoEm||"",transacaoId:n.transacaoId||"",
      pagamentos:Array.isArray(n.pagamentos)?n.pagamentos.map(pg=>({
        ...pg,
        id:pg.id||uid(),data:pg.data||n.vencimento||n.emissao||"",valor:Number(pg.valor||0),
        origem:pg.origem==="cliente_direto"?"cliente_direto":pg.origem==="caixa_obra"?"caixa_obra":"empresa",
        conciliado:!!pg.conciliado,transacaoId:pg.transacaoId||"",referencia:pg.referencia||"",observacao:pg.observacao||"",
        comprovantes:Array.isArray(pg.comprovantes)?pg.comprovantes.map(a=>({id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Comprovante de pagamento",url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||""})).filter(a=>a.url):[],
        registradoPorId:pg.registradoPorId||"",registradoPor:pg.registradoPor||"",registradoEm:pg.registradoEm||"",
      })).filter(pg=>pg.valor>0):[],
      criadoEm:n.criadoEm||"",atualizadoEm:n.atualizadoEm||"",
    })):[],

    documentosMovimentacoes:Array.isArray(d.documentosMovimentacoes)?d.documentosMovimentacoes.map(reg=>({
      id:reg.id||uid(),movimentoId:reg.movimentoId||"",obraId:reg.obraId||"",tipo:reg.tipo||"",
      documentos:Array.isArray(reg.documentos)?reg.documentos.map(a=>({
        id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Documento",
        url:a.url||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0),
        enviadoEm:a.enviadoEm||"",enviadoPorId:a.enviadoPorId||"",enviadoPor:a.enviadoPor||"",
      })).filter(a=>a.url):[],
    })).filter(reg=>reg.movimentoId):[],

    fechamentosFinanceiros:Array.isArray(d.fechamentosFinanceiros)?d.fechamentosFinanceiros.map(f=>({
      id:f.id||`fechamento-${f.competencia||uid()}`,competencia:f.competencia||"",
      dataInicio:f.dataInicio||"",dataFim:f.dataFim||"",status:f.status||"fechado",
      fechadoEm:f.fechadoEm||"",fechadoPorId:f.fechadoPorId||"",fechadoPor:f.fechadoPor||"",
      snapshot:f.snapshot||{},conference:f.conference||{},
    })):[],

    unidades: Array.isArray(d.unidades) && d.unidades.length
      ? d.unidades.map(u => ({
          id:    u.id    || uid(),
          sigla: u.sigla || "un",
          nome:  u.nome  || "",
        }))
      : UNIDADES_PADRAO.map(u => ({ id: uid(), sigla: u.sigla, nome: u.nome })),

    materiais: Array.isArray(d.materiais) ? d.materiais.map(x => ({
      id:         x.id        || uid(),
      codigo:     x.codigo    || "",        // SINAPI/ORSE ou interno
      descricao:  x.descricao || "",
      unidade:    x.unidade   || "un",
      categoria:  x.categoria || "outros",
      estoqueMin: Number(x.estoqueMin || 0),
      precoMedio: Number(x.precoMedio || 0), // referência p/ curva ABC
      fonteRef:   x.fonteRef   || "",
      referenciaId:x.referenciaId||"",
      dataBaseRef:x.dataBaseRef|| "",
      ufRef:      x.ufRef      || "",
      criadoVia:  x.criadoVia  || "",
      solicitacaoOrigemId:x.solicitacaoOrigemId||"",
      ativo:      x.ativo !== false,
      version:    Number(x.version||0),
      atualizadoEm:x.atualizadoEm||"",
      atualizadoPorId:x.atualizadoPorId||"",
      atualizadoPor:x.atualizadoPor||"",
    })) : [],

    // Saldo NÃO é armazenado: é derivado dos movimentos. Fonte única de
    // verdade, e todo saldo é auditável até a origem.
    movEstoque: Array.isArray(d.movEstoque) ? d.movEstoque.map(x => ({
      ...x,
      id:         x.id         || uid(),
      obraId:     x.obraId     || "",
      materialId: x.materialId || "",
      tipo:       x.tipo       || "entrada",  // entrada|consumo|perda|devolucao|ajuste
      qtd:        Number(x.qtd || 0),
      qtdCompra:  Number(x.qtdCompra || 0),
      unidadeCompra:x.unidadeCompra||"",
      unidadeRef: x.unidadeRef||"",
      fatorConversao:Number(x.fatorConversao||1),
      valorUnit:  Number(x.valorUnit || 0),
      data:       x.data       || "",
      descricao:  x.descricao  || "",
      // Rastreabilidade
      transacaoId: x.transacaoId || "",       // veio da Conciliação?
      servicoId:   x.servicoId   || "",       // baixado por qual serviço?
      orcItemId:   x.orcItemId   || "",       // linha orçamentária que originou o movimento
      etapa:       x.etapa       || "",
    })) : [],

    // Composições: "1 m de alvenaria consome 25 tijolos + 8kg cimento".
    // A base SINAPI que importamos é uma lista de PREÇOS - não traz os
    // coeficientes de composição. Então isto se cadastra uma vez, à mão,
    // e passa a baixar o estoque sozinho a cada serviço executado.
    composicoes: Array.isArray(d.composicoes) ? d.composicoes.map((x, composicaoIndex) => ({
      id:      x.id      || uid(),
      codigo:  codigosEstoque[composicaoIndex],
      nome:    x.nome    || "",
      unidade: x.unidade || "m2",
      itens:   Array.isArray(x.itens) ? x.itens.map(i => ({
        materialId: i.materialId || "",
        coef:       Number(i.coef || 0),      // consumo por 1 unidade do serviço
      })) : [],
    })) : [],
    composicoesEmpresa: Array.isArray(d.composicoesEmpresa) ? d.composicoesEmpresa.map((comp, composicaoIndex) => ({
      id:comp.id||uid(),codigo:codigosEmpresa[composicaoIndex],descricao:maiusculoOrcamento(comp.descricao||""),
      unidade:maiusculoOrcamento(comp.unidade||"UN"),origemFonte:maiusculoOrcamento(comp.origemFonte||"PRÓPRIA"),
      origemCodigo:maiusculoOrcamento(comp.origemCodigo||""),origemDataBase:comp.origemDataBase||"",origemUf:comp.origemUf||"",
      itens:Array.isArray(comp.itens)?comp.itens.map(item=>({
        id:item.id||uid(),fonte:maiusculoOrcamento(item.fonte||"SINAPI"),tipoItem:item.tipoItem==="COMPOSICAO"?"COMPOSICAO":"INSUMO",
        codigo:item.tipoItem==="COMPOSICAO"?codigoMigrado(item.codigo,"PRÓPRIA"):maiusculoOrcamento(item.codigo||""),descricao:maiusculoOrcamento(item.descricao||""),unidade:maiusculoOrcamento(item.unidade||"UN"),
        coeficiente:Number(item.coeficiente||0),precoUnit:Number(item.precoUnit||0),dataBase:item.dataBase||"",uf:item.uf||"",
      })):[],
    })) : [],

    caixaObra: Array.isArray(d.caixaObra) ? d.caixaObra.map(x => ({
      ...x,
      id:          x.id          || uid(),
      obraId:      x.obraId      || "",
      data:        x.data        || "",
      tipo:        x.tipo        || "aporte",
      categoria:   x.categoria   || "material",
      descricao:   x.descricao   || "",
      valor:       Number(x.valor || 0),
      comprovante: x.comprovante || "",
      pedidoId:    x.pedidoId    || "",
      pagamentoId: x.pagamentoId || "",
      conciliado:  !!x.conciliado,
      transacaoId: x.transacaoId || "",
      naturezaEntrada: x.naturezaEntrada || "",
      efeitoDRE: x.efeitoDRE || "",
      registradoPorId: x.registradoPorId || "",
      registradoPor: x.registradoPor || "",
      registradoEm: x.registradoEm || "",
      documentos:  Array.isArray(x.documentos)?x.documentos.filter(Boolean).map(a=>({...a,id:a.id||uid(),nome:a.nome||"",legenda:a.legenda||a.nome||"Comprovante",url:a.url||a.webUrl||"",path:a.path||"",tipo:a.tipo||"",tamanho:Number(a.tamanho||0)})) : [],
    })) : [],
    orcamentos: Array.isArray(d.orcamentos) ? d.orcamentos.map(o => ({
      id:          o.id          || uid(),
      obraId:      o.obraId      || "",
      nome:        o.nome        || "Orçamento sem nome",
      descricao:   o.descricao   || "",
      cliente:     o.cliente     || "",
      local:       o.local       || "",
      areaM2:      Number(o.areaM2 || 0),
      fonte:       o.fonte       || "SINAPI",
      dataBase:    o.dataBase    || "",
      uf:          o.uf          || "PE",
      referencias: Array.isArray(o.referencias) ? [...new Set(o.referencias.filter(Boolean).map(String))] : [],
      desonerado:  o.desonerado  !== false,
      bdi:         Number(o.bdi  ?? 23.25),
      // Memória de cálculo do BDI (Acórdão 2622/2013) - guardada para que o
      // orçamento consiga demonstrar como o BDI foi obtido, não só o número.
      bdiTipo:     o.bdiTipo || "edificios",
      bdiParams:   o.bdiParams ? {
        ac:       Number(o.bdiParams.ac       ?? 4.00),
        seguro:   Number(o.bdiParams.seguro   ?? 0.80),
        risco:    Number(o.bdiParams.risco    ?? 1.27),
        garantia: Number(o.bdiParams.garantia ?? 0),
        df:       Number(o.bdiParams.df       ?? 1.23),
        lucro:    Number(o.bdiParams.lucro    ?? 7.40),
        pis:      Number(o.bdiParams.pis      ?? 0.65),
        cofins:   Number(o.bdiParams.cofins   ?? 3.00),
        iss:      Number(o.bdiParams.iss      ?? 2.00),
        cprb:     Number(o.bdiParams.cprb     ?? 0),
      } : null,
      status:      o.status      || "rascunho",
      createdAt:   o.createdAt   || "",
      versionId: o.versionId || o.id || uid(), versionNumber:Number(o.versionNumber||1), revisionOf:o.revisionOf||"",
      versionStatus:["rascunho","aprovado","substituido"].includes(o.versionStatus)?o.versionStatus:(o.status==="aprovado"?"aprovado":"rascunho"),
      lockedAt:o.lockedAt||"", lockedById:o.lockedById||"", lockedBy:o.lockedBy||"", approvedAt:o.approvedAt||"", approvedById:o.approvedById||"", approvedBy:o.approvedBy||"",
      auditoriaChecklist: Array.isArray(o.auditoriaChecklist) ? o.auditoriaChecklist.map(item=>({
        id:item.id||uid(),titulo:item.titulo||"Item de auditoria",detalhe:item.detalhe||"",
        nivel:["critico","atencao","cotacao","escopo"].includes(item.nivel)?item.nivel:"atencao",
        status:["pendente","corrigido","ignorado"].includes(item.status)?item.status:"pendente",
        acaoSugerida:item.acaoSugerida||"",itemRelacionado:item.itemRelacionado||"",
        observacao:item.observacao||"",origem:item.origem||"sistema",ativo:item.ativo!==false,
        atualizadoEm:item.atualizadoEm||"",atualizadoPor:item.atualizadoPor||"",
      })) : [],
      etapas: Array.isArray(o.etapas) ? o.etapas.map(e => ({
        id:       e.id       || uid(),
        nome:     maiusculoOrcamento(e.nome || "Etapa"),
        parentId: e.parentId || "",   // "" = nível raiz; senão, id da etapa-mãe
      })) : [],
      itens:  Array.isArray(o.itens)  ? o.itens.map(it => ({
        id:         it.id         || uid(),
        etapaId:    it.etapaId    || "",
        // "item"   = composição com código, unidade, quantidade e preço
        // "titulo" = linha de texto puro (rótulo dentro da planilha, sem valor)
        tipo:       it.tipo === "titulo" ? "titulo" : "item",
        codigo:     codigoMigrado(it.codigo || "", it.fonte),
        fonte:      maiusculoOrcamento(it.fonte || "SINAPI"),
        descricao:  maiusculoOrcamento(it.descricao || ""),
        unidade:    maiusculoOrcamento(it.unidade || "UN"),
        quantidade: Number(it.quantidade || 0),
        precoUnit:  Number(it.precoUnit  || 0),
        // BDI proprio do item: "" = usa o BDI global do orcamento. Preenchido
        // so quando o usuario quer um BDI diferente nesta linha.
        bdi:        (it.bdi === "" || it.bdi == null) ? "" : Number(it.bdi),
        // precoRef guarda o preco que veio da base de referencia (SINAPI/ORSE
        // ou composicao propria). Se o usuario editar o precoUnit e ele passar
        // a divergir do precoRef, a linha destaca o preco - o orcamento saiu do
        // valor oficial da composicao. 0 = sem referencia (item avulso/externo).
        precoRef:   Number(it.precoRef || 0),
        composicao: composicaoSerializadaMigrada(it.composicao),
        ...(it.composicaoPropriaVersao?{composicaoPropriaVersao:it.composicaoPropriaVersao}:{}),
        codigoNaoEncontrado: !!it.codigoNaoEncontrado,
        baseData:   it.baseData   || o.dataBase || "",
        baseUf:     it.baseUf     || (it.fonte === "SINAPI" ? (o.uf || "PE") : ""),
        detailUrl:  it.detailUrl  || "",
      })) : [],
      composicoesProprias: Array.isArray(o.composicoesProprias) ? o.composicoesProprias.map(comp => ({
        id: comp.id || uid(), codigo:codigoMigrado(comp.codigo || "", "PRÓPRIA"),
        descricao:maiusculoOrcamento(comp.descricao || ""), unidade:maiusculoOrcamento(comp.unidade || "UN"),
        origemFonte:maiusculoOrcamento(comp.origemFonte||"PRÓPRIA"),origemCodigo:maiusculoOrcamento(comp.origemCodigo||""),
        origemDataBase:comp.origemDataBase||"",origemUf:comp.origemUf||"",
        itens:Array.isArray(comp.itens) ? comp.itens.map(item => ({
          id:item.id || uid(), fonte:maiusculoOrcamento(item.fonte || "SINAPI"),
          tipoItem:item.tipoItem === "COMPOSICAO" ? "COMPOSICAO" : "INSUMO",
          codigo:item.tipoItem==="COMPOSICAO"?codigoMigrado(item.codigo,"PRÓPRIA"):maiusculoOrcamento(item.codigo || ""), descricao:maiusculoOrcamento(item.descricao || ""),
          unidade:maiusculoOrcamento(item.unidade || "UN"), coeficiente:Number(item.coeficiente || 0),
          precoUnit:Number(item.precoUnit || 0), dataBase:item.dataBase || "", uf:item.uf || "",
        })) : [],
      })) : [],
    })) : [],
    // Baseline financeira/orçamentária por obra. Apenas uma baseline ativa por
    // finalidade pode alimentar planejamento, qualidade, medições e custos.
    budgetBaselines: Array.isArray(d.budgetBaselines) ? d.budgetBaselines.map(b=>({
      id:b.id||uid(),obraId:b.obraId||"",budgetId:b.budgetId||"",budgetVersionId:b.budgetVersionId||"",tipo:b.tipo||"controle",ativo:b.ativo!==false,
      approvedAt:b.approvedAt||"",approvedById:b.approvedById||"",approvedBy:b.approvedBy||"",replacedAt:b.replacedAt||"",replacedByBaselineId:b.replacedByBaselineId||"",
    })) : [],
    baseFavoritos: Array.isArray(d.baseFavoritos) ? d.baseFavoritos.map(item=>({
      ...item,codigo:codigoMigrado(item.codigo,item.fonte),composicao:composicaoSerializadaMigrada(item.composicao),
    })) : [],
    // Checklist de licenciamento na prefeitura, um por obra. itens guarda o
    // estado de cada documento; pre guarda os pre-requisitos marcados.
    licencas: Array.isArray(d.licencas) ? d.licencas.map(x => ({
      id:        x.id        || uid(),
      obraId:    x.obraId    || "",
      tipo:      x.tipo      || "simplificada",
      protocolo: x.protocolo || "",
      dataProtocolo: x.dataProtocolo || "",
      dataEmissao:   x.dataEmissao   || "",
      validade:  x.validade  || "",
      observacoes: x.observacoes || "",
      modoAprovacao: x.modoAprovacao || "nova",
      numeroAprovacao: x.numeroAprovacao || "",
      dataAprovacao: x.dataAprovacao || "",
      verificacao: (x.verificacao && typeof x.verificacao === "object") ? x.verificacao : {},
      pre:   (x.pre && typeof x.pre === "object") ? x.pre : {},
      itens: (x.itens && typeof x.itens === "object") ? Object.fromEntries(Object.entries(x.itens).map(([k,v])=>[k,{
        ...(v||{}), documentos:Array.isArray(v?.documentos)?v.documentos:[],
      }])) : {},
      createdAt: x.createdAt || new Date().toISOString(),
      updatedAt: x.updatedAt || "",
    })) : [],
    // COTAÇÕES DE MATERIAIS - histórico de pesquisa de preço por item (código).
    // Cada cotação registra o preço de um fornecedor numa data, para comparar
    // com a base de referência e disparar o alerta de "hora de pesquisar" por
    // curva ABC. É a memória de preços que o app não tinha.
    cotacoesMaterial: Array.isArray(d.cotacoesMaterial) ? d.cotacoesMaterial.map(c => ({
      id:          c.id          || uid(),
      codigo:      String(c.codigo || "").toUpperCase(),   // liga ao item do orçamento
      descricao:   c.descricao   || "",
      unidade:     c.unidade     || "UN",
      fornecedorId:c.fornecedorId|| "",
      fornecedorNome: c.fornecedorNome || "",
      preco:       Number(c.preco || 0),
      data:        c.data        || "",   // YYYY-MM-DD da cotação
      obs:         c.obs         || "",
    })) : [],
    // Categorias de despesa do DRE, editaveis pelo operador. Se vazio, o app
    // usa as padrao (OUTRAS_CATEGORIAS). Cada uma tem v (chave) e l (rotulo).
    categoriasDesp: Array.isArray(d.categoriasDesp) ? d.categoriasDesp.map(c => ({
      v: c.v || uid(), l: c.l || "Categoria", fixa: !!c.fixa,
    })) : [],
    // Planejamento de obra (Gantt). Um plano por obra. Cada tarefa aponta para
    // uma etapa do orcamento (etapaId) e dai herda o custo. Marcos sao pontos
    // no tempo sem duracao (ex.: "comprar porcelanato").
    planos: Array.isArray(d.planos) ? d.planos.map(p => ({
      id:      p.id      || uid(),
      obraId:  p.obraId  || "",
      budgetId: p.budgetId || "",
      budgetVersionId: p.budgetVersionId || "",
      inicio:  p.inicio  || "",   // data-ancora do plano (YYYY-MM-DD)
      // Calendario de trabalho. diasSemana: 0=dom..6=sab que sao trabalhados.
      // Default seg-sab (padrao de obra). feriados: datas ISO nao trabalhadas.
      diasSemana: Array.isArray(p.diasSemana) ? p.diasSemana : [1,2,3,4,5,6],
      pularFeriados: p.pularFeriados !== false,   // default: pula feriados
      usarFeriadosCadastrados: p.usarFeriadosCadastrados === true,
      feriados: Array.isArray(p.feriados) ? p.feriados.map(f => ({
        data: f.data || "", nome: f.nome || "Feriado",
      })).filter(f => f.data) : [],
      tarefas: Array.isArray(p.tarefas) ? p.tarefas.map(t => ({
        id:        t.id        || uid(),
        etapaId:   t.etapaId   || "",   // etapa do orcamento (vazio = tarefa avulsa)
        nome:      t.nome      || "Tarefa",
        inicio:    t.inicio    || "",   // YYYY-MM-DD
        fim:       t.fim       || "",   // YYYY-MM-DD
        progresso: Math.max(0, Math.min(100, Number(t.progresso || 0))),
        cor:       t.cor       || "",
        // Custo real lancado (para o fisico-financeiro: previsto x realizado).
        // Se 0, usamos o custo da etapa ponderado pelo progresso como estimativa.
        custoReal: Number(t.custoReal || 0),
        // Datas reais de execucao (opcional). Alimentam a linha "Realizado" sob
        // cada tarefa, para comparar o executado com o planejado.
        inicioReal: t.inicioReal || "",
        fimReal:    t.fimReal    || "",
        depende:   Array.isArray(t.depende) ? t.depende : [],  // ids de tarefas predecessoras
      })) : [],
      marcos: Array.isArray(p.marcos) ? p.marcos.map(m => ({
        id:     m.id     || uid(),
        nome:   m.nome   || "Marco",
        data:   m.data   || "",   // YYYY-MM-DD
        tipo:   m.tipo   || "geral",  // geral | compra | entrega | vistoria | pagamento
        feito:  !!m.feito,
        nota:   m.nota   || "",
      })) : [],
      // Linha de base (baseline): fotografia do cronograma no momento em que foi
      // aprovado. Guarda início/fim/custo planejados de cada tarefa por id, para
      // comparar o planejado ORIGINAL com o que está acontecendo agora. Sem
      // baseline, "atraso" não tem contra o quê medir. `baselineData` marca
      // quando foi tirada.
      baseline: Array.isArray(p.baseline) ? p.baseline.map(b => ({
        tarefaId: b.tarefaId || "", nome: b.nome || "",
        inicio: b.inicio || "", fim: b.fim || "", custo: Number(b.custo || 0),
      })).filter(b => b.tarefaId) : [],
      baselineData: p.baselineData || "",
    })) : [],
    // Conferencias tecnicas. Cada vistoria pertence a uma obra e suas
    // pendencias apontam para itens reais do orcamento dessa obra.
    conferencias: Array.isArray(d.conferencias) ? d.conferencias.map((c, conferenciaIndex) => ({
      id: c.id || uid(),
      obraId: c.obraId || "",
      data: c.data || "",
      codigo: Number(c.codigo || conferenciaIndex + 1),
      responsavelId: c.responsavelId || "",
      responsavel: c.responsavel || "",
      status: ["concluida","cancelada"].includes(c.status) ? c.status : "em_andamento",
      notaGeral: Math.max(0, Math.min(10, Number(c.notaGeral || 0))),
      observacoesGerais: c.observacoesGerais || "",
      pendencias: Array.isArray(c.pendencias) ? c.pendencias.map(p => ({
        id: p.id || uid(),
        itemOrcamentoId: p.itemOrcamentoId || "",
        etapaId: p.etapaId || "",
        descricao: p.descricao || "",
        categoria: ["patologia","inconformidade","pendencia"].includes(p.categoria) ? p.categoria : "pendencia",
        impacto: ["baixo","medio","alto","critico"].includes(p.impacto) ? p.impacto : "medio",
        responsavelAjusteId: p.responsavelAjusteId || "",
        responsavelAjusteNome: p.responsavelAjusteNome || "",
        ajusteNecessario: p.ajusteNecessario || "",
        prazo: p.prazo || "",
        status: ["resolvida","cancelada","aguardando_validacao"].includes(p.status)?p.status:(p.fotos||[]).some(f=>f.tipo==="ajuste")?"aguardando_validacao":["aberta","em_ajuste"].includes(p.status)?p.status:"aberta",
        fotos: Array.isArray(p.fotos) ? p.fotos.map(f => ({
          id: f.id || uid(), url: f.url || "", legenda: f.legenda || "", path: f.path || "",
          tipo: f.tipo === "ajuste" ? "ajuste" : "registro",
          enviadoPorId: f.enviadoPorId || "", enviadoPor: f.enviadoPor || "", criadoEm: f.criadoEm || "",
          anotada: !!f.anotada, originalFotoId: f.originalFotoId || "",
          anotadoPorId: f.anotadoPorId || "", anotadoPor: f.anotadoPor || "", anotadoEm: f.anotadoEm || "",
        })).filter(f => f.url) : [],
        validacaoStatus: ["conforme","nao_conforme"].includes(p.validacaoStatus) ? p.validacaoStatus : "",
        validacaoObservacao: p.validacaoObservacao || "",
        validadoPorId: p.validadoPorId || "",
        validadoPor: p.validadoPor || "",
        validadoEm: p.validadoEm || "",
        validacoes: Array.isArray(p.validacoes) ? p.validacoes.map(v => ({
          id: v.id || uid(), resultado: v.resultado === "conforme" ? "conforme" : "nao_conforme",
          observacao: v.observacao || "", vistoriadorId: v.vistoriadorId || "",
          vistoriador: v.vistoriador || "", criadoEm: v.criadoEm || "",
        })) : [],
        criadoPorId: p.criadoPorId || "",
        criadoPor: p.criadoPor || "",
        criadoEm: p.criadoEm || "",
        resolvidoEm: p.resolvidoEm || "",
      })) : [],
      criadoEm: c.criadoEm || "",
      atualizadoEm: c.atualizadoEm || "",
      concluidoEm: c.concluidoEm || "",
    })) : [],
    qualidadeRegistros:Array.isArray(d.qualidadeRegistros)?d.qualidadeRegistros.map((q,index)=>({
      id:q.id||uid(),obraId:q.obraId||"",tipo:q.tipo==="fvm"?"fvm":"fvs",codigo:q.codigo||`QLD-${String(index+1).padStart(4,"0")}`,
      etapaId:q.etapaId||"",itemOrcamentoId:q.itemOrcamentoId||"",materialId:q.materialId||"",titulo:q.titulo||"",local:q.local||"",lote:q.lote||"",fornecedor:q.fornecedor||"",notaFiscal:q.notaFiscal||"",normaProjeto:q.normaProjeto||"",
      responsavelId:q.responsavelId||"",responsavel:q.responsavel||"",inspetorId:q.inspetorId||"",inspetor:q.inspetor||"",status:["planejada","em_inspecao","aprovada","reprovada","liberada_concessao"].includes(q.status)?q.status:"planejada",
      itens:Array.isArray(q.itens)?q.itens.map(i=>({id:i.id||uid(),criterio:i.criterio||"",metodo:i.metodo||"Visual",tolerancia:i.tolerancia||"Conforme projeto/especificação",status:["pendente","conforme","nao_conforme","nao_aplicavel"].includes(i.status)?i.status:"pendente",observacao:i.observacao||"",responsavelId:i.responsavelId||"",responsavel:i.responsavel||"",verificadoEm:i.verificadoEm||""})):[],
      evidencias:Array.isArray(q.evidencias)?q.evidencias.map(e=>({url:e.url||"",nome:e.nome||"",legenda:e.legenda||"",criadoEm:e.criadoEm||"",responsavel:e.responsavel||""})).filter(e=>e.url):[],
      naoConformidade:q.naoConformidade?{descricao:q.naoConformidade.descricao||"",disposicao:q.naoConformidade.disposicao||"",acao:q.naoConformidade.acao||"",responsavelId:q.naoConformidade.responsavelId||"",responsavel:q.naoConformidade.responsavel||"",prazo:q.naoConformidade.prazo||"",status:q.naoConformidade.status||"aberta",verificacaoEficacia:q.naoConformidade.verificacaoEficacia||"",encerradoEm:q.naoConformidade.encerradoEm||""}:null,
      criadoEm:q.criadoEm||"",atualizadoEm:q.atualizadoEm||"",concluidoEm:q.concluidoEm||"",
    })):[],
    // Diario de obra (RDO). Um registro por dia/obra. As fotos guardam so a
    // URL (o arquivo vive no Storage). Os servicos executados apontam para
    // tarefas do planejamento e alimentam a medicao de evolucao.
    rdos: Array.isArray(d.rdos) ? d.rdos.map((r, rdoIndex) => ({
      id:     r.id     || uid(),
      obraId: r.obraId || "",
      data:   r.data   || "",   // YYYY-MM-DD
      codigo: Number(r.codigo || rdoIndex + 1),
      productionVersion:r.productionVersion===1?1:undefined,
      version:Number(r.version||0),operationalHistory:Array.isArray(r.operationalHistory)?r.operationalHistory:[],
      createdAt:r.createdAt||r.criadoEm||'',updatedAt:r.updatedAt||r.atualizadoEm||'',
      motivoCancelamento:r.motivoCancelamento||'',canceladoEm:r.canceladoEm||'',canceladoPor:r.canceladoPor||'',canceladoPorId:r.canceladoPorId||'',
      reabertoEm:r.reabertoEm||'',reabertoPor:r.reabertoPor||'',reabertoPorId:r.reabertoPorId||'',motivoReabertura:r.motivoReabertura||'',

      status: r.status || "preparacao", // preparacao | concluido | cancelado
      praticabilidade: r.praticabilidade || "praticavel",
      periodos: Array.isArray(r.periodos) ? r.periodos : ["manha","tarde"],
      horarioInicio: r.horarioInicio || "",
      horarioFim: r.horarioFim || "",
      descricao: r.descricao || "",
      pendencias: r.pendencias || "",
      comentarios: r.comentarios || "",
      clima:  {
        manha: r.clima?.manha || "",   // vazio = não informado
        tarde: r.clima?.tarde || "",
        noite: r.clima?.noite || "",
      },
      // Servicos executados hoje. Cada um aponta para uma tarefa do plano
      // (tarefaId) e registra o AVANCO do dia em % (progressoDia) ou o
      // progresso acumulado total (progressoAte). Guardamos os dois para a
      // medicao poder somar dias trabalhados.
      servicos: Array.isArray(r.servicos) ? r.servicos.map(s => ({
        budgetQuantity:s.budgetQuantity??"",budgetId:s.budgetId||"",budgetItemId:s.budgetItemId||"",unidade:s.unidade||"",quantidadeDia:s.quantidadeDia??"",horasPorPessoa:s.horasPorPessoa&&typeof s.horasPorPessoa==="object"?s.horasPorPessoa:{},
        tarefaId:     s.tarefaId     || "",
        etapaId:      s.etapaId      || "",
        descricao:    s.descricao    || "",
        progressoAte: Math.max(0, Math.min(100, Number(s.progressoAte || 0))),
        // Quem executou este serviço hoje: funcionários próprios e/ou
        // terceirizados. Liga o serviço à mão de obra que o tocou, fechando o
        // elo diário ↔ planejamento ↔ contrato de terceiro.
        equipe:       Array.isArray(s.equipe) ? s.equipe.filter(Boolean) : [],       // ids de employees
        tercIds:      Array.isArray(s.tercIds) ? s.tercIds.filter(Boolean) : [],     // ids de terceirizados
        obs:          s.obs          || "",
      })) : [],
      // Terceirizados presentes no dia (independe de terem serviço lançado).
      // Espelha o ponto próprio: registra quem esteve na obra, para o histórico
      // e para o custo. status: presente | meio | falta.
      terceirizados: Array.isArray(r.terceirizados) ? r.terceirizados.map(t => ({
        tercId: t.tercId || "", status: t.status || "presente", etapaId: t.etapaId || "",
      })).filter(t => t.tercId) : [],
      // Mao de obra do dia. Pode vir do ponto (presencas) ou ser digitada
      // por funcao (efetivo), como manda a boa pratica de RDO.
      efetivo: Array.isArray(r.efetivo) ? r.efetivo.map(e => ({
        funcao: e.funcao || "", quantidade: Number(e.quantidade || 0),
      })) : [],
      // Presencas lancadas direto no diario (integra o ponto sem trocar de aba).
      presencas: Array.isArray(r.presencas) ? r.presencas.map(p => ({
        empId: p.empId || "", status: p.status || "presente",  // presente | meio | falta
      })) : [],
      // Equipamentos no diário. `equipId` liga ao cadastro (quando escolhido da
      // lista); `nome` continua aceito para itens digitados livremente (compat).
      equipamentos: Array.isArray(r.equipamentos) ? r.equipamentos.map(eq => ({
        equipId: eq.equipId || "",
        nome: eq.nome || "", quantidade: Number(eq.quantidade || 1),
        horas: Number(eq.horas || 0),          // horas trabalhadas no dia (opcional)
      })) : [],
      ocorrencias: r.ocorrencias || "",
      reflexaoIA: r.reflexaoIA && typeof r.reflexaoIA === "object" ? {
        texto:r.reflexaoIA.texto||"",geradoEm:r.reflexaoIA.geradoEm||"",
        geradoPor:r.reflexaoIA.geradoPor||"",fotosAnalisadas:Number(r.reflexaoIA.fotosAnalisadas||0),
        analise:r.reflexaoIA.analise&&typeof r.reflexaoIA.analise==="object"?r.reflexaoIA.analise:null,
      } : (r.reflexaoIA ? {texto:String(r.reflexaoIA),geradoEm:"",geradoPor:"",fotosAnalisadas:0} : null),
      transcricaoVoz:r.transcricaoVoz||"",
      audios:Array.isArray(r.audios)?r.audios.map(a=>({id:a.id||uid(),nome:a.nome||"Áudio do diário",url:a.url||"",path:a.path||"",duracao:Number(a.duracao||0),criadoEm:a.criadoEm||""})).filter(a=>a.url):[],
      revisaoEngenheiro:r.revisaoEngenheiro&&typeof r.revisaoEngenheiro==="object"?{aprovado:!!r.revisaoEngenheiro.aprovado,engenheiroId:r.revisaoEngenheiro.engenheiroId||"",engenheiro:r.revisaoEngenheiro.engenheiro||"",revisadoEm:r.revisaoEngenheiro.revisadoEm||"",observacao:r.revisaoEngenheiro.observacao||""}:{aprovado:false,engenheiroId:"",engenheiro:"",revisadoEm:"",observacao:""},
      fotos: Array.isArray(r.fotos) ? r.fotos.map(f => ({
        url: f.url || "", legenda: f.legenda || "", path: f.path || "",
      })).filter(f => f.url) : [],
      responsavel: r.responsavel || "",
      responsavelId:r.responsavelId || (d.usuarios||[]).find(u=>u.role==="engenheiro"&&u.nome===r.responsavel)?.id || "",
      registradoPorId:r.registradoPorId|| "",
      registradoPor:r.registradoPor || "",
      criadoEm:    r.criadoEm    || "",
      atualizadoEm:r.atualizadoEm|| "",
      concluidoEm: r.concluidoEm || "",
      anexos: Array.isArray(r.anexos) ? r.anexos : [],
    })) : [],
    usuarios: Array.isArray(d.usuarios) ? d.usuarios.map(u => ({
      id:       u.id       || uid(),
      nome:     u.nome     || "",
      pin:      u.pin      || "",   // SHA-256 hex do PIN
      role:     u.role     || "engenheiro",
      // Migração: a gestão geral do ponto voltou a fazer parte da Folha/RH.
      // Usuários existentes recebem a nova tela sem perder suas permissões atuais.
      accessTabs:Array.isArray(u.accessTabs)?[...new Set([
        ...u.accessTabs,
        ...((u.role==="rh")?["ponto","ponto_geral","folha"]:(u.role==="financeiro")?["ponto_geral","folha"]:[]),
        ...((["engenheiro","engenheiro_auditor"].includes(u.role))?["conferencia"]:[]),
      ])].filter(tab=>u.role!=="engenheiro_auditor"||!["ponto","ponto_geral"].includes(tab)):null,
      email:    u.email    || "",
      ...(Array.isArray(u.d4ActionRestrictions)?{d4ActionRestrictions:u.d4ActionRestrictions}:{}),
      maxDesconto:Number(u.maxDesconto ?? 10),
      obraId:   u.obraId   || "",   // restringe a uma obra (opcional)
      active:   u.active   !== false,
      createdAt:u.createdAt|| "",
    })) : [],
    attendanceLocks: d.attendanceLocks || {},
    quinzenasArquivadas: d.quinzenasArquivadas || {},
    unlockRequests: Array.isArray(d.unlockRequests) ? d.unlockRequests : [],
    dailyCheckDate: d.dailyCheckDate || "",
    changeLog: Array.isArray(d.changeLog) ? d.changeLog : [],
    qualidadeDados: Array.isArray(d.qualidadeDados) ? d.qualidadeDados : [],
    eventosEmpresa: Array.isArray(d.eventosEmpresa) ? d.eventosEmpresa.map(x => ({
      ...x,
      id: x.id || uid(), titulo: x.titulo || "", data: x.data || "",
      tipo: x.tipo || "outro", descricao: x.descricao || "",
      criadoPorId: x.criadoPorId || "", criadoPor: x.criadoPor || "",
      criadoEm: x.criadoEm || new Date().toISOString(),
    })) : [],
  };
  return finalizeNormalizedData(d, normalized);
};
