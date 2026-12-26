import { contar, DICA_DRE } from "../../../design-system/copy.js";
import { ArrowLeftRight, Plus } from "lucide-react";
import { EmptyState } from "../../../design-system/patterns/FeedbackState.jsx";
import { Termo } from "../../../design-system/patterns/Termo.jsx";
// ===================================================================
// EstoqueView — tela de Estoque de Materiais, extraída de
// src/LegacyApp.jsx em 2026-08-26 (Onda 7 do raio-X). Mesmo padrão já
// usado para Diário de Obra/Compras/Orçamento/Terceirizados/Equipamentos/RH:
// mesmo corpo, mesma lógica, verbatim. ModalMaterial e ModalComposicao
// continuam em LegacyApp.jsx (agora exportados) porque também são usados
// pela tela de Cadastros - só ModalMovimento e ModalExecutar, exclusivos
// desta tela, vieram junto.
// ===================================================================

import { exigeTarefaNoConsumo, tarefasParaConsumo } from "../task-allocation";
import { useCallback, useMemo, useState } from "react";
import { useSyncedWorkObra } from "../../../features/workflow/work-context.js";
import { useWorkflow } from "../../../features/workflow/WorkflowNavigation.jsx";
import { useWorkspaceState } from "../../../features/workflow/workspace-session.jsx";
import { podeAcessarAba } from "../../administracao/abas-acesso.js";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { Btn, Ic, Inp, Modal, Sel } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import { ModalComposicao, ModalMaterial } from "../LegacyEditors.jsx";
import { fmt, fmtDate, maiusculoOrcamento, proximoCodigoArcd, today, uid } from "../../../legacy/format.js";
import { historicoPreco } from "../../compras/calculations";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { TIPOS_MOV, TIPOS_MOV_AVULSO, SINAL_MOV, calcSaldos, custoMedioPonderado, saldoDe, baixarPorComposicao, calcCurvaABC, calcCurvaABCServicos, materiaisAbaixoMinimo, transferenciasEmTransito } from "../calculations";
import { STOCK_COMMAND } from "../commands";
import { PageHeader } from "../../../design-system/patterns/PageHeader.jsx";
import { ScopeNote } from "../../../design-system/patterns/ScopeNote.jsx";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { WorkspaceNavigation } from "../../../design-system/patterns/WorkspaceNavigation.jsx";
import { Alert } from "../../../components/ui/alert.jsx";

// Tarefa do cronograma onde o material foi aplicado: primeiro as em
// andamento na semana. Obrigatória quando a obra tem cronograma.
function CampoTarefa({ data, obraId, dataRef, value, onChange }) {
  if (!obraId || !exigeTarefaNoConsumo(data, obraId)) return null;
  const tarefas = tarefasParaConsumo(data, obraId, dataRef);
  return <Sel label="Tarefa onde foi usado *" value={value || ""} onChange={onChange}
    options={[{ v:"", l:"Selecione a tarefa..." }, ...tarefas.map(t => ({ v:t.id, l:`${t.emAndamento ? "" : "(fora da semana) "}${t.nome}` }))]}/>;
}

function ModalMovimento({ form, setForm, onSave, obras, materiais, data }) {
  const { formGrid } = useBreakpoint();
  const F = k => v => setForm(f => ({ ...f, [k]: v }));
  return (
    <Modal title="Movimento de estoque" onClose={()=>setForm(null)} wide>
      <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
        <Sel label="Tipo *" value={form.tipo} onChange={F("tipo")}
             options={TIPOS_MOV_AVULSO.map(t=>({v:t.v,l:t.l}))}/>
        <Sel label="Obra *" value={form.obraId} onChange={F("obraId")}
             options={[{v:"",l:"Selecione..."}, ...obras.map(o=>({v:o.id,l:o.name}))]}/>
        <Sel label="Material *" value={form.materialId} onChange={F("materialId")}
             options={[{v:"",l:"Selecione..."}, ...materiais.map(m=>({v:m.id,l:`${m.descricao} (${m.unidade})`}))]}/>
        <Inp label="Quantidade *" type="number" value={form.qtd} onChange={F("qtd")} placeholder="0"/>
        <Inp label="Valor unitário (R$)" type="number" value={form.valorUnit} onChange={F("valorUnit")}
             placeholder="0,00"/>
        <Inp label="Data" type="date" value={form.data} onChange={F("data")}/>
        {form.tipo === "consumo" && <div style={{gridColumn:"1/-1"}}>
          <CampoTarefa data={data} obraId={form.obraId} dataRef={form.data} value={form.tarefaId} onChange={F("tarefaId")}/>
        </div>}
        <div style={{gridColumn:"1/-1"}}>
          <Inp label="Observação" value={form.descricao} onChange={F("descricao")}
               placeholder="NF 1234, fornecedor..."/>
        </div>
        <div style={{gridColumn:"1/-1",display:"flex",gap:"var(--arcd-space-2)"}}>
          <Btn v="secondary" onClick={()=>setForm(null)} full>Cancelar</Btn>
          <Btn onClick={()=>onSave(form)} full><Ic n="check"/> Registrar</Btn>
        </div>
      </div>
    </Modal>
  );
}


