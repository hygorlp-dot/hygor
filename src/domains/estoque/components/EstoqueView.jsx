import { contar, DICA_DRE } from "../../../design-system/copy.js";
import { ArrowLeftRight, Plus } from "lucide-react";
import { confirmar, pedirMotivo } from "../../../design-system/confirmacao.js";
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
import { useCallback, useMemo, useRef, useState } from "react";
import { chaveDaTentativa, tentativasAnteriores } from "../../../lib/tentativa.js";
import { useSyncedWorkObra } from "../../../features/workflow/work-context.js";
import { useWorkflow } from "../../../features/workflow/WorkflowNavigation.jsx";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import { podeAcessarAba } from "../../administracao/abas-acesso.js";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { useEnvioUnico } from "../../../hooks/useEnvioUnico.js";
import { Btn, Ic, Inp, Modal, Sel } from "../../../legacy/ui.jsx";
import { ModalComposicao, ModalMaterial } from "../LegacyEditors.jsx";
import { fmt, fmtDate, maiusculoOrcamento, proximoCodigoArcd, today, uid } from "../../../legacy/format.js";
import { historicoPreco } from "../../compras/calculations";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands";
import { TIPOS_MOV, TIPOS_MOV_AVULSO, SINAL_MOV, calcSaldos, custoMedioPonderado, saldoDe, baixarPorComposicao, calcCurvaABC, calcCurvaABCServicos, materiaisAbaixoMinimo, transferenciasEmTransito } from "../calculations";
import { STOCK_COMMAND } from "../commands";
import { PageHeader } from "../../../design-system/patterns/PageHeader.jsx";
import { ScopeNote } from "../../../design-system/patterns/ScopeNote.jsx";
import { WorkScopeNote } from "../../../design-system/patterns/WorkScopeNote.jsx";
import { Badge } from "../../../design-system/primitives/Badge.jsx";
import { Button } from "../../../design-system/primitives/Button.jsx";
import { FilterBar } from "../../../design-system/patterns/FilterBar.jsx";
import { RecordAction } from "../../../design-system/primitives/RecordAction.jsx";
import { RecordMore } from "../../../design-system/primitives/RecordMore.jsx";
import { RecordListPagination } from "../../../design-system/data/RecordListPagination.jsx";
import { useRecordPage } from "../../../design-system/data/useRecordPage.js";
import { TaskDisclosure } from "../../../design-system/patterns/TaskDisclosure.jsx";
import { WorkspaceNavigation } from "../../../design-system/patterns/WorkspaceNavigation.jsx";
import { Alert } from "../../../components/ui/alert.jsx";

const num = v => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits:4 });
const caixa = { background:"var(--arcd-surface-card)", border:"var(--arcd-border-width) solid var(--arcd-border-default)", borderRadius:"var(--arcd-box-radius)", padding:"var(--arcd-space-2) var(--arcd-space-3)" };
// Só na exibição: o cadastro e os documentos continuam com a sigla gravada.
const unidade = (u, qtd = 1) => ({ KG:"kg", SC:Number(qtd)===1?"saco":"sacos" })[u] || u;
const dadosInsumo = m => [m.codigo, `Mínimo ${num(m.estoqueMin)} ${unidade(m.unidade, m.estoqueMin)}`, Number(m.precoMedio)>0 && `${fmt(m.precoMedio)}/${unidade(m.unidade)}`].filter(Boolean).join(" · ");
// O envio anterior desta janela já entrou no saldo: quem confirma ou recusa o reenvio é o servidor.
const jaGravado = (data, id) => (data.movEstoque || []).some(x => x.id === id);
// Mostra os erros nos campos do formulário aberto e leva o foco ao primeiro.
const apontarErros = (setForm, erros) => {
  if (!Object.values(erros).some(Boolean)) return false;
  setForm(f => ({ ...f, erros }));
  requestAnimationFrame(() => document.querySelector('[role="dialog"] [aria-invalid="true"]')?.focus());
  return true;
};

// Tarefa do cronograma onde o material foi aplicado: primeiro as em
// andamento na semana. Obrigatória quando a obra tem cronograma.
function CampoTarefa({ data, obraId, dataRef, value, onChange, error }) {
  if (!obraId || !exigeTarefaNoConsumo(data, obraId)) return null;
  const tarefas = tarefasParaConsumo(data, obraId, dataRef);
  return <Sel label="Tarefa onde foi usado *" value={value || ""} onChange={onChange} error={error}
    options={[{ v:"", l:"Selecione a tarefa..." }, ...tarefas.map(t => ({ v:t.id, l:`${t.emAndamento ? "" : "(fora da semana) "}${t.nome}` }))]}/>;
}

function ModalMovimento({ form, setForm, onSave, obras, materiais, saldos, data, busy }) {
  const obra = obras.find(o => o.id === form.obraId)?.name;
  const { formGrid } = useBreakpoint();
  const F = k => v => setForm(f => ({ ...f, [k]: v, erros: undefined }));
  return (
    <Modal title={obra ? `Movimento de estoque · ${obra}` : "Movimento de estoque"} onClose={()=>setForm(null)} wide>
      <div style={{display:"grid",gridTemplateColumns:formGrid(2),gap:"var(--arcd-space-3)"}}>
        <Sel label="Tipo *" value={form.tipo} onChange={F("tipo")}
             options={TIPOS_MOV_AVULSO.map(t=>({v:t.v,l:t.l}))}/>
        <Sel label="Obra *" value={form.obraId} onChange={v=>setForm(f=>({...f,obraId:v,tarefaId:"",erros:undefined}))} error={form.erros?.obraId}
             options={[{v:"",l:"Selecione..."}, ...obras.map(o=>({v:o.id,l:o.name}))]}/>
        <Sel label="Material *" value={form.materialId} onChange={F("materialId")} error={form.erros?.materialId}
             options={[{v:"",l:"Selecione..."}, ...materiais.map(m=>({v:m.id,l:`${m.descricao} · ${form.obraId?`saldo ${num(saldoDe(saldos,form.obraId,m.id))} `:""}${m.unidade}`}))]}/>
        <Inp label="Quantidade *" type="number" value={form.qtd} onChange={F("qtd")} placeholder="0" error={form.erros?.qtd}/>
        <Inp label="Valor unitário (R$)" type="number" value={form.valorUnit} onChange={F("valorUnit")}
             placeholder="0,00"/>
        <Inp label="Data" type="date" value={form.data} onChange={F("data")}/>
        {form.tipo === "consumo" && <div style={{gridColumn:"1/-1"}}>
          <CampoTarefa data={data} obraId={form.obraId} dataRef={form.data} value={form.tarefaId} onChange={F("tarefaId")} error={form.erros?.tarefaId}/>
        </div>}
        <div style={{gridColumn:"1/-1"}}>
          <Inp label="Observação" value={form.descricao} onChange={F("descricao")}
               placeholder="NF 1234, fornecedor..."/>
        </div>
        <div style={{gridColumn:"1/-1",display:"flex",gap:"var(--arcd-space-2)"}}>
          <Btn v="secondary" onClick={()=>setForm(null)} full>Cancelar</Btn>
          <Btn onClick={()=>onSave(form)} loading={busy&&"Registrando…"} full><Ic n="check"/> Registrar</Btn>
        </div>
      </div>
    </Modal>
  );
}


