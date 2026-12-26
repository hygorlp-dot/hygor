// @ts-check
import { useState } from "react";
import { EmptyState } from "../../../design-system/patterns/FeedbackState.jsx";
import { useRecordPage } from "../../../design-system/data/useRecordPage.js";
import { RecordListPagination } from "../../../design-system/data/RecordListPagination.jsx";
import { FilterBar as UiFilterBar } from "../../../design-system/patterns/FilterBar.jsx";
import { PageHeader } from "../../../design-system/patterns/PageHeader.jsx";
import { Badge } from "../../../design-system/primitives/Badge.jsx";
import { confirmar } from "../../../design-system/confirmacao.js";
import { Tabs as UiTabs, TabsList as UiTabsList, TabsTrigger as UiTabsTrigger } from "../../../components/ui/tabs.jsx";
// Componentes de abas sem tipos declarados: mesma base usada no resto da Administração.
const Tabs = /** @type {any} */ (UiTabs), TabsList = /** @type {any} */ (UiTabsList), TabsTrigger = /** @type {any} */ (UiTabsTrigger), FilterBar = /** @type {any} */ (UiFilterBar);
import { useBreakpoint } from "../../../hooks/useBreakpoint.js";
import { fmt, fmtDate, uid } from "../../../legacy/format.js";
import { Btn, Inp, Sel } from "../../../legacy/ui.jsx";
import { useWorkspaceState } from "../../../navigation/workspace-session.jsx";
import { sessionContext } from "../../../lib/session-context.js";
import { OPERATIONAL_COMMAND } from "../../sync/operational-commands.js";

/** @typedef {import("./archived-records-contract").ArchivedRecordsProps} ArchivedRecordsProps */
/** @typedef {import("./archived-records-contract").Work} Work */
/** @typedef {import("./archived-records-contract").Employee} Employee */

/** @param {unknown} valor */
const normal = valor => String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** @param {Work} obra */
const situacaoObra = obra => obra.status === "paused" ? "Pausada" : "Concluída";