// Executar serviço: mostra EXATAMENTE o que vai sair, e se falta saldo,
// antes de confirmar. Baixa automática sem prévia é como assinar em branco.
function ModalExecutar({ onClose, onRun, composicoes, obras, obraAtual, materiais, saldos, nomeObra, data }) {
  const { formGrid } = useBreakpoint();
  const [compId, setCompId] = useState(composicoes[0]?.id || "");
  const [obraId, setObraId] = useState(obraAtual);
  const [qtd,    setQtd]    = useState("");
  const [quando, setQuando] = useState(today());
  const [etapa,  setEtapa]  = useState("");
  const [tarefaId, setTarefaId] = useState("");
  const faltaTarefa = exigeTarefaNoConsumo(data, obraId) && !tarefaId;

  const comp = composicoes.find(c => c.id === compId);

  const previa = useMemo(() => {
    if (!comp || !Number(qtd)) return [];
    return baixarPorComposicao(comp, qtd).map(b => {
      const m = materiais.find(x => x.id === b.materialId);
      const disp = saldoDe(saldos, obraId, b.materialId);
      return { ...b, mat: m, disp, falta: b.qtd > disp + 0.0001 };
    });
  }, [comp, qtd, obraId, materiais, saldos]);

  const temFalta = previa.some(p => p.falta);

  return (
    <Modal title="Baixar insumos de um serviço executado" onClose={onClose} wide>
      <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
        {composicoes.length === 0 ? (
          <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",lineHeight:1.55,padding:"var(--arcd-space-2) 0"}}>
            Nenhuma composição cadastrada ainda. Vá na aba <strong>Composições</strong> e
            defina, por exemplo, quanto 1 m de alvenaria consome de tijolo, cimento e areia.
            Depois é só informar aqui o quanto executou.
          </p>
        ) : (<>
          <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
            <Sel label="Serviço *" value={compId} onChange={setCompId}
                 options={composicoes.map(c=>({v:c.id,l:`${c.nome} (${c.unidade})`}))}/>
            <Sel label="Obra *" value={obraId} onChange={setObraId}
                 options={obras.map(o=>({v:o.id,l:o.name}))}/>
            <Inp label={`Quanto executou (${comp?.unidade || "un"}) *`} type="number"
                 value={qtd} onChange={setQtd} placeholder="0"/>
            <Inp label="Data" type="date" value={quando} onChange={setQuando}/>
          </div>
          <CampoTarefa data={data} obraId={obraId} dataRef={quando} value={tarefaId} onChange={setTarefaId}/>
          <Inp label="Etapa / local (opcional)" value={etapa} onChange={setEtapa}
               placeholder="Pavimento térreo, fachada oeste..."/>

          {/* Prévia da baixa */}
          {previa.length > 0 && (
            <Alert variant={temFalta ? "destructive" : "default"} role={temFalta ? "alert" : "status"}>
              <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,marginBottom:"var(--arcd-space-2)"}}>
                {temFalta ? "Saldo insuficiente" : "Vai sair do estoque"}
              </p>
              {previa.map((p,i) => (
                <div key={i} style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",
                                     fontSize:"var(--arcd-type-label)",marginTop:"var(--arcd-space-half)",alignItems:"baseline"}}>
                  <span className="brk" style={{minWidth:0}}>{p.mat?.descricao || "-"}</span>
                  <span style={{whiteSpace:"nowrap",flexShrink:0,
                                fontWeight:600}}>
                    {p.qtd} {p.mat?.unidade}
                    <span style={{fontWeight:400,fontSize:"var(--arcd-type-label)"}}>
                      {" "}(tem {p.disp.toFixed(2)})
                    </span>
                  </span>
                </div>
              ))}
              {temFalta && (
                <p style={{fontSize:"var(--arcd-type-label)",marginTop:"var(--arcd-space-2)",lineHeight:1.45}}>
                  Registre a entrada do que falta antes de baixar. O sistema não deixa o
                  saldo ficar negativo - estoque negativo contamina todo relatório depois.
                </p>
              )}
            </Alert>
          )}

          <div style={{display:"flex",gap:"var(--arcd-space-2)"}}>
            <Btn v="secondary" onClick={onClose} full>Cancelar</Btn>
            <Btn onClick={()=>onRun(compId, obraId, qtd, quando, etapa, tarefaId)} full
                 disabled={temFalta || !Number(qtd) || faltaTarefa}>
              <Ic n="check"/> Baixar do estoque
            </Btn>
          </div>
        </>)}
      </div>
    </Modal>
  );
}

// E1.1: transferência entre obras. Sai da origem na hora e fica em trânsito até
// a obra de destino confirmar a chegada; o valor é o custo médio (o servidor
// recalcula e grava). Na chegada, o custo sai da DRE da origem e entra na do destino.
function ModalTransferencia({ form, setForm, onSave, obras, materiais, saldos, movEstoque }) {
  const { formGrid } = useBreakpoint();
  const F = k => v => setForm(f => ({ ...f, [k]: v }));
  const comSaldo = materiais.filter(m => saldoDe(saldos, form.obraOrigemId, m.id) > 0);
  const material = materiais.find(m => m.id === form.materialId);
  const disponivel = saldoDe(saldos, form.obraOrigemId, form.materialId);
  const custo = custoMedioPonderado(movEstoque, form.materialId) ?? Number(material?.precoMedio || 0);
  const qtd = Number(form.qtd || 0);
  return (
    <Modal title="Transferir material para outra obra" onClose={()=>setForm(null)} wide>
      <div className="stock-transfer-form" data-columns={formGrid(2)==="1fr"?1:2}>
        <Sel label="Obra de origem *" value={form.obraOrigemId} onChange={v=>setForm(f=>({...f,obraOrigemId:v,materialId:""}))}
             options={[{v:"",l:"Selecione..."}, ...obras.map(o=>({v:o.id,l:o.name}))]}/>
        <Sel label="Obra de destino *" value={form.obraDestinoId} onChange={F("obraDestinoId")}
             options={[{v:"",l:"Selecione..."}, ...obras.filter(o=>o.id!==form.obraOrigemId).map(o=>({v:o.id,l:o.name}))]}/>
        <Sel label="Material *" value={form.materialId} onChange={F("materialId")}
             options={[{v:"",l:comSaldo.length?"Selecione...":"Sem material com saldo nesta obra"}, ...comSaldo.map(m=>({v:m.id,l:`${m.descricao} · ${saldoDe(saldos, form.obraOrigemId, m.id).toLocaleString("pt-BR")} ${m.unidade}`}))]}/>
        <Inp label={`Quantidade *${material ? ` (${material.unidade})` : ""}`} type="number" value={form.qtd} onChange={F("qtd")} placeholder="0"/>
        <Inp label="Data do envio" type="date" value={form.data} onChange={F("data")}/>
        <Inp label="Observação" value={form.descricao} onChange={F("descricao")} placeholder="Motivo, caminhão, responsável..."/>
        {material && <p className="stock-transfer-summary" role="status" data-tone={qtd>disponivel?"danger":undefined}>
          {qtd>disponivel
            ? `Saldo insuficiente: há ${disponivel.toLocaleString("pt-BR")} ${material.unidade} na origem.`
            : `Custo médio ${fmt(custo)}/${material.unidade}${qtd>0?` · ${fmt(qtd*custo)} saem da obra de origem e entram na de destino quando a chegada for confirmada`:""}.`}
        </p>}
        <div className="stock-transfer-actions">
          <Btn v="secondary" onClick={()=>setForm(null)} full>Cancelar</Btn>
          <Btn onClick={()=>onSave(form)} full><Ic n="check"/> Enviar</Btn>
        </div>
      </div>
    </Modal>
  );
}