// Executar serviço: mostra EXATAMENTE o que vai sair, e se falta saldo,
// antes de confirmar. Baixa automática sem prévia é como assinar em branco.
function ModalExecutar({ onClose, onRun, onCriar, composicoes, obras, obraAtual, materiais, saldos, data, busy }) {
  const { formGrid } = useBreakpoint();
  const [compId, setCompId] = useState(composicoes[0]?.id || "");
  const [obraId, setObraId] = useState(obraAtual);
  const [qtd,    setQtd]    = useState("");
  const [quando, setQuando] = useState(today());
  const [etapa,  setEtapa]  = useState("");
  const [tarefaId, setTarefaId] = useState("");
  const [rascunhoId] = useState(uid);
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

  const temFalta = previa.some(p => p.falta) && !jaGravado(data, `${rascunhoId}-0`);

  return (
    <Modal title="Baixar materiais de um serviço" onClose={onClose} wide>
      <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
        {composicoes.length === 0 ? (
          <EmptyState headingLevel={3} title="Nenhuma composição cadastrada" description="A composição diz quanto cada unidade do serviço consome: por exemplo, tijolo, cimento e areia por m² de alvenaria. Depois, informe aqui só o quanto executou."
            action={<Button onClick={onCriar}>Criar composição</Button>}/>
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
                    {num(p.qtd)} {p.mat?.unidade}
                    <span style={{fontWeight:400,fontSize:"var(--arcd-type-label)"}}>
                      {" "}(tem {num(p.disp)})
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
            <Btn onClick={()=>onRun(compId, obraId, qtd, quando, etapa, tarefaId, rascunhoId)} full loading={busy&&"Baixando…"}
                 disabled={temFalta || !Number(qtd) || faltaTarefa}
                 disabledReason={temFalta ? "Falta saldo de um ou mais materiais." : faltaTarefa ? "Escolha a tarefa onde o serviço foi executado." : "Informe quanto executou."}>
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
function ModalTransferencia({ form, setForm, onSave, obras, materiais, saldos, movEstoque, busy }) {
  const { formGrid } = useBreakpoint();
  const F = k => v => setForm(f => ({ ...f, [k]: v, erros: undefined }));
  const comSaldo = materiais.filter(m => saldoDe(saldos, form.obraOrigemId, m.id) > 0);
  const material = materiais.find(m => m.id === form.materialId);
  const disponivel = saldoDe(saldos, form.obraOrigemId, form.materialId);
  const custo = custoMedioPonderado(movEstoque, form.materialId) ?? Number(material?.precoMedio || 0);
  const qtd = Number(form.qtd || 0);
  return (
    <Modal title="Transferir material para outra obra" onClose={()=>setForm(null)} wide>
      <div className="stock-transfer-form" data-columns={formGrid(2)==="1fr"?1:2}>
        <Sel label="Obra de origem *" value={form.obraOrigemId} error={form.erros?.obraOrigemId} onChange={v=>setForm(f=>({...f,obraOrigemId:v,materialId:"",erros:undefined}))}
             options={[{v:"",l:"Selecione..."}, ...obras.map(o=>({v:o.id,l:o.name}))]}/>
        <Sel label="Obra de destino *" value={form.obraDestinoId} onChange={F("obraDestinoId")} error={form.erros?.obraDestinoId}
             options={[{v:"",l:"Selecione..."}, ...obras.filter(o=>o.id!==form.obraOrigemId).map(o=>({v:o.id,l:o.name}))]}/>
        <Sel label="Material *" value={form.materialId} onChange={F("materialId")} error={form.erros?.materialId}
             options={[{v:"",l:comSaldo.length?"Selecione...":"Sem material com saldo nesta obra"}, ...comSaldo.map(m=>({v:m.id,l:`${m.descricao} · ${saldoDe(saldos, form.obraOrigemId, m.id).toLocaleString("pt-BR")} ${m.unidade}`}))]}/>
        <Inp label={`Quantidade *${material ? ` (${material.unidade})` : ""}`} type="number" value={form.qtd} onChange={F("qtd")} placeholder="0" error={form.erros?.qtd}/>
        <Inp label="Data do envio" type="date" value={form.data} onChange={F("data")}/>
        <Inp label="Observação" value={form.descricao} onChange={F("descricao")} placeholder="Motivo, caminhão, responsável..."/>
        {material && <p className="stock-transfer-summary" role="status" data-tone={qtd>disponivel?"danger":undefined}>
          {qtd>disponivel
            ? `Saldo insuficiente: há ${disponivel.toLocaleString("pt-BR")} ${material.unidade} na origem.`
            : `Custo médio ${fmt(custo)}/${material.unidade}${qtd>0?` · ${fmt(qtd*custo)} saem da obra de origem e entram na de destino quando a chegada for confirmada`:""}.`}
        </p>}
        <div className="stock-transfer-actions">
          <Btn v="secondary" onClick={()=>setForm(null)} full>Cancelar</Btn>
          <Btn onClick={()=>onSave(form)} loading={busy&&"Enviando…"} full><Ic n="check"/> Enviar</Btn>
        </div>
      </div>
    </Modal>
  );
}

function ModalChegadaTransferencia({ saida, onClose, onConfirm, nomeObra, material, busy }) {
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
          <Btn onClick={()=>onConfirm(saida, quando)} loading={busy&&"Confirmando…"} full><Ic n="check"/> Chegou</Btn>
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
  const [ordem, setOrdem] = useWorkspaceState("est","sort","critico",obraIdFixo);
  const [soCriticos, setSoCriticos] = useWorkspaceState("est","critical",false,obraIdFixo);
  const podeAbrirPedido=!!navigate&&podeAcessarAba(currentUser,"cmp");
  // Quem registra cada comando do estoque.
  const ator = { actorId: currentUser?.id || "", actorName: currentUser?.nome || "" };

  const [enviando, enviar] = useEnvioUnico();
  // O id nasce ao abrir a janela: reenvio igual repete a chave; reenvio corrigido repete só o id e o servidor recusa.
  const tentativa = useRef(null);
  // Uma tentativa por obra: repetir depois de uma falha reenvia a mesma solicitação.
  const reposicoes = useRef({});
  const [matModal, setMatModal] = useState(null);
  const [movModal, setMovModal] = useState(null);
  const [srvModal, setSrvModal] = useState(false);     // executar serviço
  const [compModal,setCompModal]= useState(null);
  const [transfModal,setTransfModal]=useState(null);
  const [chegadaModal,setChegadaModal]=useState(null);
  const { isMobile } = useBreakpoint();

  const materiais   = useMemo(() => (data.materiais||[]).filter(m => m.ativo !== false), [data.materiais]);
  const saldos      = useMemo(() => calcSaldos(data.movEstoque), [data.movEstoque]);
  const obras       = data.obras || [];
  const obraAtual   = obraIdFixo || obraSel || obras[0]?.id || "";
  // Concluídas ficam no topo (archivedIds): saldo, histórico e sobra continuam acessíveis.
  useSyncedWorkObra(obraAtual,setObraSel,{allowedIds:obras.map(o=>o.id),archivedIds:obras.filter(o=>o.status==="done").map(o=>o.id),fixed:obraIdFixo});

  // ── Reposicao automatica por estoque minimo ─────────────────────
  // O minimo deixou de ser cosmetico: tudo que esta abaixo dele em qualquer
  // obra vira solicitacao de compra pre-preenchida com um toque.
  // A lista de reposição já desconta solicitação e pedido abertos (L13); quem está coberto sai dela.
  const abaixoMin = useMemo(() => materiaisAbaixoMinimo(data).filter(l => l.repor > 0),
    [data.movEstoque, data.materiais, data.obras, data.solicitacoesCompra, data.pedidos]);
  const semConversao = [...new Set(abaixoMin.flatMap(l => l.semConversao))];
  const avisoAbertas = semConversao.length ? `Não descontado (unidade sem conversão): ${semConversao.join(", ")}.` : "";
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
    if (!await confirmar({ title:`Gerar ${contar(nObras,"solicitação","solicitações")} de reposição?`, confirmLabel:"Gerar solicitações",
      description:`${contar(abaixoMin.length,"material","materiais")} a repor em ${contar(nObras,"obra","obras")}, já sem o que está em solicitação ou pedido aberto. Compras recebe o aviso na hora. ${avisoAbertas}` })) return;
    const hoje = today();
    let geradas = 0;
    const falhas = [];
    for (const [obraId, linhas] of Object.entries(porObra)) {
      const texto = JSON.stringify([hoje, linhas]);
      if (reposicoes.current[obraId]?.texto !== texto) { const id = uid(); reposicoes.current[obraId] = { texto, chave: `reposicao-${id}`, request: {
        id, obraId, solicitanteId: currentUser?.id || "", solicitanteNome: currentUser?.nome || "Estoque",
        necessidade: hoje, prioridade: "normal", status: "enviada",
        observacao: "Reposição automática: materiais abaixo do estoque mínimo.",
        analisadoEm: "", analisadoPor: "", pedidoId: "",
        itens: linhas.map(l => ({
          id: uid(), materialId: l.materialId, referenciaId: "", fonteRef: "PRÓPRIO", codigoRef: "",
          descricaoRef: maiusculoOrcamento(l.descricao), unidadeRef: maiusculoOrcamento(l.unidade),
          quantidade: l.repor, precoRef: 0, dataBaseRef: "", ufRef: "",
          observacao: `Saldo ${l.saldo} / mínimo ${l.minimo}`,
        })),
      } }; }
      const { request, chave } = reposicoes.current[obraId];
      const result = await dispatchCommand(() => ({
        type: OPERATIONAL_COMMAND.PURCHASE_REQUEST_SAVED,
        idempotencyKey: chave, expectedVersion: 0,
        ...ator,
        // Sem número: o servidor numera com a linha travada.
        payload: { request },
      }));
      if (result?.ok) { geradas++; delete reposicoes.current[obraId]; }
      else falhas.push(`${linhas[0].obraNome}: ${result?.reason || "não foi possível gerar a solicitação de reposição."}`);
    }
    if (geradas) {
      await update(atual => ({ ...atual, changeLog: [...(atual.changeLog || []), { id: uid(), date: today(), type: "reposicao_estoque",
        message: `Reposição automática: ${contar(geradas,"solicitação gerada","solicitações geradas")} com ${contar(abaixoMin.length,"material","materiais")} a repor` }] }));
      showToast(`${contar(geradas,"solicitação de reposição enviada","solicitações de reposição enviadas")} ao setor de Compras.`);
    }
    if (falhas.length) showToast(falhas.join(" "), "error");
  };

  const matPorId = useCallback(
    (id) => materiais.find(m => m.id === id),
    [materiais]
  );

  //  Saldo da obra selecionada
  // Linhas da obra sem a busca: a faixa de indicadores descreve a obra inteira.
  const linhasObra = useMemo(() => materiais
      .map(m => { const saldo = saldoDe(saldos, obraAtual, m.id); return { m, saldo, valor: saldo * Number(m.precoMedio || 0), critico: saldo < Number(m.estoqueMin || 0) }; })
      .filter(l => l.saldo !== 0 || l.critico),   // material nunca usado não polui a lista
    [materiais, saldos, obraAtual]);
  const linhasSaldo = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return linhasObra
      .filter(l => !soCriticos || l.critico)
      .filter(l => !termo ||
        l.m.descricao.toLowerCase().includes(termo) ||
        String(l.m.codigo).toLowerCase().includes(termo))
      .sort((a, b) => b[ordem] - a[ordem] ||
                      a.m.descricao.localeCompare(b.m.descricao));
  }, [linhasObra, busca, soCriticos, ordem]);

  const criticos = useMemo(
    () => linhasObra.filter(l => l.critico).length,
    [linhasObra]
  );

  const valorEmObra = useMemo(
    () => linhasObra.reduce((s, l) => s + l.valor, 0),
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
      .sort((a,b) => (b.data||"").localeCompare(a.data||""));
  }, [data.movEstoque, obraAtual, busca, matPorId]);
  const termoInsumo = busca.trim().toLowerCase();
  const insumos = materiais.filter(m => `${m.descricao} ${m.codigo || ""}`.toLowerCase().includes(termoInsumo));
  const comBusca = ["saldo","movs","materiais"].includes(aba);
  const pagina = useRecordPage("est", aba === "saldo" ? linhasSaldo : aba === "materiais" ? insumos : movs, JSON.stringify([aba, obraAtual, busca, soCriticos, ordem]), obraIdFixo, 30);

  //  Material
  const salvarMaterial = async (form) => {
    if (apontarErros(setMatModal, { descricao:!form.descricao.trim() && "Descreva o material." })) return;
    const p = {
      id: form.id || form.rascunhoId,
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
    else {const result=await dispatchCommand(atual=>{const vigente=(atual.materiais||[]).find(m=>m.id===p.id);return {type:OPERATIONAL_COMMAND.MATERIAL_SAVED,idempotencyKey:chaveDaTentativa(tentativa,`insumo-${p.id}`,form),expectedVersion:Number(vigente?.version||0),...ator,payload:{material:p,...(form.id?{}:tentativasAnteriores(tentativa))}};});if(!result?.ok){showToast(result?.reason||"O insumo não foi confirmado pelo servidor.","error");return;}}
    setMatModal(null);
    showToast(form.id ? "Insumo atualizado." : "Insumo cadastrado.");
  };

  //  Movimento avulso
  const salvarMov = async (form) => {
    if (apontarErros(setMovModal, { obraId:!form.obraId && "Selecione a obra.", materialId:!form.materialId && "Selecione o material.",
      qtd:!(Number(form.qtd) > 0) && "A quantidade precisa ser maior que zero.",
      tarefaId:form.tipo === "consumo" && form.obraId && !form.tarefaId && exigeTarefaNoConsumo(data, form.obraId) && "Escolha a tarefa onde o material foi usado." })) return;
    if (!dispatchCommand)      { showToast("Registrar um movimento de estoque exige conexão com o servidor.", "error"); return; }

    // Saída não pode deixar saldo negativo - estoque negativo é sintoma de
    // lançamento errado, e uma vez negativo contamina todos os relatórios.
    // (o servidor confere de novo contra o saldo mais recente antes de aceitar.)
    const sinal = SINAL_MOV[form.tipo] ?? 0;
    if (sinal < 0 && !jaGravado(data, form.id)) {
      const disp = saldoDe(saldos, form.obraId, form.materialId);
      if (Number(form.qtd) > disp + 0.0001) {
        apontarErros(setMovModal, { qtd:`Saldo insuficiente: há ${num(disp)} disponível.` });
        return;
      }
    }

    const movement = {
      id: form.id, obraId: form.obraId, materialId: form.materialId, tipo: form.tipo,
      qtd: Number(form.qtd), valorUnit: Number(form.valorUnit || 0),
      data: form.data || today(),
      descricao: form.descricao || "", etapa: form.etapa || "",
      tarefaId: form.tipo === "consumo" ? form.tarefaId || "" : "",
    };
    const result = await dispatchCommand({
      type: STOCK_COMMAND.MATERIAL_MOVEMENT_RECORDED,
      idempotencyKey: chaveDaTentativa(tentativa, "movimento", movement),
      ...ator,
      payload: { movement },
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível registrar o movimento.", "error"); return; }
    setMovModal(null);
    showToast("Movimento registrado.");
  };

  const excluirMov = async (mov) => {
    const id=mov.id, m=matPorId(mov.materialId), item=m?.descricao||"material", qtd=`${num(mov.qtd)} ${m?.unidade||""}`.trim();
    const envio=mov.tipo==="transferencia_saida";
    const motivo=await pedirMotivo({
      title:envio?`Cancelar o envio de ${item}?`:`Estornar o movimento de ${item}?`,
      description:envio?`${qtd} voltam ao saldo de ${nomeObra(mov.obraId)} e deixam de seguir para ${nomeObra(mov.obraDestinoId)}. O registro fica no histórico.`
        :`${TIPOS_MOV.find(t=>t.v===mov.tipo)?.l||"Movimento"} de ${qtd} em ${nomeObra(mov.obraId)}, de ${fmtDate(mov.data)}. O saldo da obra ${SINAL_MOV[mov.tipo]>0?"diminui":"aumenta"} ${qtd}, e o registro fica no histórico.`,
      confirmLabel:envio?"Cancelar envio":"Estornar movimento",
    });
    if(!motivo)return;
    if(!dispatchCommand){showToast("Estornar um movimento de estoque exige conexão com o servidor.","error");return;}
    const result=await enviar(`estorno-${id}`,()=>dispatchCommand({
      type: STOCK_COMMAND.MATERIAL_MOVEMENT_REVERSED,
      idempotencyKey: `estorno-mov-${id}-${uid()}`,
      ...ator,
      payload: { movementId: id, reason: motivo },
    }));
    if(!result?.ok){showToast(result?.reason||"Não foi possível estornar o movimento.","error");return;}
    showToast("Movimento estornado e preservado para auditoria. O saldo foi recalculado; se a entrada veio de um pedido, o recebimento dele foi reaberto.");
  };

  //  Transferência entre obras (E1.1)
  const emTransito = useMemo(() => transferenciasEmTransito(data.movEstoque, obraAtual), [data.movEstoque, obraAtual]);
  const enviarTransferencia = async (form) => {
    const qtd = Number(form.qtd);
    if (apontarErros(setTransfModal, { obraOrigemId:!form.obraOrigemId && "Selecione a obra de origem.",
      obraDestinoId:!form.obraDestinoId ? "Selecione a obra de destino." : form.obraOrigemId === form.obraDestinoId && "Escolha uma obra diferente da origem.",
      materialId:!form.materialId && "Selecione o material.", qtd:!(qtd > 0) && "A quantidade precisa ser maior que zero." })) return;
    const disp = saldoDe(saldos, form.obraOrigemId, form.materialId);
    if (qtd > disp + 0.0001 && !jaGravado(data, form.id)) { apontarErros(setTransfModal, { qtd:`Saldo insuficiente: há ${num(disp)} disponível na origem.` }); return; }
    if (!dispatchCommand) { showToast("Transferir material exige conexão com o servidor.", "error"); return; }
    const transfer = { id: form.id, obraOrigemId: form.obraOrigemId, obraDestinoId: form.obraDestinoId, materialId: form.materialId,
      qtd, data: form.data || today(), descricao: form.descricao || "" };
    const result = await dispatchCommand({
      type: STOCK_COMMAND.TRANSFER_SENT,
      idempotencyKey: chaveDaTentativa(tentativa, "transferencia-envio", transfer),
      ...ator,
      payload: { transfer },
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
      ...ator,
      payload: { saidaId: saida.id, entradaId: uid(), data: quando || today() },
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível confirmar a chegada.", "error"); return; }
    setChegadaModal(null);
    showToast("Chegada confirmada. O material entrou no estoque e o custo passou para esta obra.");
  };

  //  Composição
  const salvarComposicao = async (form) => {
    const itens = (form.itens||[]).filter(i => i.materialId && Number(i.coef) > 0)
      .map(i => ({ materialId: i.materialId, coef: Number(i.coef) }));
    if (apontarErros(setCompModal, { nome:!form.nome.trim() && "Dê um nome ao serviço.", itens:!itens.length && "Selecione ao menos um insumo e informe o consumo." })) return;
    if (!dispatchCommand) { showToast("Salvar uma composição exige conexão com o servidor.", "error"); return; }

    const id = form.id || uid();
    const result = await dispatchCommand(atual => {
      const vigente = (atual.composicoes||[]).find(c => c.id === id);
      return {
        type: STOCK_COMMAND.COMPOSITION_SAVED,
        idempotencyKey: `composicao-${id}-${uid()}`,
        expectedVersion: Number(vigente?.version || 0),
        ...ator,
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

  const excluirComposicao = async ({ id, nome }) => {
    if (!await confirmar({ title:`Excluir a composição ${nome}?`, description:"Ela deixa de aparecer em Baixar materiais de um serviço. Os movimentos já registrados não mudam.", confirmLabel:"Excluir composição", tone:"danger" })) return;
    if(!dispatchCommand){showToast("Excluir uma composição exige conexão com o servidor.","error");return;}
    const result = await enviar(`composicao-${id}`, () => dispatchCommand(atual => ({
      type: STOCK_COMMAND.COMPOSITION_DELETED,
      idempotencyKey: `composicao-exclusao-${id}-${uid()}`,
      expectedVersion: Number((atual.composicoes||[]).find(c=>c.id===id)?.version || 0),
      ...ator,
      payload: { compositionId: id },
    })));
    if(!result?.ok){showToast(result?.reason||"Não foi possível excluir a composição.","error");return;}
    showToast("Composição excluída.");
  };

  //  Executar serviço → baixa automática
  const executarServico = async (compId, obraId, qtdExec, dataExec, etapa, tarefaId, rascunhoId) => {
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

    if (faltando.length && !jaGravado(data, `${rascunhoId}-0`)) {
      showToast(`Saldo insuficiente. ${faltando.map(f => `${f.mat?.descricao || "Insumo"}: precisa ${num(f.qtd)}, tem ${num(f.disp)}`).join("; ")}.`, "error");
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
    const entries = baixas.map((b, i) => ({
      id: `${rascunhoId}-${i}`, materialId: b.materialId, qtd: b.qtd,
      valorUnit: valorarMaterial(b.materialId), data: quando,
      descricao: `${qtdExec} ${comp.unidade} de ${comp.nome}`, etapa: etapa || "",
    }));

    const payload = { compositionId: comp.id, obraId, qtdExecutada: Number(qtdExec), entries, tarefaId: tarefaId || "" };
    const result = await dispatchCommand({
      type: STOCK_COMMAND.SERVICE_EXECUTION_RECORDED,
      idempotencyKey: chaveDaTentativa(tentativa, `execucao-${comp.id}`, payload),
      ...ator,
      payload,
    });
    if (!result?.ok) { showToast(result?.reason || "Não foi possível executar o serviço.", "error"); return; }
    setSrvModal(false);
    showToast(`${contar(entries.length,"material baixado","materiais baixados")} automaticamente.`);
  };

  const nomeObra = (id) => obras.find(o => o.id === id)?.name || "-";
  // Entrada é o movimento mais comum (e o único que cria saldo fora de Compras): o formulário abre nela.
  const novaComposicao = () => setCompModal({id:"",codigo:proximoCodigoArcd(data),nome:"",unidade:"m2",itens:[{materialId:"",coef:""}]});
  const novoMov = (tipo, materialId="") => setMovModal({id:uid(),tipo,obraId:obraAtual,materialId,qtd:"",valorUnit:"",data:today(),descricao:"",etapa:""});
  const novaEntrada = () => novoMov("entrada");

  // O aviso mostra a obra escolhida; as demais ficam recolhidas, mas entram na mesma geração.
  const reporFora = abaixoMin.filter(l=>l.obraId!==obraAtual);
  const listaRepor = linhas => <div style={{maxHeight:96,overflow:"auto"}}>{linhas.map(l=><p key={`${l.obraId}-${l.materialId}`} style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
    <b style={{color:"var(--arcd-text-primary)"}}>{l.obraNome}</b> · {l.descricao} — mínimo {num(l.minimo)} · saldo {num(l.saldo)} · já pedido {num(l.jaPedido)}<b> · repor {num(l.repor)}</b> {l.unidade}
  </p>)}</div>;
  const semFiltro = () => { setBusca(""); setSoCriticos(false); };
  const acoesSecundarias = <>
    {/* Dentro da obra não há outra obra para receber: a transferência sai do Estoque geral. */}
    {!obraIdFixo&&<Button variant="secondary" onClick={()=>setTransfModal({id:uid(),obraOrigemId:obraAtual,obraDestinoId:"",materialId:"",qtd:"",data:today(),descricao:""})}><ArrowLeftRight size={14} aria-hidden="true"/> Transferir para outra obra</Button>}
    <Button variant="secondary" onClick={()=>setSrvModal(true)}>Baixar materiais de um serviço</Button>
  </>;

  return (
    <div className="stock-workspace" style={{display:"flex",flexDirection:"column",gap:"var(--arcd-box-gap)"}}>
      <PageHeader className="workspace-header" headingLevel={obraIdFixo?2:1} title="Estoque" description="Saldo e movimentos dos materiais por obra."
        primaryAction={<Button onClick={novaEntrada}><Plus size={14} aria-hidden="true"/> Registrar movimento</Button>}
        secondaryActions={<RecordMore label="Mais ações do estoque" text="Mais ações">{acoesSecundarias}</RecordMore>}/>

      {/* Um só controle de obra: o topo (Obra em foco) troca a obra; a nota diz qual vale aqui. */}
      {obraIdFixo?<ScopeNote id="est-escopo" title="Obra do estoque">{nomeObra(obraIdFixo)}</ScopeNote>
        :<WorkScopeNote id="est-escopo" kind="obra" name={obras.find(o=>o.id===obraAtual)?.name} source="foco"/>}
      {comBusca&&<FilterBar layout="grid" className="stock-overview" label="Filtros do estoque">
        <Inp label={aba==="materiais"?"Buscar insumo":"Buscar material"} value={busca} onChange={setBusca} placeholder="Nome ou código..."/>
        {aba==="saldo"&&<TaskDisclosure enabled={isMobile} summary="Ordenação"><Sel label="Ordenar por" value={ordem} onChange={setOrdem} options={[{v:"critico",l:"A repor primeiro"},{v:"saldo",l:"Maior saldo"},{v:"valor",l:"Maior valor"}]}/></TaskDisclosure>}
      </FilterBar>}
        <div className="stock-summary mrc-kpi-strip mrc-kpi-strip--summary" role="group" aria-label="Resumo do estoque" aria-describedby="est-escopo">
          <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Materiais em estoque</span><strong className="mrc-kpi__value">{linhasObra.filter(l=>l.saldo>0).length}</strong><small className="mrc-kpi__detail">Com saldo na obra</small></div>
          {/* Cor só para desvio: zero fica neutro; acima de zero, vermelho com a palavra "repor". */}
          <div className="mrc-kpi-strip__item" data-tone={criticos?"danger":undefined}><Button variant="quiet" className="mrc-kpi__action" aria-pressed={soCriticos} onClick={()=>{setBusca("");setSoCriticos(!soCriticos);setAba("saldo");}}><span className="mrc-kpi__label">Abaixo do mínimo</span><strong className="mrc-kpi__value">{criticos}</strong><small className="mrc-kpi__detail">{criticos?"Conta os já pedidos":"Nada a repor"}</small></Button></div>
          <div className="mrc-kpi-strip__item"><span className="mrc-kpi__label">Valor na obra</span><strong className="mrc-kpi__value">{fmt(valorEmObra)}</strong><small className="mrc-kpi__detail">A preço médio</small></div>
        </div>

      {/* Reposicao automatica: o minimo deixou de ser cosmetico */}
      {abaixoMin.length>0&&(
        <Alert variant="warning" role="status">
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600}}>
            {contar(abaixoMin.length,"material a repor","materiais a repor")} {obraIdFixo?"nesta obra":"em todas as obras"}
          </p>
          {listaRepor(abaixoMin.filter(l=>l.obraId===obraAtual))}
          {reporFora.length>0&&<TaskDisclosure summary={`Ver ${contar(reporFora.length,"item","itens")} de outras obras`}>{listaRepor(reporFora)}</TaskDisclosure>}
          <div style={{marginTop:"var(--arcd-space-2)"}}>
            <Btn size="sm" v="secondary" onClick={()=>enviar("reposicao",gerarReposicao)} loading={enviando==="reposicao"&&"Gerando…"}>
              <Ic n="cart"/> Gerar solicitação de reposição
            </Btn>
          </div>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-1)",lineHeight:1.4}}>
            Compras recebe uma solicitação por obra. {avisoAbertas}
          </p>
        </Alert>
      )}

      {emTransito.length>0&&(
        <section className="stock-transit" aria-label="Transferências em trânsito">
          <h3>{contar(emTransito.length,"transferência em trânsito","transferências em trânsito")}</h3>
          <ul>{emTransito.map(t => {
            const m = matPorId(t.materialId), chega = t.obraDestinoId === obraAtual;
            return <li key={t.id}>
              <div><b>{t.qtd.toLocaleString("pt-BR")} {m?.unidade || ""} · {m?.descricao || "Material"}</b>
                <small>{nomeObra(t.obraId)} → {nomeObra(t.obraDestinoId)} · enviado em {fmtDate(t.data)} · {fmt(Number(t.qtd||0)*Number(t.valorUnit||0))}</small></div>
              {chega
                ? <Btn size="sm" onClick={()=>setChegadaModal(t)} ariaLabel={`Confirmar chegada de ${m?.descricao || "material"} vindo de ${nomeObra(t.obraId)}`}><Ic n="check"/> Confirmar chegada</Btn>
                : <Btn size="sm" v="secondary" loading={enviando===`estorno-${t.id}`} onClick={()=>excluirMov(t)} ariaLabel={`Cancelar envio de ${m?.descricao || "material"} para ${nomeObra(t.obraDestinoId)}`}>Cancelar envio</Btn>}
            </li>;
          })}</ul>
        </section>
      )}

      <WorkspaceNavigation label="Áreas do estoque" active={aba} onChange={setAba}
        items={[{id:"saldo",label:"Saldo"},{id:"movs",label:"Movimentos"}]}
        tools={[{id:"materiais",label:"Insumos"},{id:"comp",label:"Composições"},{id:"abc",label:"Curva ABC"}]} toolsLabel="Cadastros e análises"/>

      {/*  SALDO  */}
      {aba === "saldo" && (
        linhasSaldo.length === 0
          ? <EmptyState headingLevel={obraIdFixo?3:2} title={busca.trim()?`Nenhum material com saldo para “${busca.trim()}”`:soCriticos?"Nenhum material abaixo do mínimo nesta obra":"Nenhum material com saldo nesta obra"}
              description={busca.trim()||soCriticos?"Tire o filtro para ver todo o saldo da obra.":"O saldo nasce do recebimento de um pedido em Compras ou de um movimento do tipo Entrada."}
              action={busca.trim()||soCriticos?<Button variant="secondary" onClick={semFiltro}>Mostrar todo o saldo</Button>:<Button variant="secondary" onClick={novaEntrada}>Registrar movimento de entrada</Button>}/>
          : <>{soCriticos&&<div><Button variant="secondary" onClick={semFiltro}>Mostrar todo o saldo</Button></div>}{pagina.rows.map(({m, saldo, critico, valor}) => (
            <div key={m.id} className="stock-balance-row" style={critico ? {...caixa, border:"var(--arcd-border-width) solid var(--arcd-danger-border)"} : caixa}>
              <div className="fluid-grid" style={{display:"grid",gridTemplateColumns:"1fr auto",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                <div style={{minWidth:0}}>
                  <RecordAction aria-label={`Ver movimentos de ${m.descricao}`} onClick={()=>{setBusca(m.descricao);setAba("movs");}}>{m.descricao}</RecordAction>
                  <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                    {dadosInsumo(m)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p style={{fontFamily:"var(--arcd-font-sans)",fontSize:"var(--arcd-type-card-title)",fontWeight:600,
                             color: critico ? "var(--arcd-danger-text)" : "var(--arcd-text-primary)", whiteSpace:"nowrap"}}>
                    {saldo.toLocaleString("pt-BR",{maximumFractionDigits:2})} <span style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}>{unidade(m.unidade, saldo)}{valor>0&&` · ${fmt(valor)}`}</span>
                  </p>
                  {critico && (
                    <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-danger-text)"}}>Repor</p>
                  )}
                  {saldo > 0 && <Button size="sm" variant="secondary" aria-label={`Registrar saída de ${m.descricao}`}
                    onClick={()=>novoMov("consumo",m.id)}>Registrar saída</Button>}
                </div>
              </div>
            </div>
          ))}<RecordListPagination pagination={pagina} label="materiais" singular="material"/></>
      )}

      {/*  MOVIMENTOS  */}
      {aba === "movs" && (
        movs.length === 0
          ? <EmptyState headingLevel={obraIdFixo?3:2} title={busca.trim()?`Nenhum movimento para “${busca.trim()}”`:"Nenhum movimento nesta obra"}
              description={busca.trim()?"Procure por outro nome ou código.":"Entradas, consumos, perdas e transferências aparecem aqui, do mais recente para o mais antigo."}
              action={busca.trim()&&<Button variant="secondary" onClick={()=>setBusca("")}>Limpar busca</Button>}/>
          : <>{pagina.rows.map(x => {
            const t = TIPOS_MOV.find(t => t.v === x.tipo) || TIPOS_MOV[0];
            const m = matPorId(x.materialId);
            const pedido=podeAbrirPedido&&x.pedidoId&&(data.pedidos||[]).find(item=>item.id===x.pedidoId&&item.obraId===x.obraId&&!item.deletedAt);
            return (
              <div key={x.id} style={caixa}>
                <div className="fluid-grid" style={{display:"grid",gridTemplateColumns:"1fr auto",gap:"var(--arcd-space-2)"}}>
                  <div style={{minWidth:0}}>
                    <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{m?.descricao || "-"}</p>
                    <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                      {t.l}{x.tipo === "transferencia_saida" ? ` · para ${nomeObra(x.obraDestinoId)}` : x.tipo === "transferencia_entrada" ? ` · de ${nomeObra(x.obraOrigemId)}` : ""} · {fmtDate(x.data)}
                      {x.servicoId && " · baixa automática"}
                    </p>
                    {x.descricao && (
                      <p className="brk" style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",marginTop:"var(--arcd-space-half)"}}>{x.descricao}</p>
                    )}
                    {pedido&&<Button size="sm" variant="quiet" onClick={()=>navigate("cmp",{obraId:pedido.obraId},{action:"open-order",record:{pedidoId:pedido.id,origin:"estoque"}})}>
                      {pedido.numero?`Abrir pedido ${pedido.numero}`:"Abrir pedido de origem"}
                    </Button>}
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:"var(--arcd-space-2)",flexShrink:0}}>
                    <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap"}}>
                      {t.sinal > 0 ? "+" : "-"}{num(x.qtd)} {m?.unidade}
                    </p>
                    <RecordMore label={`Mais ações do movimento de ${m?.descricao || "material"}, ${fmtDate(x.data)}`}>
                      <Button variant="destructive" loading={enviando===`estorno-${x.id}`} onClick={()=>excluirMov(x)}>Estornar movimento</Button>
                    </RecordMore>
                  </div>
                </div>
              </div>
            );
          })}<RecordListPagination pagination={pagina} label="movimentos" singular="movimento"/></>
      )}

      {/*  INSUMOS  */}
      {aba === "materiais" && (<>
        <Btn v="secondary" onClick={()=>setMatModal({id:"",rascunhoId:uid(),codigo:proximoCodigoArcd(data),descricao:"",unidade:"un",
          categoria:"estrutural",estoqueMin:"",precoMedio:""})}>
          <Ic n="plus"/> Novo insumo
        </Btn>
        {!insumos.length&&<EmptyState headingLevel={obraIdFixo?3:2} title={busca.trim()?`Nenhum insumo para “${busca.trim()}”`:"Nenhum insumo cadastrado"}
          description={busca.trim()?"Procure por outro nome ou código.":"Cadastre os materiais que a obra controla, com a unidade e o estoque mínimo."}
          action={busca.trim()&&<Button variant="secondary" onClick={()=>setBusca("")}>Limpar busca</Button>}/>}
        {pagina.rows.map(m => (
          <div key={m.id} style={caixa}>
            <RecordAction aria-label={`Editar insumo ${m.descricao}`} onClick={()=>setMatModal({...m, estoqueMin:String(m.estoqueMin), precoMedio:String(m.precoMedio)})}>{m.descricao}</RecordAction>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>{dadosInsumo(m)}</p>
          </div>
        ))}
        {insumos.length>0&&<RecordListPagination pagination={pagina} label="insumos" singular="insumo"/>}
      </>)}

      {/*  COMPOSIÇÕES  */}
      {aba === "comp" && (<>
        <div style={caixa}>
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.55}}>
            Informe uma vez quanto cada serviço consome por unidade. Ao baixar um serviço, o estoque desconta sozinho.
          </p>
        </div>
        {(data.composicoes||[]).length
          ? <Btn v="secondary" onClick={novaComposicao}><Ic n="plus"/> Nova composição</Btn>
          : <EmptyState headingLevel={obraIdFixo?3:2} title="Nenhuma composição cadastrada"
              action={<Button variant="secondary" onClick={novaComposicao}>Nova composição</Button>}/>}
        {(data.composicoes||[]).map(c => (
          <div key={c.id} style={caixa}>
            <div style={{display:"flex",justifyContent:"space-between",gap:"var(--arcd-space-2)",alignItems:"flex-start"}}>
              <div style={{minWidth:0,flex:1}}>
                <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)"}}>{c.codigo} · {c.nome}</p>
                <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:1}}>por 1 {c.unidade}</p>
              </div>
              <div style={{display:"flex",gap:"var(--arcd-space-1)",flexShrink:0}}>
                <Btn size="sm" v="secondary" onClick={()=>setCompModal({...c, itens: c.itens.map(i=>({...i,coef:String(i.coef)}))})} ariaLabel={`Editar composição ${c.nome}`}>Editar</Btn>
                <RecordMore label={`Mais ações de ${c.nome}`}><Button variant="destructive" loading={enviando===`composicao-${c.id}`} onClick={()=>excluirComposicao(c)}>Excluir composição</Button></RecordMore>
              </div>
            </div>
            <div style={{marginTop:"var(--arcd-space-2)",paddingTop:"var(--arcd-space-2)",borderTop:`var(--arcd-border-width) solid var(--arcd-border-subtle)`}}>
              {c.itens.map((i,k) => {
                const m = matPorId(i.materialId);
                return (
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",marginTop:"var(--arcd-space-half)"}}>
                    <span className="brk">{m?.descricao || "-"}</span>
                    <span style={{fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap",marginLeft:"var(--arcd-space-2)"}}>
                      {num(i.coef)} {m?.unidade}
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
          <WorkspaceNavigation label="Visão da Curva ABC" active={abcModo} onChange={setAbcModo} items={[{id:"insumo",label:"Por insumo"},{id:"composicao",label:"Por composição"}]}/>
          <div style={caixa}>
            <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)",lineHeight:1.5}}>
              Classe A soma 80% do gasto e pede controle rigoroso. B soma os 15% seguintes. C, os 5% restantes.
            </p>
          </div>

          {lista.length===0
            ? <EmptyState headingLevel={obraIdFixo?3:2} title={abcModo==="composicao"?"Nenhum serviço executado ainda":"Nenhum consumo registrado ainda"}
                description={abcModo==="composicao"?"Use Baixar materiais de um serviço para baixar os insumos de uma composição. Ela passa a aparecer aqui.":"Registre movimentos do tipo Consumo para ver quais insumos pesam mais nesta obra."}/>
            : lista.map(x => (
                <div key={x.id} style={caixa}>
                  <div className="fluid-grid" style={{display:"grid",gridTemplateColumns:"auto 1fr auto",gap:"var(--arcd-space-2)",alignItems:"center"}}>
                    <Badge><span className="sr-only">Classe </span>{x.classe}</Badge>
                    <div style={{minWidth:0}}>
                      <p className="brk" style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:x.avulso?"var(--arcd-text-secondary)":"var(--arcd-text-primary)"}}>{x.nome}</p>
                      {abcModo==="composicao"&&!x.avulso&&x.execucoes>0&&(
                        <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)",marginTop:1}}>{contar(x.execucoes,"execução","execuções")}</p>
                      )}
                    </div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <p style={{fontSize:"var(--arcd-type-body)",fontWeight:600,color:"var(--arcd-text-primary)",whiteSpace:"nowrap"}}>{fmt(x.valor)}</p>
                      <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>{Math.round(x.pctAcum)}% acumulado</p>
                    </div>
                  </div>
                </div>
            ))}
        </>);
      })()}

      <details className="workspace-disclosure stock-accounting-note">
        <summary>Como o estoque entra no resultado da obra (DRE)</summary>
      <div>
        <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-muted)",lineHeight:1.55}}>
          <strong>Controle físico.</strong> O custo do material já entra no <Termo dica={DICA_DRE}>DRE</Termo>
          pela Conciliação, no momento da compra. O estoque não lança nada de novo; se lançasse,
          o mesmo material contaria duas vezes. A única exceção é a transferência entre obras: quando a obra
          de destino confirma a chegada, o valor (quantidade × custo médio) sai da DRE da origem e entra na do destino.
        </p>
      </div>
      </details>

      {/*  MODAIS  */}
      {matModal   && <ModalMaterial    form={matModal}  setForm={setMatModal}  onSave={f=>enviar("material",()=>salvarMaterial(f))} busy={enviando==="material"}
                                 unidades={data.unidades||[]}/>}
      {movModal   && <ModalMovimento   form={movModal}  setForm={setMovModal}  onSave={f=>enviar("movimento",()=>salvarMov(f))} busy={enviando==="movimento"}
                                       obras={obras} materiais={materiais} saldos={saldos} data={data}/>}
      {transfModal && <ModalTransferencia form={transfModal} setForm={setTransfModal} onSave={f=>enviar("transferencia",()=>enviarTransferencia(f))} busy={enviando==="transferencia"}
                                       obras={obras} materiais={materiais} saldos={saldos} movEstoque={data.movEstoque}/>}
      {chegadaModal && <ModalChegadaTransferencia saida={chegadaModal} onClose={()=>setChegadaModal(null)}
                                       onConfirm={(...a)=>enviar("chegada",()=>confirmarChegada(...a))} busy={enviando==="chegada"} nomeObra={nomeObra} material={matPorId(chegadaModal.materialId)}/>}
      {compModal  && <ModalComposicao  form={compModal} setForm={setCompModal} onSave={f=>enviar("composicao",()=>salvarComposicao(f))} busy={enviando==="composicao"}
                                       materiais={materiais} unidades={data.unidades||[]}/>}
      {srvModal   && <ModalExecutar    onClose={()=>setSrvModal(false)} onCriar={()=>{setSrvModal(false);novaComposicao();}} onRun={(...a)=>enviar("servico",()=>executarServico(...a))} busy={enviando==="servico"}
                                       composicoes={data.composicoes||[]} obras={obras}
                                       obraAtual={obraAtual} materiais={materiais} saldos={saldos} data={data}/>}
    </div>
  );
}