/** @param {ArchivedRecordsProps} props */
export function Obsoletos({ data, update, showToast, onTab, dispatchCommand }) {
  const { cols } = useBreakpoint();
  const [visao, setVisao] = useWorkspaceState("obsoletos", "visao", "obras");   // obras | equipe
  // Cada aba guarda a própria pesquisa.
  const [buscas, setBuscas] = useWorkspaceState("obsoletos", "buscas", /** @type {Record<string, string>} */ ({}));
  const busca = buscas[visao] || "";
  /** @param {string} valor */
  const setBusca = valor => setBuscas({ ...buscas, [visao]: valor });
  const [situacao, setSituacao] = useWorkspaceState("obsoletos", "situacao", "");   // done | paused
  const [ocupado, setOcupado] = useState("");

  const obrasInativas = (data.obras || []).filter(o => o.status === "done" || o.status === "paused");
  const equipeInativa = (data.employees || []).filter(e => e.active === false);
  /** @param {unknown[]} campos */
  const encontra = campos => normal(campos.join(" ")).includes(normal(busca.trim()));
  const obras = obrasInativas.filter(o => (!situacao || o.status === situacao) && encontra([o.name, o.address, o.engineer, situacaoObra(o)]));
  const pessoas = equipeInativa.filter(e => encontra([e.name, e.role, e.terminationReason]));

  const paginaObras = useRecordPage("obsoletos", obras, `${situacao}|${busca.trim()}`, "obras");
  const paginaPessoas = useRecordPage("obsoletos", pessoas, busca.trim(), "equipe");
  const pagina = visao === "obras" ? paginaObras : paginaPessoas;

  // Só anuncia o que o servidor confirmou.
  /** @param {string} id @param {() => ReturnType<ArchivedRecordsProps["update"]>} gravar @param {string} sucesso @param {string} falha */
  const executar = async (id, gravar, sucesso, falha) => {
    setOcupado(id);
    try {
      const result = await gravar();
      if (result?.ok) showToast?.(sucesso);
      else showToast?.(result?.reason || falha, "error");
    } catch {
      showToast?.(falha, "error");
    } finally {
      setOcupado("");
    }
  };

  /** @param {Work} obra */
  const reativarObra = async obra => {
    if (!await confirmar({
      title: `Reativar a obra ${obra.name}?`,
      description: "Ela volta à lista de obras ativas e às telas de operação.",
      confirmLabel: "Reativar obra",
    })) return;
    await executar(obra.id,
      () => update(atual => ({ ...atual, obras: (atual.obras || []).map(o => o.id === obra.id ? { ...o, status: "active" } : o) })),
      `Obra ${obra.name} reativada.`, "A obra não foi reativada. Tente de novo.");
  };
  /** @param {Employee} pessoa */
  const readmitir = async pessoa => {
    if (!await confirmar({
      title: `Readmitir ${pessoa.name}?`,
      description: "A pessoa volta à equipe ativa. A data e o motivo do desligamento serão apagados do cadastro.",
      confirmLabel: "Readmitir",
    })) return;
    await executar(pessoa.id, () => dispatchCommand(atual => {
      const vigente = (atual.employees || []).find(item => item.id === pessoa.id);
      return {
        type: OPERATIONAL_COMMAND.EMPLOYEE_SAVED,
        idempotencyKey: `funcionario-reativar-${pessoa.id}-${uid()}`,
        expectedVersion: Number(pessoa.version || 0),
        payload: { employee: { ...vigente, active: true, endDate: "", terminationReason: "", status: "ativo" } },
      };
    }), `${pessoa.name} voltou à equipe ativa.`, "O funcionário não foi readmitido. Tente de novo.");
  };

  const total = visao === "obras" ? obrasInativas.length : equipeInativa.length;
  const achados = visao === "obras" ? obras.length : pessoas.length;

  return (
    <div className="anim" style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <PageHeader className="workspace-header" title="Arquivo de obras e pessoas" description="Obras concluídas ou pausadas e funcionários desligados, para consulta e reativação."/>
      <Tabs value={visao} onValueChange={/** @param {string} id */ id => setVisao(id === "equipe" ? "equipe" : "obras")}>
        <TabsList className="mrc-submenu" aria-label="Itens do arquivo">
          <TabsTrigger value="obras">Obras · {obrasInativas.length}</TabsTrigger>
          <TabsTrigger value="equipe">Pessoas · {equipeInativa.length}</TabsTrigger>
        </TabsList>
      </Tabs>

      {total > 0 && <FilterBar layout="grid" label="Filtros do arquivo">
        <Inp label="Pesquisar" value={busca} onChange={setBusca} placeholder={visao === "obras" ? "Nome, endereço, engenheiro ou situação" : "Nome, função ou motivo"} />
        {visao === "obras" && <Sel label="Situação" value={situacao} onChange={setSituacao} options={[{ v: "", l: "Concluídas e pausadas" }, { v: "done", l: "Concluídas" }, { v: "paused", l: "Pausadas" }]} />}
      </FilterBar>}

      {total === 0
        ? <EmptyState title={visao === "obras" ? "Nenhuma obra no arquivo" : "Nenhuma pessoa no arquivo"}
            description={visao === "obras" ? "Obras marcadas como concluídas ou pausadas aparecem aqui." : "Funcionários desligados em Equipes aparecem aqui."}
            action={onTab && <Btn v="secondary" onClick={() => onTab(visao === "obras" ? "obras" : "equipe")}>{visao === "obras" ? "Abrir Obras" : "Abrir Equipes"}</Btn>} />
        : achados === 0 && <EmptyState title="Nenhum resultado com estes filtros" action={<Btn v="secondary" onClick={() => { setBusca(""); setSituacao(""); }}>Limpar filtros</Btn>} />}

      <p className="arcd-body-muted">Nada aqui foi apagado: ponto, DRE e contratos continuam preservados.</p>

      {pagina.pageCount > 1 && <RecordListPagination pagination={pagina} label={visao === "obras" ? "obras" : "pessoas"} />}

      {/* OBRAS INATIVAS */}
      {visao === "obras" && obras.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: cols(1, 1, 2), gap: "var(--arcd-space-2)" }}>
              {paginaObras.rows.map(o => (
                  <div key={o.id} className="mrc-box mrc-box--padded">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--arcd-space-2)", alignItems: "flex-start" }}>
                      <div style={{ minWidth: 0 }}>
                        <h2 className="brk arcd-heading-card">{o.name}</h2>
                        {o.address && <p className="arcd-body-muted">{o.address}</p>}
                      </div>
                      <Badge className="">{situacaoObra(o)}</Badge>
                    </div>
                    <div className="arcd-body-muted" style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-2)", flexWrap: "wrap" }}>
                      {Number(o.contractValue) > 0 && <span>Contrato {fmt(o.contractValue)}</span>}
                      {o.engineer && <span>Engenheiro: {o.engineer}</span>}
                    </div>
                    <div style={{ display: "flex", gap: "var(--arcd-space-1)", marginTop: "var(--arcd-space-3)" }}>
                      <Btn v="secondary" size="sm" onClick={() => onTab?.("obras", o.id)}>Ver dados</Btn>
                      <Btn v="secondary" size="sm" loading={ocupado === o.id} disabled={Boolean(ocupado) && ocupado !== o.id} onClick={() => reativarObra(o)}>Reativar</Btn>
                    </div>
                  </div>
              ))}
            </div>
      )}

      {/* EQUIPE INATIVA */}
      {visao === "equipe" && pessoas.length > 0 && (
            <div className="mrc-box">
              {paginaPessoas.rows.map(e => (
                <div key={e.id} style={{ padding: "var(--arcd-space-3)", borderBottom: `var(--arcd-border-width) solid var(--arcd-border-subtle)`,
                     display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--arcd-space-2)" }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <h2 className="brk arcd-heading-card">{e.name}</h2>
                    <div className="arcd-body-muted" style={{ display: "flex", gap: "var(--arcd-space-2)", marginTop: "var(--arcd-space-half)", flexWrap: "wrap" }}>
                      {e.role && <span>{e.role}</span>}
                      {e.endDate && <span>Saída {fmtDate(e.endDate)}</span>}
                      {e.terminationReason && <span>{e.terminationReason}</span>}
                    </div>
                  </div>
                  <div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"center",flexShrink:0}}>
                    <Btn v="secondary" size="sm" onClick={()=>{
                      sessionContext.setItem("arcd_editar_funcionario",e.id);
                      onTab?.("equipe");
                    }}>Ver dados</Btn>
                    <Btn v="secondary" size="sm" loading={ocupado === e.id} disabled={Boolean(ocupado) && ocupado !== e.id} onClick={() => readmitir(e)}>Readmitir</Btn>
                  </div>
                </div>
              ))}
            </div>
      )}
    </div>
  );
}
