import { useMemo, useState } from "react";
import { Input as StandardInput } from "../../components/ui/input.jsx";
import { Btn, CampoCNPJ, Ic, Inp, Modal, Sel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmt, maiusculoOrcamento, proximoCodigoArcd, uid } from "../../legacy/format.js";
import { contar } from "../../design-system/copy.js";
import { PageHeader } from "../../design-system/patterns/PageHeader.jsx";
import { RecordAction } from "../../design-system/primitives/RecordAction.jsx";
import { RecordMore } from "../../design-system/primitives/RecordMore.jsx";
import { SelectControl } from "../../design-system/primitives/Select.jsx";
import { useBreakpoint } from "../../hooks/useBreakpoint";
import { FornecedorEditorPilot } from "../../domains/compras/LegacySupport.jsx";
import { ModalComposicao, ModalMaterial } from "../../domains/estoque/LegacyEditors.jsx";
import { VazioObs } from "../../domains/administracao/components/Obsoletos.jsx";
import { DEFAULT_WORK_EXPENSE_CATEGORIES as OUTRAS_CATEGORIAS, workExpenseCategories as categoriasDesp } from "../../domains/dre/work-expense-categories.js";
import { OPERATIONAL_COMMAND } from "../../domains/sync/operational-commands";
import { podeAcessarAba } from "../../domains/administracao/abas-acesso.js";
import { useWorkflow } from "../workflow/WorkflowNavigation.jsx";

function CadastroLinha({ titulo, sub, onEdit, onDel }) {
  return <div className="flex items-center gap-[var(--arcd-space-1)] rounded-[var(--arcd-box-radius)] border border-[var(--arcd-border-default)] bg-[var(--arcd-surface-card)]">
    <RecordAction layout="row" aria-label={`Editar ${titulo}`} onClick={onEdit}>
      <span className="brk arcd-heading-card">{titulo}</span>
      {sub && <span className="brk arcd-body-muted">{sub}</span>}
    </RecordAction>
    {onDel && <div className="shrink-0 pe-[var(--arcd-space-2)]">
      <RecordMore label={`Mais ações de ${titulo}`}>
        <Btn size="sm" v="destructive" onClick={onDel}>Excluir cadastro</Btn>
      </RecordMore>
    </div>}
  </div>;
}