function ModalChegadaTransferencia({ saida, onClose, onConfirm, nomeObra, material }) {
  const [quando, setQuando] = useState(today());
  return (
    <Modal title="Confirmar chegada do material" onClose={onClose}>
      <div className="stock-transfer-arrival">
        <p>
          <b>{saida.qtd.toLocaleString("pt-BR")} {material?.unidade || ""} de {material?.descricao || "material"}</b> enviados
          por <b>{nomeObra(saida.obraId)}</b> em {fmtDate(saida.data)} para <b>{nomeObra(saida.obraDestinoId)}</b>.
        </p>
        <p className="stock-transfer-arrival__note">
          Ao confirmar, o material entra no estoque desta obra e {fmt(Number(saida.qtd||0)*Number(saida.valorUnit||0))} passam
          da DRE de {nomeObra(saida.obraId)} para a de {nomeObra(saida.obraDestinoId)}, no mês da chegada.
        </p>
        <Inp label="Data da chegada" type="date" value={quando} onChange={setQuando}/>
        <div className="stock-transfer-actions">
          <Btn v="secondary" onClick={onClose} full>Cancelar</Btn>
          <Btn onClick={()=>onConfirm(saida, quando)} full><Ic n="check"/> Chegou</Btn>
        </div>
      </div>
    </Modal>
  );
}