function CompositionItemsTable({ items, onChange }) {
  const columns = [
    ["fonte", "Fonte", "22ch"],
    ["codigo", "Código", "22ch"],
    ["descricao", "Descrição", "38ch"],
    ["unidade", "Unidade", "16ch"],
  ];
  const numbers = [
    ["coeficiente", "Coeficiente"],
    ["precoUnit", "Preço unitário"],
  ];

  function changeItem(id, field, value) {
    onChange(current => current.map(item => item.id === id ? { ...item, [field]: value } : item));
  }

  return <div className="arcd-data-table arcd-data-table--scroll arcd-data-table--editing focus-visible:outline-2 focus-visible:outline-[var(--arcd-focus-ring)]"
    role="region" tabIndex={0} aria-label="Insumos e composições auxiliares">
    <table className="arcd-data-table__table">
      <thead><tr>
        <th scope="col">Tipo</th>
        {columns.map(([field, label]) => <th key={field} scope="col">{label}</th>)}
        {numbers.map(([field, label]) => <th key={field} scope="col" style={{ textAlign: "end" }}>{label}</th>)}
        <th scope="col" style={{ textAlign: "end" }}>Total</th>
        <th scope="col"><span className="sr-only">Ações</span></th>
      </tr></thead>
      <tbody>{items.map((item, index) => {
        const row = index + 1;
        return <tr key={item.id}>
          <td style={{ minWidth: "23ch" }}>
            <SelectControl aria-label={`Tipo do item ${row}`} value={item.tipoItem || "INSUMO"}
              onChange={event => changeItem(item.id, "tipoItem", event.target.value)}>
              <option value="INSUMO">Insumo</option>
              <option value="COMPOSICAO">Composição</option>
            </SelectControl>
          </td>
          {columns.map(([field, label, minWidth]) => <td key={field} style={{ minWidth }}>
            <StandardInput aria-label={`${label} do item ${row}`} value={item[field] || ""}
              onChange={event => changeItem(item.id, field, event.target.value)} />
          </td>)}
          {numbers.map(([field, label]) => <td key={field} style={{ minWidth: "16ch" }}>
            <StandardInput type="number" step="any" className="text-end tabular-nums"
              aria-label={`${label} do item ${row}`} value={item[field]}
              onChange={event => changeItem(item.id, field, event.target.value)} />
          </td>)}
          <td className="whitespace-nowrap tabular-nums" style={{ textAlign: "end" }}>
            {fmt(Number(item.coeficiente || 0) * Number(item.precoUnit || 0))}
          </td>
          <td><Btn v="destructive" size="sm" iconOnly ariaLabel={`Remover item ${row}`}
            onClick={() => onChange(current => current.filter(value => value.id !== item.id))}>
            <Ic n="trash" />
          </Btn></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

export function Cadastros({ data, update, showToast, onTab, currentUser, dispatchCommand }) {
  const { navigate } = useWorkflow();
  // Usuários moram na Central do administrador; o atalho abre direto essa área.
  const abrirAtalho = tab => tab === "admin_central" && navigate ? navigate(tab, {}, { action: "open-users" }) : onTab?.(tab);
  const { cols, formGrid } = useBreakpoint();
  const [sec,   setSec]   = useState("menu");
  const [busca, setBusca] = useState("");

  const [uniModal,  setUniModal]  = useState(null);
  const [matModal,  setMatModal]  = useState(null);
  const [fornModal, setFornModal] = useState(null);
  const [tercModal, setTercModal] = useState(null);
  const [compModal, setCompModal] = useState(null);
  const [compEmpresaModal, setCompEmpresaModal] = useState(null);
  const [catModal,  setCatModal]  = useState(null);

  const unidades  = data.unidades || [];
  const materiais = useMemo(() => (data.materiais||[]).filter(m => m.ativo !== false), [data.materiais]);
  const fornec    = useMemo(() => (data.fornecedores||[]).filter(f => f.ativo !== false), [data.fornecedores]);
  const compsEmpresa = data.composicoesEmpresa || [];

  const filtra = (arr, campo) => {
    const t = busca.trim().toLowerCase();
    return t ? arr.filter(x => String(x[campo]||"").toLowerCase().includes(t)) : arr;
  };
  const persistirCadastro=async(next,mensagem,aoConfirmar)=>{
    const result=await update(next);
    if(!result?.ok){
      showToast(result?.reason||"O cadastro não foi confirmado pelo servidor. Os dados informados continuam na tela para nova tentativa.","error");
      return false;
    }
    aoConfirmar?.();
    showToast(mensagem);
    return true;
  };

  //  Unidade
  const salvarUnidade = async (f) => {
    const sigla = f.sigla.trim().toLowerCase();
    if (!sigla) { showToast("Informe a sigla.", "error"); return; }

    // Sigla duplicada é exatamente o que este cadastro existe para evitar.
    const jaExiste = unidades.some(u => u.sigla.toLowerCase() === sigla && u.id !== f.id);
    if (jaExiste) { showToast(`A sigla "${sigla}" já existe.`, "error"); return; }

    const u = { id: f.id || uid(), sigla, nome: f.nome.trim() };
    await persistirCadastro({ ...data, unidades: f.id
      ? unidades.map(x => x.id === f.id ? u : x)
      : [...unidades, u] },f.id ? "Unidade atualizada e salva." : "Unidade criada e salva.",()=>setUniModal(null));
  };

  const excluirUnidade = async (u) => {
    // Não deixa apagar unidade em uso: os materiais ficariam órfãos e o
    // sistema voltaria a ter unidade "fantasma".
    const emUso = (data.materiais||[]).filter(m => m.unidade === u.sigla).length
                + (data.composicoes||[]).filter(c => c.unidade === u.sigla).length;
    if (emUso) {
      showToast(`"${u.sigla}" está em uso por ${contar(emUso,"item","itens")}. Troque-os antes.`, "error");
      return;
    }
    if (!window.confirm(`Excluir a unidade "${u.sigla}"?`)) return;
    await persistirCadastro({ ...data, unidades: unidades.filter(x => x.id !== u.id) },"Unidade removida e alteração salva.");
  };

  //  Categoria do DRE
  const salvarCategoria = async (f) => {
    const nome = (f.l || "").trim();
    if (!nome) { showToast("Dê um nome à categoria.", "error"); return; }
    const atuais = categoriasDesp(data);
    // Chave: mantem a existente ou cria um slug estavel a partir do nome.
    const v = f.v || nome.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 20) || uid();
    const jaExiste = atuais.some(c => c.v === v && c.v !== f.v);
    if (jaExiste) { showToast("Já existe uma categoria com esse nome.", "error"); return; }
    // Parte das padrao se o operador ainda nao tinha lista propria.
    const base = (data.categoriasDesp || []).length ? data.categoriasDesp : OUTRAS_CATEGORIAS;
    const nova = f.v
      ? base.map(c => c.v === f.v ? { ...c, l: nome } : c)
      : [...base, { v, l: nome }];
    await persistirCadastro({ ...data, categoriasDesp: nova },f.v ? "Categoria atualizada e salva." : "Categoria criada e salva.",()=>setCatModal(null));
  };

  const excluirCategoria = async (c) => {
    // Nao deixa apagar categoria em uso: as despesas ficariam sem rotulo.
    const emUso = (data.outrasDesp || []).filter(d => d.categoria === c.v).length
                + (data.despesasEmpresa || []).filter(d => d.categoria === c.v).length;
    if (emUso) {
      showToast(`"${c.l}" está em uso por ${contar(emUso,"lançamento","lançamentos")}. Reclassifique antes.`, "error");
      return;
    }
    if (c.v === "outros") { showToast("A categoria Outros é a rede de segurança e não pode ser apagada.", "error"); return; }
    if (!window.confirm(`Excluir a categoria "${c.l}"?`)) return;
    const base = (data.categoriasDesp || []).length ? data.categoriasDesp : OUTRAS_CATEGORIAS;
    await persistirCadastro({ ...data, categoriasDesp: base.filter(x => x.v !== c.v) },"Categoria removida e alteração salva.");
  };

  //  Material
  const salvarMaterial = async (f) => {
    if (!f.descricao.trim()) { showToast("Descreva o material.", "error"); return; }
    const p = {
      id: f.id || uid(), codigo: f.id?f.codigo:proximoCodigoArcd(data), descricao: f.descricao.trim(),
      unidade: f.unidade || "un", categoria: f.categoria || "outros",
      estoqueMin: Number(f.estoqueMin||0), precoMedio: Number(f.precoMedio||0), ativo: true,
    };
    if(!dispatchCommand){await persistirCadastro({ ...data, materiais: f.id?(data.materiais||[]).map(m=>m.id===f.id?p:m):[...(data.materiais||[]),p]},f.id?"Insumo atualizado e salvo.":"Insumo cadastrado e salvo.",()=>setMatModal(null));return;}
    const result=await dispatchCommand(atual=>{const vigente=(atual.materiais||[]).find(m=>m.id===p.id);return {type:OPERATIONAL_COMMAND.MATERIAL_SAVED,idempotencyKey:`insumo-${p.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{material:p}};});
    if(!result?.ok){showToast(result?.reason||"O insumo não foi confirmado pelo servidor. Os dados continuam no formulário.","error");return;}
    setMatModal(null);showToast(f.id?"Insumo atualizado e confirmado pelo servidor.":"Insumo cadastrado e confirmado pelo servidor.");
  };

  //  Fornecedor
  const salvarForn = async (f) => {
    if (!f.nome.trim()) { showToast("Informe o nome.", "error"); return; }
    const p = { ...f, id: f.id || uid(), nome: f.nome.trim(),
      categorias: Array.isArray(f.categorias) ? f.categorias : [], ativo: f.ativo !== false };
    delete p.ramosSugeridos;
    if(!dispatchCommand){await persistirCadastro({ ...data, fornecedores:f.id?(data.fornecedores||[]).map(x=>x.id===f.id?p:x):[...(data.fornecedores||[]),p]},f.id?"Fornecedor atualizado e salvo.":"Fornecedor cadastrado e salvo.",()=>setFornModal(null));return;}
    const result=await dispatchCommand(atual=>{const vigente=(atual.fornecedores||[]).find(x=>x.id===p.id);return {type:OPERATIONAL_COMMAND.SUPPLIER_SAVED,idempotencyKey:`fornecedor-${p.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{supplier:p}};});
    if(!result?.ok){showToast(result?.reason||"O fornecedor não foi confirmado pelo servidor. Os dados continuam no formulário.","error");return;}
    setFornModal(null);showToast(f.id?"Fornecedor atualizado e confirmado pelo servidor.":"Fornecedor cadastrado e confirmado pelo servidor.");
  };

  //  Terceirizado
  const salvarTerc = async (f) => {
    if (!f.nome.trim()) { showToast("Informe o nome.", "error"); return; }
    const p = {
      ...(data.terceirizados||[]).find(t => t.id === f.id) || {},
      id: f.id || uid(),
      nome: f.nome.trim(),
      servico: f.servico || "",
      cnpj: f.cnpj || "",
      telefone: f.telefone || "",
      obraId: f.obraId || "",
      active: true,
    };
    await persistirCadastro({ ...data, terceirizados: f.id
      ? (data.terceirizados||[]).map(t => t.id === f.id ? p : t)
      : [...(data.terceirizados||[]), p] },f.id ? "Terceirizado atualizado e salvo." : "Terceirizado cadastrado e salvo.",()=>setTercModal(null));
  };

  //  Composição
  const salvarComposicao = async (f) => {
    if (!f.nome.trim()) { showToast("Dê um nome ao serviço.", "error"); return; }
    const itens = (f.itens||[]).filter(i => i.materialId && Number(i.coef) > 0)
      .map(i => ({ materialId: i.materialId, coef: Number(i.coef) }));
    if (!itens.length) { showToast("Adicione ao menos um insumo.", "error"); return; }
    const p = { id: f.id || uid(), codigo:f.id?(f.codigo||proximoCodigoArcd(data)):proximoCodigoArcd(data), nome: f.nome.trim(), unidade: f.unidade || "m2", itens };
    await persistirCadastro({ ...data, composicoes: f.id
      ? (data.composicoes||[]).map(c => c.id === f.id ? p : c)
      : [...(data.composicoes||[]), p] },"Composição confirmada pelo servidor.",()=>setCompModal(null));
  };

  // Composições próprias usadas pelo orçamento. Podem nascer de uma cópia
  // SINAPI/ORSE e ficam separadas das composições de baixa de estoque.
  const salvarComposicaoEmpresa = async (f) => {
    const codigo = maiusculoOrcamento(f.codigo||proximoCodigoArcd(data)).trim();
    const descricao = maiusculoOrcamento(f.descricao).trim();
    const unidade = maiusculoOrcamento(f.unidade || "UN").trim();
    if (!codigo || !descricao || !unidade) { showToast("Informe código, descrição e unidade.", "error"); return; }
    if (compsEmpresa.some(c => maiusculoOrcamento(c.codigo).trim() === codigo && c.id !== f.id)) {
      showToast(`O código ${codigo} já pertence a outra composição da empresa.`, "error"); return;
    }
    const itens = (f.itens || []).filter(i => i.codigo || i.descricao).map(i => ({
      ...i, id:i.id || uid(), fonte:maiusculoOrcamento(i.fonte || "SINAPI"),
      tipoItem:i.tipoItem === "COMPOSICAO" ? "COMPOSICAO" : "INSUMO",
      codigo:maiusculoOrcamento(i.codigo).trim(), descricao:maiusculoOrcamento(i.descricao).trim(),
      unidade:maiusculoOrcamento(i.unidade || "UN").trim(), coeficiente:Number(i.coeficiente || 0),
      precoUnit:Number(i.precoUnit || 0), dataBase:i.dataBase || "", uf:i.uf || "",
    }));
    if (!itens.length || itens.some(i => !(i.coeficiente > 0))) {
      showToast("Adicione ao menos um insumo e informe coeficientes maiores que zero.", "error"); return;
    }
    const antiga = compsEmpresa.find(c => c.id === f.id);
    const p = {...f,id:f.id || uid(),codigo,descricao,unidade,
      origemFonte:maiusculoOrcamento(f.origemFonte || "PRÓPRIA"),
      origemCodigo:maiusculoOrcamento(f.origemCodigo || ""),itens};
    const custo = itens.reduce((s,i) => s + i.coeficiente * i.precoUnit, 0);
    const codigoAntigo = maiusculoOrcamento(antiga?.codigo || "").trim();
    const favoritos = (data.baseFavoritos || []).filter(item => {
      if (maiusculoOrcamento(item.fonte) !== "PRÓPRIA") return true;
      const cod = maiusculoOrcamento(item.codigo).trim();
      return cod !== codigo && (!codigoAntigo || cod !== codigoAntigo);
    });
    favoritos.push({fonte:"PRÓPRIA",codigo,descricao,unidade,precoUnit:custo,
      composicao:JSON.stringify(itens),externa:true});
    await persistirCadastro({...data,composicoesEmpresa:f.id ? compsEmpresa.map(c => c.id === f.id ? p : c) : [...compsEmpresa,p],
      baseFavoritos:favoritos},
    f.id ? "Composição da empresa atualizada e salva." : "Composição adicionada e salva.",
    ()=>setCompEmpresaModal(null));
  };

  const excluirComposicaoEmpresa = async (comp) => {
    if (!window.confirm(`Retirar ${comp.codigo} do cadastro da empresa? Os orçamentos já emitidos serão preservados.`)) return;
    const codigo = maiusculoOrcamento(comp.codigo).trim();
    await persistirCadastro({...data,composicoesEmpresa:compsEmpresa.filter(c => c.id !== comp.id),
      baseFavoritos:(data.baseFavoritos || []).filter(item => !(maiusculoOrcamento(item.fonte) === "PRÓPRIA" && maiusculoOrcamento(item.codigo).trim() === codigo))},
    "Composição retirada e alteração salva. Os orçamentos existentes foram mantidos.",
    ()=>setCompEmpresaModal(null));
  };

  const Voltar = () => (
    <button onClick={()=>{setSec("menu");setBusca("");}} style={{
      background:"transparent", border:0, color:"var(--arcd-text-secondary)", cursor:"pointer",
      fontSize:"var(--arcd-type-control)", padding:0, marginBottom:"var(--arcd-space-half)", textAlign:"left",
      fontFamily:"var(--arcd-font-sans)", fontWeight:600,
    }}>← Cadastros</button>
  );

  const Card = ({ id, icone, titulo, qtd, sub, atalho, destino }) => (
    <button
      type="button"
      aria-label={`${titulo}: ${qtd}. ${atalho ? `Abrir em ${destino}` : "Abrir cadastro"}`}
      onClick={() => atalho ? abrirAtalho(atalho) : setSec(id)}
      style={{
        background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius:"var(--arcd-box-radius)",
        padding:"var(--arcd-space-3) var(--arcd-space-3)", cursor:"pointer", textAlign:"left", width:"100%",
      }}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"var(--arcd-space-2)"}}>
        <div style={{minWidth:0}}>
          <p style={{fontSize:"var(--arcd-type-section-title)",marginBottom:"var(--arcd-space-1)"}}>{icone}</p>
          <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,
                     fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-primary)"}}>{titulo}</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",lineHeight:1.4}}>{sub}</p>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <p style={{fontSize:"var(--arcd-type-card-title)",fontWeight:600,color:"var(--arcd-text-primary)",
                     fontFamily:"var(--arcd-font-sans)",fontVariantNumeric:"tabular-nums"}}>{qtd}</p>
          <p aria-hidden="true" style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)",whiteSpace:"nowrap"}}>{atalho ? `Abrir em ${destino} →` : "Abrir →"}</p>
        </div>
      </div>
    </button>
  );

  return (
    <div className="anim" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      <PageHeader className="workspace-header" title="Cadastros" description="Tabelas de referência que alimentam orçamento, estoque, compras e folha."/>

      {/*  MENU  */}
      {sec === "menu" && (<>

        <div style={{display:"grid",gridTemplateColumns:cols(1,2,2),gap:"var(--arcd-space-2)"}}>
          <Card id="unidades" icone="" titulo="Unidades de medida"
                qtd={unidades.length}
                sub="sc, m, kg... a base de tudo que se mede"/>
          <Card id="materiais" icone="" titulo="Insumos"
                qtd={materiais.length}
                sub="cimento, tijolo, aço e demais itens do orçamento"/>
          <Card id="fornecedores" icone="" titulo="Fornecedores"
                qtd={fornec.length}
                sub="quem te vende - usado em cotações e pedidos"/>
          <Card id="terceirizados" icone="" titulo="Terceirizados"
                qtd={(data.terceirizados||[]).length}
                sub="empreiteiras e equipes contratadas"/>
          <Card id="composicoes" icone="" titulo="Composições"
                qtd={(data.composicoes||[]).length + compsEmpresa.length}
                sub="composições da empresa e de baixa automática do estoque"/>
          <Card id="fases" icone="" titulo="Fases do quadro"
                qtd={(data.fases||[]).length}
                sub="as colunas do Kanban de obras"/>
          <Card id="categorias" icone="" titulo="Categorias do DRE"
                qtd={categoriasDesp(data).length}
                sub="como as despesas se agrupam no resultado"/>
        </div>

        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-1)",lineHeight:1.5}}>
          Obras, Equipes e Usuários têm cadastro próprio, com regras de contrato,
          CLT e permissão. Para não haver duas versões do mesmo dado, edite-os
          nas telas deles.
        </p>

        <div style={{display:"grid",gridTemplateColumns:cols(1,3,3),gap:"var(--arcd-space-2)"}}>
          {podeAcessarAba(currentUser,"obras")&&<Card icone="" titulo="Obras" qtd={(data.obras||[]).length}
                sub="contratos, Kanban" atalho="obras" destino="Obras"/>}
          {podeAcessarAba(currentUser,"equipe")&&<Card icone="" titulo="Equipes" qtd={(data.employees||[]).filter(e=>e.active!==false).length}
                sub="funcionários ativos" atalho="equipe" destino="Equipes"/>}
          {podeAcessarAba(currentUser,"admin_central")&&<Card icone="" titulo="Usuários" qtd={(data.usuarios||[]).length}
                sub="acesso e papéis" atalho="admin_central" destino="Central"/>}
        </div>
      </>)}

      {/*  UNIDADES  */}
      {sec === "unidades" && (<>
        <Voltar/>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            Antes a unidade era texto livre - alguém digitava <strong style={{color:"var(--arcd-text-primary)"}}>sc</strong>,
            outro <strong style={{color:"var(--arcd-text-primary)"}}>SC</strong>, outro <strong style={{color:"var(--arcd-text-primary)"}}>saco</strong>,
            e o sistema tratava como três coisas diferentes. Soma errada, curva ABC errada,
            composição que não baixa. Agora é uma lista fechada.
          </p>
        </div>
        <Btn onClick={()=>setUniModal({id:"",sigla:"",nome:""})} full><Ic n="plus"/> Nova unidade</Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar unidade..."/>
        {filtra(unidades,"sigla").map(u => (
          <CadastroLinha key={u.id} titulo={u.sigla} sub={u.nome}
                 onEdit={()=>setUniModal(u)} onDel={()=>excluirUnidade(u)}/>
        ))}
      </>)}

      {/*  INSUMOS  */}
      {sec === "materiais" && (<>
        <Voltar/>
        <Btn onClick={()=>setMatModal({id:"",codigo:proximoCodigoArcd(data),descricao:"",unidade:unidades[0]?.sigla||"un",
          categoria:"estrutural",estoqueMin:"",precoMedio:""})} full>
          <Ic n="plus"/> Novo insumo
        </Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar insumo..."/>
        {filtra(materiais,"descricao").map(m => (
          <CadastroLinha key={m.id} titulo={m.descricao}
                 sub={`${m.codigo ? m.codigo+" · " : ""}${m.unidade} · mín. ${m.estoqueMin}${Number(m.precoMedio)>0 ? " · "+fmt(m.precoMedio) : ""}`}
                 onEdit={()=>setMatModal({...m, estoqueMin:String(m.estoqueMin), precoMedio:String(m.precoMedio)})}/>
        ))}
      </>)}

      {/*  FORNECEDORES  */}
      {sec === "fornecedores" && (<>
        <Voltar/>
        <Btn onClick={()=>setFornModal({id:"",nome:"",nomeFantasia:"",razaoSocial:"",cnpj:"",contato:"",telefone:"",email:"",categorias:[],atividadeCnae:"",situacaoCadastral:"",dataAbertura:"",cep:"",endereco:"",numero:"",complemento:"",bairro:"",cidade:"",uf:"",obs:""})} full>
          <Ic n="plus"/> Novo fornecedor
        </Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar fornecedor..."/>
        {filtra(fornec,"nome").map(f => (
          <CadastroLinha key={f.id} titulo={f.nome}
                 sub={[f.cnpj,f.contato,f.telefone].filter(Boolean).join(" · ") || "sem contato"}
                 onEdit={()=>setFornModal(f)}/>
        ))}
      </>)}

      {/*  TERCEIRIZADOS  */}
      {sec === "terceirizados" && (<>
        <Voltar/>
        <Btn onClick={()=>setTercModal({id:"",nome:"",servico:"",cnpj:"",telefone:"",obraId:""})} full>
          <Ic n="plus"/> Novo terceirizado
        </Btn>
        <Inp value={busca} onChange={setBusca} placeholder="Buscar terceirizado..."/>
        {filtra((data.terceirizados||[]),"nome").map(t => (
          <CadastroLinha key={t.id} titulo={t.nome}
                 sub={[t.servico, t.cnpj, (data.obras||[]).find(o=>o.id===t.obraId)?.name]
                        .filter(Boolean).join(" · ") || "sem detalhes"}
                 onEdit={()=>setTercModal(t)}/>
        ))}
      </>)}

      {/*  COMPOSIÇÕES  */}
      {sec === "composicoes" && (<>
        <Voltar/>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            As composições da empresa alimentam todos os orçamentos. Você pode copiar uma composição
            SINAPI ou ORSE, alterar seus insumos e salvá-la com um código próprio, sem modificar a referência oficial.
          </p>
        </div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"var(--arcd-space-2)",flexWrap:"wrap",marginTop:"var(--arcd-space-half)"}}>
          <div><p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:C.blue}}>COMPOSIÇÕES DA EMPRESA PARA ORÇAMENTO</p><p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>Catálogo comum a todas as obras e orçamentos.</p></div>
          <Btn size="sm" v="secondary" onClick={()=>onTab("orc")}>PESQUISAR E CLONAR SINAPI/ORSE →</Btn>
        </div>
        {compsEmpresa.map(c => {
          const custo=(c.itens||[]).reduce((s,i)=>s+Number(i.coeficiente||0)*Number(i.precoUnit||0),0);
          const origem=c.origemCodigo?`ORIGEM ${c.origemFonte} ${c.origemCodigo}${c.origemDataBase?` · ${c.origemDataBase}`:""}${c.origemUf?` · ${c.origemUf}`:""}`:"CRIAÇÃO PRÓPRIA";
          return <CadastroLinha key={c.id} titulo={`${c.codigo} · ${c.descricao}`}
            sub={`${origem} · ${c.unidade} · ${contar((c.itens||[]).length,"item","itens")} · ${fmt(custo)}`}
            onEdit={()=>setCompEmpresaModal({...c,itens:(c.itens||[]).map(i=>({...i,coeficiente:String(i.coeficiente),precoUnit:String(i.precoUnit)}))})}
            onDel={()=>excluirComposicaoEmpresa(c)}/>;
        })}
        {!compsEmpresa.length&&<VazioObs texto="Nenhuma composição da empresa. Use o orçamento para pesquisar e clonar uma composição SINAPI/ORSE."/>}

        <div style={{borderTop:`var(--arcd-border-width) solid var(--arcd-border-default)`,paddingTop:"var(--arcd-space-3)",marginTop:"var(--arcd-space-1)"}}>
          <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>COMPOSIÇÕES DE ESTOQUE / BAIXA AUTOMÁTICA</p>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>Quanto cada serviço executado consome dos materiais cadastrados no estoque.</p>
        </div>
        <Btn onClick={()=>setCompModal({id:"",codigo:proximoCodigoArcd(data),nome:"",unidade:"m2",itens:[{materialId:"",coef:""}]})} full>
          <Ic n="plus"/> Nova composição de estoque
        </Btn>
        {(data.composicoes||[]).map(c => (
          <CadastroLinha key={c.id} titulo={`${c.codigo} · ${c.nome}`}
                 sub={`por 1 ${c.unidade} · ${contar(c.itens.length,"insumo","insumos")}`}
                 onEdit={()=>setCompModal({...c, itens: c.itens.map(i=>({...i,coef:String(i.coef)}))})}/>
        ))}
      </>)}

      {/*  FASES  */}
      {sec === "fases" && (<>
        <Voltar/>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
          As colunas do quadro Kanban. Editar cor, ordem e nome é mais natural
          no próprio quadro, onde você vê o efeito.
        </p>
        {(data.fases||[]).sort((a,b)=>a.ordem-b.ordem).map(f => (
          <div key={f.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",
                                  padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
            <span style={{width:11,height:11,borderRadius:"var(--arcd-radius-control)",background:f.cor,flexShrink:0}}/>
            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",flex:1,minWidth:0}}>{f.nome}</p>
            <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",flexShrink:0}}>
              {contar((data.obras||[]).filter(o=>o.faseId===f.id).length,"obra","obras")}
            </span>
          </div>
        ))}
        <Btn v="secondary" onClick={()=>onTab("obras")} full>Abrir o quadro de obras →</Btn>
      </>)}

      {/*  CATEGORIAS DO DRE  */}
      {sec === "categorias" && (<>
        <Voltar/>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            Como as despesas se agrupam no DRE. Crie as suas (ex.: <strong style={{color:"var(--arcd-text-primary)"}}>Combustivel</strong>,
            <strong style={{color:"var(--arcd-text-primary)"}}> EPI</strong>, <strong style={{color:"var(--arcd-text-primary)"}}>Ferramentas</strong>).
            Categoria em uso não pode ser apagada - reclassifique antes.
          </p>
        </div>
        <Btn onClick={()=>setCatModal({ v:"", l:"" })} full><Ic n="plus"/> Nova categoria</Btn>
        {categoriasDesp(data).map(c => {
          const emUso = (data.outrasDesp||[]).filter(d=>d.categoria===c.v).length
                      + (data.despesasEmpresa||[]).filter(d=>d.categoria===c.v).length;
          return (
            <div key={c.v} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",
                                   padding:"var(--arcd-space-2) var(--arcd-space-3)",display:"flex",alignItems:"center",gap:"var(--arcd-space-2)"}}>
              <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",flex:1,minWidth:0}}>{c.l}</p>
              {emUso > 0 && <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",flexShrink:0}}>{emUso} lanc.</span>}
              <button onClick={()=>setCatModal({ v:c.v, l:c.l })} style={{background:"transparent",
                      border:0,color:"var(--arcd-text-secondary)",cursor:"pointer",padding:"var(--arcd-space-1)"}}><Ic n="edit" s={14}/></button>
              {c.v !== "outros" && (
                <button onClick={()=>excluirCategoria(c)} style={{background:"transparent",
                        border:0,color:C.red,cursor:"pointer",padding:"var(--arcd-space-1)"}}><Ic n="trash" s={14}/></button>
              )}
            </div>
          );
        })}
      </>)}

      {/*  MODAIS  */}
      {catModal && (
        <Modal title={catModal.v ? "Editar categoria" : "Nova categoria"} onClose={()=>setCatModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <Inp label="Nome da categoria *" value={catModal.l}
                 onChange={v=>setCatModal(f=>({...f,l:v}))} placeholder="Ex.: Combustivel"/>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setCatModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarCategoria(catModal)} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {uniModal && (
        <Modal title={uniModal.id ? "Editar unidade" : "Nova unidade"} onClose={()=>setUniModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
            <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
              <Inp label="Sigla *" value={uniModal.sigla}
                   onChange={v=>setUniModal(f=>({...f,sigla:v}))} placeholder="sc"/>
              <Inp label="Nome" value={uniModal.nome}
                   onChange={v=>setUniModal(f=>({...f,nome:v}))} placeholder="Saco"/>
            </div>
            <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setUniModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarUnidade(uniModal)} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}

      {matModal && <ModalMaterial form={matModal} setForm={setMatModal} onSave={salvarMaterial}
                                  unidades={unidades}/>}
      {fornModal && <FornecedorEditorPilot form={fornModal} setForm={setFornModal} onSave={salvarForn}/>}
      {compEmpresaModal && <Modal title="Editar composição da empresa" onClose={() => setCompEmpresaModal(null)} wide
        footer={<>
          <Btn v="secondary" onClick={() => setCompEmpresaModal(null)}>Cancelar</Btn>
          <Btn onClick={() => salvarComposicaoEmpresa(compEmpresaModal)}>Salvar no cadastro</Btn>
        </>}>
        <div className="grid min-w-0 gap-[var(--arcd-space-3)]">
          {compEmpresaModal.origemCodigo && <div className="arcd-data-table p-[var(--arcd-space-2)]">
            <p className="arcd-body-muted">Origem preservada</p>
            <p className="brk arcd-heading-card">{compEmpresaModal.origemFonte} {compEmpresaModal.origemCodigo}{compEmpresaModal.origemDataBase ? ` · ${compEmpresaModal.origemDataBase}` : ""}{compEmpresaModal.origemUf ? ` · ${compEmpresaModal.origemUf}` : ""}</p>
          </div>}
          <div style={{ display: "grid", gridTemplateColumns: formGrid(3), gap: "var(--arcd-space-2)" }}>
            <Inp label="Código automático" value={compEmpresaModal.codigo} onChange={() => {}} disabled />
            <Inp label="Unidade *" value={compEmpresaModal.unidade} onChange={unidade => setCompEmpresaModal(form => ({ ...form, unidade }))} />
            <div className="arcd-data-table p-[var(--arcd-space-2)]">
              <p className="arcd-body-muted">Custo unitário</p>
              <p className="arcd-heading-card tabular-nums">
                {fmt((compEmpresaModal.itens || []).reduce((total, item) => total + Number(item.coeficiente || 0) * Number(item.precoUnit || 0), 0))}
              </p>
            </div>
          </div>
          <Inp label="Descrição *" value={compEmpresaModal.descricao} onChange={descricao => setCompEmpresaModal(form => ({ ...form, descricao }))} />
          <div className="flex flex-wrap items-center justify-between gap-[var(--arcd-space-2)]">
            <h3 className="arcd-heading-card">Insumos e composições auxiliares</h3>
            <Btn size="sm" v="secondary" onClick={() => setCompEmpresaModal(form => ({ ...form, itens: [
              ...(form.itens || []),
              { id: uid(), fonte: "SINAPI", tipoItem: "INSUMO", codigo: "", descricao: "", unidade: "UN", coeficiente: "1", precoUnit: "0", dataBase: "", uf: "" },
            ] }))}><Ic n="plus" /> Adicionar item manual</Btn>
          </div>
          <CompositionItemsTable items={compEmpresaModal.itens || []}
            onChange={change => setCompEmpresaModal(form => ({ ...form, itens: change(form.itens || []) }))} />
        </div>
      </Modal>}
      {compModal && <ModalComposicao form={compModal} setForm={setCompModal} onSave={salvarComposicao}
                                     materiais={materiais} unidades={unidades}/>}

      {tercModal && (
        <Modal title={tercModal.id ? "Editar terceirizado" : "Novo terceirizado"}
               onClose={()=>setTercModal(null)} wide>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
            <Inp label="Nome *" value={tercModal.nome}
                 onChange={v=>setTercModal(f=>({...f,nome:v}))} placeholder="Equipe Gesso Silva"/>
            <Inp label="Serviço" value={tercModal.servico}
                 onChange={v=>setTercModal(f=>({...f,servico:v}))} placeholder="Gesso, pintura..."/>
            <CampoCNPJ label="CNPJ (busca) / CPF" value={tercModal.cnpj}
                 onChange={v=>setTercModal(f=>({...f,cnpj:v}))}
                 onEncontrado={d=>setTercModal(f=>({
                   ...f,
                   nome: f.nome || d.nome,
                   telefone: f.telefone || d.telefone,
                   email: f.email || d.email,
                   cep: f.cep || d.cep,
                   endereco: f.endereco || [d.logradouro, d.numero].filter(Boolean).join(", "),
                   cidade: f.cidade || d.cidade,
                   ufEnd: f.ufEnd || d.uf,
                 }))}/>
            <Inp label="Telefone" value={tercModal.telefone}
                 onChange={v=>setTercModal(f=>({...f,telefone:v}))}/>
            <div style={{gridColumn:"1/-1"}}>
              <Sel label="Obra" value={tercModal.obraId}
                   onChange={v=>setTercModal(f=>({...f,obraId:v}))}
                   options={[{v:"",l:"- sem obra fixa -"},
                             ...(data.obras||[]).map(o=>({v:o.id,l:o.name}))]}/>
            </div>
            <div style={{gridColumn:"1/-1",display:"flex",gap:"var(--arcd-space-2)"}}>
              <Btn v="secondary" onClick={()=>setTercModal(null)} full>Cancelar</Btn>
              <Btn onClick={()=>salvarTerc(tercModal)} full><Ic n="check"/> Salvar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