export default function Estoque({ data, update, showToast, currentUser, obraIdFixo="", dispatchCommand=null }) {

  const {navigate}=useWorkflow();
  const [aba, setAba] = useWorkspaceState("est","area","saldo",obraIdFixo);
  const [obraSel,  setObraSel]  = useState(obraIdFixo);
  const [busca, setBusca] = useWorkspaceState("est","search","",obraIdFixo);
  const podeAbrirPedido=!!navigate&&podeAcessarAba(currentUser,"cmp");

  const [matModal, setMatModal] = useState(null);
  const [movModal, setMovModal] = useState(null);
  const [srvModal, setSrvModal] = useState(false);     // executar serviço
  const [compModal,setCompModal]= useState(null);
  const [transfModal,setTransfModal]=useState(null);
  const [chegadaModal,setChegadaModal]=useState(null);

  const materiais   = useMemo(() => (data.materiais||[]).filter(m => m.ativo !== false), [data.materiais]);
  const saldos      = useMemo(() => calcSaldos(data.movEstoque), [data.movEstoque]);
  const obras       = data.obras || [];
  const obraAtual   = obraIdFixo || obraSel || obras[0]?.id || "";
  useSyncedWorkObra(obraAtual,setObraSel,{allowedIds:obras.map(o=>o.id),fixed:obraIdFixo});

  // ── Reposicao automatica por estoque minimo ─────────────────────
  // O minimo deixou de ser cosmetico: tudo que esta abaixo dele em qualquer
  // obra vira solicitacao de compra pre-preenchida com um toque.
  const abaixoMin = useMemo(() => materiaisAbaixoMinimo(data),
    [data.movEstoque, data.materiais, data.obras]);
  // Onda 5 do raio-X (item 3/3, 26/08/2026): gerava as solicitações direto
  // via update(), fora do padrão de comando que o resto de Compras já usa
  // (PURCHASE_REQUEST_COMMAND.PURCHASE_REQUEST_SAVED). Agora despacha um
  // comando por obra, sequencialmente, cada um com sua própria validação
  // e numeração recalculada contra o estado mais fresco do servidor.
  const gerarReposicao = async () => {
    if (!abaixoMin.length) return;
    if (!dispatchCommand) { showToast("Gerar reposição automática exige conexão com o servidor.", "error"); return; }
    const porObra = {};
    abaixoMin.forEach(l => { (porObra[l.obraId] = porObra[l.obraId] || []).push(l); });
    const nObras = Object.keys(porObra).length;
    if (!window.confirm(`Gerar ${nObras} solicitação(ões) de reposição?\n\n${abaixoMin.length} material(is) abaixo do mínimo em ${contar(nObras,"obra","obras")}. As quantidades já vêm com o déficit calculado — o setor de Compras recebe o alerta na hora.`)) return;
    const hoje = today();
    let geradas = 0;
    for (const [obraId, linhas] of Object.entries(porObra)) {
      const id = uid();
      const request = {
        id, obraId, solicitanteId: currentUser?.id || "", solicitanteNome: currentUser?.nome || "Estoque",
        necessidade: hoje, prioridade: "normal", status: "enviada",
        observacao: "Reposição automática: materiais abaixo do estoque mínimo.",
        analisadoEm: "", analisadoPor: "", pedidoId: "",
        itens: linhas.map(l => ({
          id: uid(), materialId: l.materialId, referenciaId: "", fonteRef: "PRÓPRIO", codigoRef: "",
          descricaoRef: maiusculoOrcamento(l.descricao), unidadeRef: maiusculoOrcamento(l.unidade),
          quantidade: l.deficit, precoRef: 0, dataBaseRef: "", ufRef: "",
          observacao: `Saldo ${l.saldo} / mínimo ${l.minimo}`,
        })),
      };
      const result = await dispatchCommand(atual => ({
        type: OPERATIONAL_COMMAND.PURCHASE_REQUEST_SAVED,
        idempotencyKey: `reposicao-${id}-${uid()}`, expectedVersion: 0,
        actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
        payload: { request: { ...request, numero: `SC-${String((atual.solicitacoesCompra || []).length + 1).padStart(4, "0")}` } },
      }));
      if (result?.ok) geradas++;
      else showToast?.(result?.reason || `Não foi possível gerar a solicitação de reposição da obra selecionada.`, "error");
    }
    if (geradas) {
      await update({ ...data, changeLog: [...(data.changeLog || []), { id: uid(), date: today(), type: "reposicao_estoque",
        message: `Reposição automática: ${geradas} solicitação(ões) gerada(s) com ${abaixoMin.length} material(is) abaixo do mínimo` }] });
      showToast(`${geradas} solicitação(ões) de reposição enviada(s) ao setor de Compras.`);
    }
  };

  const matPorId = useCallback(
    (id) => materiais.find(m => m.id === id),
    [materiais]
  );

  //  Saldo da obra selecionada
  // Linhas da obra sem a busca: a faixa de indicadores descreve a obra inteira.
  const linhasObra = useMemo(() => materiais
      .map(m => ({
        m,
        saldo: saldoDe(saldos, obraAtual, m.id),
        critico: saldoDe(saldos, obraAtual, m.id) < Number(m.estoqueMin || 0),
      }))
      .filter(l => l.saldo !== 0 || l.critico),   // material nunca usado não polui a lista
    [materiais, saldos, obraAtual]);
  const linhasSaldo = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return linhasObra
      .filter(l => !termo ||
        l.m.descricao.toLowerCase().includes(termo) ||
        String(l.m.codigo).toLowerCase().includes(termo))
      .sort((a, b) => (b.critico ? 1 : 0) - (a.critico ? 1 : 0) ||
                      a.m.descricao.localeCompare(b.m.descricao));
  }, [linhasObra, busca]);

  const criticos = useMemo(
    () => linhasObra.filter(l => l.critico).length,
    [linhasObra]
  );

  const valorEmObra = useMemo(
    () => linhasObra.reduce((s, l) => s + l.saldo * Number(l.m.precoMedio || 0), 0),
    [linhasObra]
  );

  const abc = useMemo(
    () => calcCurvaABC((data.movEstoque||[]).filter(x => !obraAtual || x.obraId === obraAtual), materiais),
    [data.movEstoque, materiais, obraAtual]
  );

  // Curva ABC por composição/serviço executado (consumo agrupado por servicoId).
  const [abcModo, setAbcModo] = useState("insumo");   // insumo | composicao
  const abcServicos = useMemo(
    () => calcCurvaABCServicos((data.movEstoque||[]).filter(x => !obraAtual || x.obraId === obraAtual), data.composicoes),
    [data.movEstoque, data.composicoes, obraAtual]
  );

  const movs = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (data.movEstoque||[])
      .filter(x => !["cancelado","cancelada","estornado","estornada"].includes(String(x.status||"").toLowerCase()))
      .filter(x => !obraAtual || x.obraId === obraAtual)
      .filter(x => !termo || (matPorId(x.materialId)?.descricao || "").toLowerCase().includes(termo))
      .sort((a,b) => (b.data||"").localeCompare(a.data||""))
      .slice(0, 120);
  }, [data.movEstoque, obraAtual, busca, matPorId]);

  //  Material
  const salvarMaterial = async (form) => {
    if (!form.descricao.trim()) { showToast("Descreva o material.", "error"); return; }
    const p = {
      id: form.id || uid(),
      codigo: form.id?form.codigo:proximoCodigoArcd(data),
      descricao: form.descricao.trim(),
      unidade: form.unidade || "un",
      categoria: form.categoria || "outros",
      estoqueMin: Number(form.estoqueMin || 0),
      precoMedio: Number(form.precoMedio || 0),
      ativo: true,
    };
    if(!dispatchCommand){const result=await update({
      ...data,
      materiais: form.id
        ? (data.materiais||[]).map(m => m.id === form.id ? p : m)
        : [...(data.materiais||[]), p],
    });if(result?.ok===false){showToast(result.reason||"O insumo não foi confirmado pelo servidor.","error");return;}}
    else {const result=await dispatchCommand(atual=>{const vigente=(atual.materiais||[]).find(m=>m.id===p.id);return {type:OPERATIONAL_COMMAND.MATERIAL_SAVED,idempotencyKey:`insumo-${p.id}-${uid()}`,expectedVersion:Number(vigente?.version||0),actorId:currentUser?.id||"",actorName:currentUser?.nome||"",payload:{material:p}};});if(!result?.ok){showToast(result?.reason||"O insumo não foi confirmado pelo servidor.","error");return;}}
    setMatModal(null);
    showToast(form.id ? "Insumo atualizado." : "Insumo cadastrado.");
  };

  //  Movimento avulso
  const salvarMov = async (form) => {
    if (!form.materialId)      { showToast("Selecione o material.", "error"); return; }
    if (!form.obraId)          { showToast("Selecione a obra.", "error"); return; }
    if (Number(form.qtd) <= 0) { showToast("A quantidade precisa ser maior que zero.", "error"); return; }
    if (!dispatchCommand)      { showToast("Registrar um movimento de estoque exige conexão com o servidor.", "error"); return; }

    // Saída não pode deixar saldo negativo - estoque negativo é sintoma de
    // lançamento errado, e uma vez negativo contamina todos os relatórios.
    // (o servidor confere de novo contra o saldo mais recente antes de aceitar.)
    const sinal = SINAL_MOV[form.tipo] ?? 0;
    if (sinal < 0) {
      const disp = saldoDe(saldos, form.obraId, form.materialId);
      if (Number(form.qtd) > disp + 0.0001) {
        showToast(`Saldo insuficiente: há ${disp.toFixed(2)} disponível.`, "error");
        return;
      }
    }

    const result = await dispatchCommand({
      type: STOCK_COMMAND.MATERIAL_MOVEMENT_RECORDED,
      idempotencyKey: `movimento-${uid()}`,
      actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
      payload: { movement: {
        id: uid(), obraId: form.obraId, materialId: form.materialId, tipo: form.tipo,
        qtd: Number(form.qtd), valorUnit: Number(form.valorUnit || 0),
        data: form.data || today(),
        descricao: form.descricao || "", etapa: form.etapa || "",
        tarefaId: form.tipo === "consumo" ? form.tarefaId || "" : "",
      } },
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível registrar o movimento.", "error"); return; }
    setMovModal(null);
    showToast("Movimento registrado.");
  };

  const excluirMov = async (id) => {
    const motivo=window.prompt("Motivo do estorno do movimento de estoque:");
    if(!String(motivo||"").trim())return;
    if(!dispatchCommand){showToast("Estornar um movimento de estoque exige conexão com o servidor.","error");return;}
    const result=await dispatchCommand({
      type: STOCK_COMMAND.MATERIAL_MOVEMENT_REVERSED,
      idempotencyKey: `estorno-mov-${id}-${uid()}`,
      actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
      payload: { movementId: id, reason: String(motivo).trim() },
    });
    if(!result?.ok){showToast(result?.reason||"Não foi possível estornar o movimento.","error");return;}
    showToast("Movimento estornado e preservado para auditoria. O saldo foi recalculado; se a entrada veio de um pedido, o recebimento dele foi reaberto.");
  };

  //  Transferência entre obras (E1.1)
  const emTransito = useMemo(() => transferenciasEmTransito(data.movEstoque, obraAtual), [data.movEstoque, obraAtual]);
  const enviarTransferencia = async (form) => {
    if (!form.obraOrigemId || !form.obraDestinoId) { showToast("Selecione a obra de origem e a de destino.", "error"); return; }
    if (form.obraOrigemId === form.obraDestinoId) { showToast("Escolha uma obra de destino diferente da origem.", "error"); return; }
    if (!form.materialId) { showToast("Selecione o material.", "error"); return; }
    const qtd = Number(form.qtd);
    if (!(qtd > 0)) { showToast("A quantidade precisa ser maior que zero.", "error"); return; }
    const disp = saldoDe(saldos, form.obraOrigemId, form.materialId);
    if (qtd > disp + 0.0001) { showToast(`Saldo insuficiente: há ${disp.toFixed(2)} disponível na origem.`, "error"); return; }
    if (!dispatchCommand) { showToast("Transferir material exige conexão com o servidor.", "error"); return; }
    const id = uid();
    const result = await dispatchCommand({
      type: STOCK_COMMAND.TRANSFER_SENT,
      idempotencyKey: `transferencia-envio-${id}-${uid()}`,
      actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
      payload: { transfer: { id, obraOrigemId: form.obraOrigemId, obraDestinoId: form.obraDestinoId, materialId: form.materialId,
        qtd, data: form.data || today(), descricao: form.descricao || "" } },
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível registrar a transferência.", "error"); return; }
    setTransfModal(null);
    showToast(`Material enviado para ${nomeObra(form.obraDestinoId)}. Ele fica em trânsito até a obra confirmar a chegada.`);
  };
  const confirmarChegada = async (saida, quando) => {
    if (!dispatchCommand) { showToast("Confirmar a chegada exige conexão com o servidor.", "error"); return; }
    const result = await dispatchCommand({
      type: STOCK_COMMAND.TRANSFER_RECEIVED,
      idempotencyKey: `transferencia-chegada-${saida.id}-${uid()}`,
      actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
      payload: { saidaId: saida.id, entradaId: uid(), data: quando || today() },
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível confirmar a chegada.", "error"); return; }
    setChegadaModal(null);
    showToast("Chegada confirmada. O material entrou no estoque e o custo passou para esta obra.");
  };

  //  Composição
  const salvarComposicao = async (form) => {
    if (!form.nome.trim()) { showToast("Dê um nome ao serviço.", "error"); return; }
    const itens = (form.itens||[]).filter(i => i.materialId && Number(i.coef) > 0)
      .map(i => ({ materialId: i.materialId, coef: Number(i.coef) }));
    if (!itens.length) { showToast("Adicione ao menos um insumo com coeficiente.", "error"); return; }
    if (!dispatchCommand) { showToast("Salvar uma composição exige conexão com o servidor.", "error"); return; }

    const id = form.id || uid();
    const result = await dispatchCommand(atual => {
      const vigente = (atual.composicoes||[]).find(c => c.id === id);
      return {
        type: STOCK_COMMAND.COMPOSITION_SAVED,
        idempotencyKey: `composicao-${id}-${uid()}`,
        expectedVersion: Number(vigente?.version || 0),
        actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
        payload: { composition: {
          id, codigo: form.id ? (form.codigo || proximoCodigoArcd(data)) : proximoCodigoArcd(data),
          nome: form.nome.trim(), unidade: form.unidade || "m2", itens,
        } },
      };
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível salvar a composição.", "error"); return; }
    setCompModal(null);
    showToast(form.id ? "Composição atualizada." : "Composição criada.");
  };

  const excluirComposicao = async (id) => {
    if (!window.confirm("Excluir esta composição?")) return;
    if(!dispatchCommand){showToast("Excluir uma composição exige conexão com o servidor.","error");return;}
    const atual=(data.composicoes||[]).find(c=>c.id===id);
    const result = await dispatchCommand({
      type: STOCK_COMMAND.COMPOSITION_DELETED,
      idempotencyKey: `composicao-exclusao-${id}-${uid()}`,
      expectedVersion: Number(atual?.version || 0),
      actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
      payload: { compositionId: id },
    });
    if(!result?.ok){showToast(result?.reason||"Não foi possível excluir a composição.","error");return;}
    showToast("Composição excluída.");
  };

  //  Executar serviço → baixa automática
  const executarServico = async (compId, obraId, qtdExec, dataExec, etapa, tarefaId) => {
    const comp = (data.composicoes||[]).find(c => c.id === compId);
    if (!comp) { showToast("Composição não encontrada.", "error"); return; }
    if (Number(qtdExec) <= 0) { showToast("Informe a quantidade executada.", "error"); return; }
    if (!obraId) { showToast("Selecione a obra.", "error"); return; }
    if (!dispatchCommand) { showToast("Executar um serviço exige conexão com o servidor.", "error"); return; }

    const baixas = baixarPorComposicao(comp, qtdExec);

    // Confere TODOS antes de baixar QUALQUER um. Baixar metade e travar no
    // meio deixaria o estoque num estado inconsistente. (o servidor confere
    // de novo contra o saldo mais recente antes de aceitar o comando.)
    const faltando = baixas
      .map(b => ({ ...b, disp: saldoDe(saldos, obraId, b.materialId), mat: matPorId(b.materialId) }))
      .filter(b => b.qtd > b.disp + 0.0001);

    if (faltando.length) {
      const lista = faltando
        .map(f => `- ${f.mat?.descricao || "?"}: precisa ${f.qtd}, tem ${f.disp.toFixed(2)}`)
        .join("\n");
      showToast("Saldo insuficiente. Veja o detalhe.", "error");
      window.alert(`Não dá para baixar ${qtdExec} ${comp.unidade} de "${comp.nome}".\n\nFalta:\n${lista}`);
      return;
    }

    const quando = dataExec || today();
    // Valoracao do consumo. Sem precoMedio cadastrado o movimento sairia
    // valendo ZERO - e o servico sumiria da curva ABC como se nao tivesse
    // custado nada. Por isso caimos no ultimo preco efetivamente pago.
    const valorarMaterial = (materialId) => {
      const pm = Number(matPorId(materialId)?.precoMedio || 0);
      if (pm > 0) return pm;
      const h = historicoPreco(data.pedidos, materialId);
      return h.length ? Number(h[0].preco || 0) : 0;
    };
    const entries = baixas.map(b => ({
      id: uid(), materialId: b.materialId, qtd: b.qtd,
      valorUnit: valorarMaterial(b.materialId), data: quando,
      descricao: `${qtdExec} ${comp.unidade} de ${comp.nome}`, etapa: etapa || "",
    }));

    const result = await dispatchCommand({
      type: STOCK_COMMAND.SERVICE_EXECUTION_RECORDED,
      idempotencyKey: `execucao-${comp.id}-${uid()}`,
      actorId: currentUser?.id || "", actorName: currentUser?.nome || "",
      payload: { compositionId: comp.id, obraId, qtdExecutada: Number(qtdExec), entries, tarefaId: tarefaId || "" },
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível executar o serviço.", "error"); return; }
    setSrvModal(false);
    showToast(`${contar(entries.length,"insumo baixado","insumos baixados")} automaticamente.`);
  };

  const nomeObra = (id) => obras.find(o => o.id === id)?.name || "-";
  // Entrada é o movimento mais comum (e o único que cria saldo fora de Compras): o formulário abre nela.
  const novaEntrada = () => setMovModal({tipo:"entrada",obraId:obraAtual,materialId:"",qtd:"",valorUnit:"",data:today(),descricao:"",etapa:""});

  return (
    <div className="stock-workspace" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-box-gap)"}}>
      <PageHeader className="workspace-header" headingLevel={obraIdFixo?2:1} title="Estoque" description="Controle físico dos materiais por obra, com alerta de reposição abaixo do mínimo."
        primaryAction={<Button onClick={novaEntrada}><Plus size={14} aria-hidden="true"/> Registrar movimento</Button>}
        secondaryActions={<><Button variant="secondary" onClick={()=>setTransfModal({obraOrigemId:obraAtual,obraDestinoId:"",materialId:"",qtd:"",data:today(),descricao:""})}><ArrowLeftRight size={14} aria-hidden="true"/> Transferir para outra obra</Button><Button variant="secondary" onClick={()=>setSrvModal(true)} title="Informe o serviço e a quantidade executada: os materiais da composição saem do estoque da obra.">Baixar insumos de um serviço</Button></>}/>


      {obraIdFixo&&<ScopeNote title="Obra do estoque">{nomeObra(obraIdFixo)}</ScopeNote>}
      <div className="stock-overview">
        {!obraIdFixo && <Sel label="Obra" value={obraAtual} onChange={setObraSel} options={obras.map(o=>({v:o.id,l:o.name}))}/>}
        <dl className="stock-summary mrc-kpi-strip mrc-kpi-strip--summary" aria-label="Resumo do estoque">
          <div className="mrc-kpi-strip__item"><dt className="mrc-kpi__label">Itens em estoque</dt><dd className="mrc-kpi__value">{linhasObra.filter(l=>l.saldo>0).length}</dd></div>
          {/* Cor só para desvio: zero fica neutro; acima de zero, vermelho com a palavra "repor". */}
          <div className="mrc-kpi-strip__item" data-tone={criticos?"danger":undefined}><dt className="mrc-kpi__label">Abaixo do mínimo</dt><dd className="mrc-kpi__value">{criticos}</dd><dd className="mrc-kpi__detail">{criticos?contar(criticos,"item a repor","itens a repor"):"Nada a repor"}</dd></div>
          <div className="mrc-kpi-strip__item"><dt className="mrc-kpi__label">Valor na obra</dt><dd className="mrc-kpi__value">{fmt(valorEmObra)}</dd></div>
        </dl>
      </div>

      {/* Reposicao automatica: o minimo deixou de ser cosmetico */}
      {abaixoMin.length>0&&(
        <div style={{background:`${C.orange}0C`,border:`1.5px solid ${C.orange}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.orange}}>
            {contar(abaixoMin.length,"material abaixo do estoque mínimo","materiais abaixo do estoque mínimo")}
          </p>
          <div style={{marginTop:"var(--arcd-space-1)",maxHeight:96,overflow:"auto"}}>
            {abaixoMin.slice(0,8).map((l,ix)=>(
              <p key={ix} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                <b style={{color:"var(--arcd-text-primary)"}}>{l.obraNome}</b> · {l.descricao} — saldo {l.saldo.toLocaleString("pt-BR")} de {l.minimo.toLocaleString("pt-BR")} {l.unidade}
                <b style={{color:C.orange}}> · repor {l.deficit.toLocaleString("pt-BR")}</b>
              </p>
            ))}
            {abaixoMin.length>8&&<p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-half)"}}>Mais {contar(abaixoMin.length-8,"item","itens")}</p>}
          </div>
          <div style={{marginTop:"var(--arcd-space-2)"}}>
            <Btn size="sm" v="secondary" onClick={gerarReposicao} full>
              <Ic n="cart"/> Gerar solicitação de reposição
            </Btn>
          </div>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-1)",lineHeight:1.4}}>
            {obraIdFixo ? "A solicitação é desta obra." : "A reposição inclui todas as obras da lista acima."} Compras recebe uma solicitação por obra.
          </p>
        </div>
      )}

      {emTransito.length>0&&(
        <section className="stock-transit" aria-label="Transferências em trânsito">
          <h3>{emTransito.length === 1 ? "1 transferência em trânsito" : `${emTransito.length} transferências em trânsito`}</h3>
          <ul>{emTransito.map(t => {
            const m = matPorId(t.materialId), chega = t.obraDestinoId === obraAtual;
            return <li key={t.id}>
              <div><b>{t.qtd.toLocaleString("pt-BR")} {m?.unidade || ""} · {m?.descricao || "Material"}</b>
                <small>{nomeObra(t.obraId)} → {nomeObra(t.obraDestinoId)} · enviado em {fmtDate(t.data)} · {fmt(Number(t.qtd||0)*Number(t.valorUnit||0))}</small></div>
              {chega
                ? <Btn size="sm" onClick={()=>setChegadaModal(t)} ariaLabel={`Confirmar chegada de ${m?.descricao || "material"} vindo de ${nomeObra(t.obraId)}`}><Ic n="check"/> Confirmar chegada</Btn>
                : <Btn size="sm" v="secondary" onClick={()=>excluirMov(t.id)} ariaLabel={`Cancelar envio de ${m?.descricao || "material"} para ${nomeObra(t.obraDestinoId)}`}>Cancelar envio</Btn>}
            </li>;
          })}</ul>
        </section>
      )}

      <WorkspaceNavigation label="Áreas do estoque" active={aba} onChange={setAba}
        items={[{id:"saldo",label:"Saldo"},{id:"movs",label:"Movimentos"}]}
        tools={[{id:"materiais",label:"Insumos"},{id:"comp",label:"Composições"},{id:"abc",label:"Curva ABC"}]} toolsLabel="Cadastros e análises"/>
      <Inp label="Buscar insumo" value={busca} onChange={setBusca} placeholder="Nome ou código do insumo..."/>

      {/*  SALDO  */}
      {aba === "saldo" && (
        linhasSaldo.length === 0
          ? <EmptyState headingLevel={obraIdFixo?3:2} title={busca.trim()?`Nenhum insumo com saldo para “${busca.trim()}”`:"Nenhum material com saldo nesta obra"}
              description={busca.trim()?"Apague a busca para ver todo o saldo da obra.":"O saldo nasce do recebimento de um pedido em Compras ou de um movimento do tipo Entrada."}
              action={busca.trim()?<Button variant="secondary" onClick={()=>setBusca("")}>Limpar busca</Button>:<Button variant="secondary" onClick={novaEntrada}>Registrar entrada</Button>}/>
          : linhasSaldo.map(({m, saldo, critico}) => (
            <div key={m.id} className="stock-balance-row" style={{
              background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid ${critico ? "var(--arcd-danger-border)" : "var(--arcd-border-default)"}`,
              borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-2) var(--arcd-space-3)",
            }}>
              <div className="fluid-grid" style={{display:"grid",gridTemplateColumns:"1fr auto",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                <div style={{minWidth:0}}>
                  <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{m.descricao}</p>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                    {m.codigo && `${m.codigo}  `}mín. {m.estoqueMin} {m.unidade}
                    {Number(m.precoMedio)>0 && `  ${fmt(m.precoMedio)}/${m.unidade}`}
                  </p>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <p style={{fontFamily:"var(--arcd-font-sans)",fontSize:"var(--arcd-type-card-title)",fontWeight:600,
                             color: critico ? "var(--arcd-danger-text)" : "var(--arcd-text-primary)", whiteSpace:"nowrap"}}>
                    {saldo.toLocaleString("pt-BR",{maximumFractionDigits:2})} <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{m.unidade}</span>
                  </p>
                  {critico && (
                    <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-danger-text)",marginTop:"var(--arcd-space-half)"}}>Repor</p>
                  )}
                </div>
              </div>
            </div>
          ))
      )}

      {/*  MOVIMENTOS  */}
      {aba === "movs" && (
        movs.length === 0
          ? <EmptyState headingLevel={obraIdFixo?3:2} title={busca.trim()?`Nenhum movimento para “${busca.trim()}”`:"Nenhum movimento nesta obra"}
              description={busca.trim()?"Apague a busca para ver todos os movimentos da obra.":"Entradas, consumos, perdas e transferências aparecem aqui, do mais recente para o mais antigo."}
              action={busca.trim()&&<Button variant="secondary" onClick={()=>setBusca("")}>Limpar busca</Button>}/>
          : movs.map(x => {
            const t = TIPOS_MOV.find(t => t.v === x.tipo) || TIPOS_MOV[0];
            const m = matPorId(x.materialId);
            const pedido=podeAbrirPedido&&x.pedidoId&&(data.pedidos||[]).find(item=>item.id===x.pedidoId&&item.obraId===x.obraId&&!item.deletedAt);
            return (
              <div key={x.id} style={{
                background:"var(--arcd-surface-card)", border:`var(--arcd-border-width) solid var(--arcd-border-default)`,
                borderLeft:`var(--arcd-border-width) solid ${t.cor}`, borderRadius:"var(--arcd-radius-control)", padding:"var(--arcd-space-2) var(--arcd-space-3)",
              }}>
                <div className="fluid-grid" style={{display:"grid",gridTemplateColumns:"1fr auto",gap:"var(--arcd-space-2)"}}>
                  <div style={{minWidth:0}}>
                    <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{m?.descricao || "-"}</p>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                      {t.l}{x.tipo === "transferencia_saida" ? ` · para ${nomeObra(x.obraDestinoId)}` : x.tipo === "transferencia_entrada" ? ` · de ${nomeObra(x.obraOrigemId)}` : ""}  {fmtDate(x.data)}
                      {x.servicoId && "  baixa automática"}
                    </p>
                    {x.descricao && (
                      <p className="brk" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-half)"}}>{x.descricao}</p>
                    )}
                    {pedido&&<Button size="sm" variant="quiet" onClick={()=>navigate("cmp",{obraId:pedido.obraId},{action:"open-order",record:{pedidoId:pedido.id,origin:"estoque"}})}>
                      {pedido.numero?`Abrir pedido ${pedido.numero}`:"Abrir pedido de origem"}
                    </Button>}
                  </div>
                  <div style={{textAlign:"right",flexShrink:0}}>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:t.cor,whiteSpace:"nowrap"}}>
                      {t.sinal > 0 ? "+" : ""} {x.qtd} {m?.unidade}
                    </p>
                    <button onClick={()=>excluirMov(x.id)} style={{
                      background:"transparent",border:0,color:"var(--arcd-text-secondary)",fontSize:"var(--arcd-type-control)",
                      cursor:"pointer",marginTop:"var(--arcd-space-half)",textDecoration:"underline",
                    }}>excluir</button>
                  </div>
                </div>
              </div>
            );
          })
      )}

      {/*  INSUMOS  */}
      {aba === "materiais" && (<>
        <Btn v="secondary" onClick={()=>setMatModal({id:"",codigo:proximoCodigoArcd(data),descricao:"",unidade:"un",
          categoria:"estrutural",estoqueMin:"",precoMedio:""})} full>
          <Ic n="plus"/> Novo insumo
        </Btn>
        {materiais
          .filter(m => !busca.trim() || m.descricao.toLowerCase().includes(busca.toLowerCase()))
          .map(m => (
          <div key={m.id} onClick={()=>setMatModal({...m, estoqueMin:String(m.estoqueMin), precoMedio:String(m.precoMedio)})}
            style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",
                    padding:"var(--arcd-space-2) var(--arcd-space-3)",cursor:"pointer"}}>
            <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{m.descricao}</p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
              {m.codigo && `${m.codigo}  `}{m.unidade}  mín. {m.estoqueMin}
              {Number(m.precoMedio)>0 && `  ${fmt(m.precoMedio)}`}
            </p>
          </div>
        ))}
      </>)}

      {/*  COMPOSIÇÕES  */}
      {aba === "comp" && (<>
        <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            Cadastre <strong style={{color:"var(--arcd-text-primary)"}}>uma vez</strong> quanto cada serviço consome por unidade.
            Depois é só informar quanto foi executado - o estoque baixa sozinho.
            <br/><br/>
            A base SINAPI que importamos traz <em>preços</em>, não os coeficientes de composição.
            Por isso estes números vêm de você.
          </p>
        </div>
        <Btn v="secondary" onClick={()=>setCompModal({id:"",codigo:proximoCodigoArcd(data),nome:"",unidade:"m2",itens:[{materialId:"",coef:""}]})} full>
          <Ic n="plus"/> Nova composição
        </Btn>
        {(data.composicoes||[]).map(c => (
          <div key={c.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"flex-start"}}>
              <div style={{minWidth:0,flex:1}}>
                <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{c.codigo} · {c.nome}</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:1}}>por 1 {c.unidade}</p>
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-1)",flexShrink:0}}>
                <Btn size="sm" v="secondary" onClick={()=>setCompModal({...c, itens: c.itens.map(i=>({...i,coef:String(i.coef)}))})}></Btn>
                <Btn size="sm" v="destructive" onClick={()=>excluirComposicao(c.id)}>x</Btn>
              </div>
            </div>
            <div style={{marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
              {c.itens.map((i,k) => {
                const m = matPorId(i.materialId);
                return (
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                    <span className="brk">{m?.descricao || "-"}</span>
                    <span style={{fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap",marginLeft:"var(--arcd-space-2)"}}>
                      {i.coef} {m?.unidade}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </>)}

      {/*  CURVA ABC  */}
      {aba === "abc" && (()=>{
        const lista = abcModo==="composicao" ? abcServicos : abc;
        return (<>
          {/* O consumo de estoque só registra INSUMO. O serviço é remontado
              agrupando os consumos pelo servicoId que eles carregam. */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"var(--arcd-space-1)"}}>
            {[["insumo","Por insumo"],["composicao","Por composição"]].map(([v,l])=>(
              <button key={v} onClick={()=>setAbcModo(v)} style={{
                padding:"var(--arcd-space-2) var(--arcd-space-1)",borderRadius:"var(--arcd-radius-control)",cursor:"pointer",
                border:`2px solid ${abcModo===v?C.yellow:C.border}`,
                background:abcModo===v?`${C.yellow}12`:"transparent",
                color:abcModo===v?"var(--arcd-text-primary)":"var(--arcd-text-secondary)",
                fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-control)",
              }}>{l}</button>
            ))}
          </div>

          <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5}}>
              <strong style={{color:"var(--arcd-text-primary)"}}>A</strong> = os poucos que valem 80% do gasto - controle rigoroso.
              <strong style={{color:"var(--arcd-text-primary)"}}> B</strong> = 15%. <strong style={{color:"var(--arcd-text-primary)"}}>C</strong> = os muitos que
              valem 5% - não vale a pena vigiar.
            </p>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",lineHeight:1.5,marginTop:"var(--arcd-space-1)"}}>
              {abcModo==="composicao"
                ? "Serviços executados, com o material que cada um consumiu. Executar um serviço baixa os insumos da composição - aqui eles voltam a ser somados sob o serviço que os consumiu."
                : "Insumos consumidos na obra. Um serviço não aparece aqui: ele se dissolve nos insumos que baixou. Para vê-lo inteiro, use Por composição."}
            </p>
          </div>

          {lista.length===0
            ? <p style={{fontSize:"var(--arcd-type-body)",color:"var(--arcd-text-secondary)",textAlign:"center",padding:"var(--arcd-space-5)",lineHeight:1.6}}>
                {abcModo==="composicao"
                  ? <>Nenhum serviço executado ainda.<br/>Use <strong>Executar serviço</strong> para baixar uma composição - ela passa a aparecer aqui.</>
                  : "Sem consumo registrado ainda."}
              </p>
            : lista.map(x => {
              const cor = x.classe === "A" ? C.red : x.classe === "B" ? C.orange : C.muted;
              return (
                <div key={x.id} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,
                                        borderLeft:`var(--arcd-border-width) solid ${cor}`,borderRadius:"var(--arcd-radius-control)",padding:"var(--arcd-space-2) var(--arcd-space-3)"}}>
                  <div className="fluid-grid" style={{display:"grid",gridTemplateColumns:"auto 1fr auto",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                    <span style={{width:22,height:22,borderRadius:"var(--arcd-radius-control)",background:`${cor}18`,color:cor,
                                  display:"flex",alignItems:"center",justifyContent:"center",
                                  fontWeight:600,fontSize:"var(--arcd-type-label)",flexShrink:0}}>{x.classe}</span>
                    <div style={{minWidth:0}}>
                      <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:x.avulso?"var(--arcd-text-secondary)":"var(--arcd-text-primary)"}}>{x.nome}</p>
                      {abcModo==="composicao"&&!x.avulso&&x.execucoes>0&&(
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>{x.execucoes} execução(ões)</p>
                      )}
                    </div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap"}}>{fmt(x.valor)}</p>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{x.pctAcum.toFixed(0)}% acum.</p>
                    </div>
                  </div>
                </div>
              );
            })}
        </>);
      })()}

      <details className="workspace-disclosure stock-accounting-note">
        <summary>Como o estoque entra no resultado da obra (DRE)</summary>
      <div>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",lineHeight:1.55}}>
          <strong>Controle físico.</strong> O custo do material já entra no <Termo dica={DICA_DRE}>DRE</Termo>
          pela Conciliação, no momento da compra. O estoque não lança nada de novo - se lançasse,
          o mesmo material contaria duas vezes. A única exceção é a transferência entre obras: quando a obra
          de destino confirma a chegada, o valor (quantidade × custo médio) sai da DRE da origem e entra na do destino.
        </p>
      </div>
      </details>

      {/*  MODAIS  */}
      {matModal   && <ModalMaterial    form={matModal}  setForm={setMatModal}  onSave={salvarMaterial}
                                 unidades={data.unidades||[]}/>}
      {movModal   && <ModalMovimento   form={movModal}  setForm={setMovModal}  onSave={salvarMov}
                                       obras={obras} materiais={materiais} data={data}/>}
      {transfModal && <ModalTransferencia form={transfModal} setForm={setTransfModal} onSave={enviarTransferencia}
                                       obras={obras} materiais={materiais} saldos={saldos} movEstoque={data.movEstoque}/>}
      {chegadaModal && <ModalChegadaTransferencia saida={chegadaModal} onClose={()=>setChegadaModal(null)}
                                       onConfirm={confirmarChegada} nomeObra={nomeObra} material={matPorId(chegadaModal.materialId)}/>}
      {compModal  && <ModalComposicao  form={compModal} setForm={setCompModal} onSave={salvarComposicao}
                                       materiais={materiais} unidades={data.unidades||[]}/>}
      {srvModal   && <ModalExecutar    onClose={()=>setSrvModal(false)} onRun={executarServico}
                                       composicoes={data.composicoes||[]} obras={obras}
                                       obraAtual={obraAtual} materiais={materiais} saldos={saldos}
                                       nomeObra={nomeObra} data={data}/>}
    </div>
  );
}
