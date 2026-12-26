import { contar } from "../../../design-system/copy.js";
// ===================================================================
// NucleoRelacionalAdmin — primeiro consumidor de UI dos três relatórios
// de sombra do Core relacional (Fase 2, "Ordem de Execução do ARCD").
// Só leitura, exclusivo do administrador: mostra o que
// core-registry-report/equipment-registry-report/procurement-registry-
// report já calculavam desde 24/08/2026 (última sincronização, contagem
// ativa e amostra de cada tabela core_*, e os alertas de divergência),
// sem nenhuma tela nova de escrita - a fonte de verdade operacional
// continua sendo o blob.
//
// Os três domínios (cadastro/equipamentos/compras) reaproveitam a mesma
// renderização - a forma da resposta é idêntica nos três
// (hasRuns/lastRun/ageMs/warnings/liveCounts/sample), só mudam a ação e
// os rótulos de seção. Nasceu só com cadastro (01/09/2026); ampliado no
// mesmo dia para os outros dois, mesmo padrão, sem abrir mais abas na
// barra principal da Central do Administrador - só um seletor interno.
// ===================================================================

import { useEffect, useState } from "react";
import { LoadingState, Badge, Btn, Ic } from "../../../legacy/ui.jsx";
import { C } from "../../../legacy/palette.js";
import {
  consultarComprasRelacionalSombra, consultarEquipamentosRelacionalSombra, consultarNucleoRelacionalSombra,
  consultarPontoRelacionalSombra, copiarCaixaNotasRelacional,
} from "../../../api";

const ROTULO_COPIA = { caixaObra: "Caixa da obra", notasFiscais: "Notas fiscais" };

// Carga das tabelas novas de caixa e notas (migrations 027/028), feita no
// servidor para a empresa aberta. Grava só nas tabelas em sombra: o ERP e a
// DRE continuam lendo o cadastro normal.
function CopiaCaixaNotas() {
  const [estado, setEstado] = useState("parado"); // parado | copiando | pronto | erro
  const [resultado, setResultado] = useState(null);
  const copiar = async () => {
    setEstado("copiando"); setResultado(null);
    const resposta = await copiarCaixaNotasRelacional();
    setResultado(resposta);
    setEstado(resposta?.sections ? "pronto" : "erro");
  };
  return (
    <section aria-labelledby="copia-caixa-notas-titulo">
      <h3 id="copia-caixa-notas-titulo">Tabelas novas de caixa e notas</h3>
      <p>Copia o caixa da obra e as notas fiscais da empresa aberta para as tabelas novas e confere a cópia com o original. Não muda o que o ERP mostra nem a DRE. Pode repetir quando quiser.</p>
      <Btn v="primary" onClick={copiar} disabled={estado === "copiando"}>
        <Ic n="refresh" /> {estado === "copiando" ? "Copiando..." : "Copiar caixa e notas para as tabelas novas"}
      </Btn>
      {estado === "erro" && <p role="alert">{resultado?.error || "Não foi possível copiar. Nada no ERP mudou."}</p>}
      {estado === "pronto" && resultado && (
        <ul aria-label="Resultado da cópia">
          {resultado.message && <li>{resultado.message}</li>}
          {resultado.sections.map(item => (
            <li key={item.section}>
              <b>{ROTULO_COPIA[item.section] || item.section}</b>: {contar(item.result?.changed ?? 0, "registro gravado", "registros gravados")}{" "}
              {item.divergences
                ? <Badge color={C.red}>{contar(item.divergences, "divergência", "divergências")}</Badge>
                : <Badge color={C.green}>0 divergências</Badge>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const DOMINIOS = {
  cadastro: {
    rotulo: "Cadastro",
    descricao: "CORE-001 - projetos, funcionários, fornecedores e terceiros.",
    consultar: consultarNucleoRelacionalSombra,
    rotuloSecao: {
      projects: "Projetos (obras)",
      employees: "Funcionários",
      employeeAssignments: "Vínculos de funcionário",
      employeeIdentifiers: "Identificadores (CPF/PIX)",
      suppliers: "Fornecedores",
      thirdPartyProfiles: "Perfis de terceiro",
      thirdPartyContracts: "Contratos de terceiro",
    },
  },
  equipamentos: {
    rotulo: "Equipamentos",
    descricao: "CORE-002 - frota, proprietários, locações e manutenções.",
    consultar: consultarEquipamentosRelacionalSombra,
    rotuloSecao: {
      equipment: "Equipamentos",
      owners: "Proprietários",
      allocations: "Locações",
      maintenanceEvents: "Manutenções",
    },
  },
  compras: {
    rotulo: "Compras",
    descricao: "CORE-003 - cotações e pedidos de compra.",
    consultar: consultarComprasRelacionalSombra,
    rotuloSecao: {
      quotations: "Cotações",
      purchaseOrders: "Pedidos de compra",
    },
  },
  ponto: {
    rotulo: "Ponto",
    descricao: "CORE-004 - um registro por funcionário e dia, sem partição por obra (o desenho oposto do blob legado, de propósito).",
    consultar: consultarPontoRelacionalSombra,
    rotuloSecao: {
      records: "Registros de ponto",
    },
  },
};
const ORDEM_DOMINIOS = Object.keys(DOMINIOS);

const idadeLegivel = ageMs => {
  if (ageMs == null || Number.isNaN(ageMs)) return "idade desconhecida";
  const horas = ageMs / 3.6e6;
  if (horas < 1) return "há menos de 1 hora";
  if (horas < 48) return `há ${Math.round(horas)}h`;
  return `há ${contar(Math.round(horas / 24),"dia","dias")}`;
};

// A amostra não tem uma coluna de rótulo única entre as tabelas dos quatro
// domínios (algumas nem têm `id` próprio - PK composta). Em vez de um
// renderizador dedicado por tabela, um único resolvedor genérico cobre
// todo mundo, na ordem do mais específico pro mais genérico.
const rotuloLinha = linha => {
  if (linha?.name) return linha.name;
  if (linha?.numero) return linha.numero;
  // Ponto (CORE-004): um funcionário tem várias linhas (uma por dia) - sem
  // a data, o employee_id+project_id genérico logo abaixo seria ambíguo.
  if (linha?.employee_id && linha?.record_date) {
    return `${linha.employee_id} · ${linha.record_date} (${linha.status || "?"})`;
  }
  if (linha?.equipment_id && linha?.project_id) return `${linha.equipment_id} → ${linha.project_id}`;
  if (linha?.employee_id && linha?.project_id) return `${linha.employee_id} → ${linha.project_id}`;
  if (linha?.employee_id) return `${linha.employee_id} · ${linha.identifier_type || ""}`;
  if (linha?.profile_id && linha?.project_id) return `${linha.profile_id} → ${linha.project_id}`;
  if (linha?.material_id) return `Cotação · material ${linha.material_id}`;
  return linha?.id || "(sem identificação)";
};

export default function NucleoRelacionalAdmin({ currentUser }) {
  const [dominioAtivo, setDominioAtivo] = useState("cadastro");
  const [estado, setEstado] = useState("carregando"); // carregando | pronto | erro
  const [relatorio, setRelatorio] = useState(null);
  const [erro, setErro] = useState("");
  const [secaoAberta, setSecaoAberta] = useState("");

  const carregar = async dominio => {
    setEstado("carregando"); setErro(""); setSecaoAberta("");
    const resultado = await DOMINIOS[dominio].consultar();
    if (!resultado.ok) { setErro(resultado.error || "Não foi possível consultar a projeção."); setEstado("erro"); return; }
    setRelatorio(resultado); setEstado("pronto");
  };
  useEffect(() => { carregar(dominioAtivo); }, [dominioAtivo]);

  if (currentUser?.role !== "admin") {
    return <div style={{ padding: "var(--arcd-space-8)", textAlign: "center", color: C.red }}>Acesso exclusivo da administração.</div>;
  }

  const dominio = DOMINIOS[dominioAtivo];
  const ordemSecoes = Object.keys(dominio.rotuloSecao);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--arcd-space-3)" }}>
      <div style={{ background: `${C.blue}08`, border: `var(--arcd-border-width) solid ${C.blue}33`, borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-2) var(--arcd-space-3)", fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>
        Projeção relacional em modo sombra (Fase 2 da redução do monólito). Os painéis abaixo só consultam. O único botão que grava é Copiar caixa e notas para as tabelas novas, e ele grava apenas nas tabelas em sombra: a fonte de verdade operacional, o que o ERP mostra e a DRE continuam vindo do cadastro normal.
      </div>

      <div style={{ display: "flex", gap: "var(--arcd-space-1)", flexWrap: "wrap" }}>
        {ORDEM_DOMINIOS.map(chave => (
          <Btn key={chave} size="sm" v={dominioAtivo === chave ? "primary" : "ghost"} onClick={() => setDominioAtivo(chave)}>
            {DOMINIOS[chave].rotulo}
          </Btn>
        ))}
      </div>
      <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)", marginTop: -6 }}>{dominio.descricao}</p>

      <CopiaCaixaNotas />

      {estado === "carregando" && <LoadingState label="núcleo relacional"/>}

      {estado === "erro" && (
        <div style={{ background: `${C.red}0C`, border: `var(--arcd-border-width) solid ${C.red}44`, borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-3)" }}>
          <p style={{ fontSize:"var(--arcd-type-label)", color: C.red, fontWeight:600 }}>{erro}</p>
          <Btn size="sm" v="ghost" onClick={() => carregar(dominioAtivo)} style={{ marginTop: "var(--arcd-space-2)" }}><Ic n="refresh" /> Tentar de novo</Btn>
        </div>
      )}

      {estado === "pronto" && relatorio && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--arcd-space-2)" }}>
            <div>
              {relatorio.hasRuns ? (
                <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-primary)" }}>
                  Última sincronização <b>{idadeLegivel(relatorio.ageMs)}</b> ({new Date(relatorio.lastRun.created_at).toLocaleString("pt-BR")}, ator <code>{relatorio.lastRun.actor_id}</code>)
                </p>
              ) : (
                <p style={{ fontSize:"var(--arcd-type-label)", color: "var(--arcd-text-secondary)" }}>Nenhuma sincronização registrada ainda.</p>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--arcd-space-2)" }}>
              {relatorio.warnings?.length
                ? <Badge color={C.red}>{relatorio.warnings.length} ALERTA(S)</Badge>
                : <Badge color={C.green}>0 DIVERGÊNCIAS</Badge>}
              <Btn size="sm" v="ghost" onClick={() => carregar(dominioAtivo)}><Ic n="refresh" /> Atualizar</Btn>
            </div>
          </div>

          {!!relatorio.warnings?.length && (
            <div style={{ background: `${C.red}0C`, border: `var(--arcd-border-width) solid ${C.red}33`, borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-3)" }}>
              {relatorio.warnings.map((aviso, i) => (
                <p key={i} style={{ fontSize:"var(--arcd-type-label)", color: C.red, lineHeight: 1.5, marginTop: i ? "var(--arcd-space-1)" : 0 }}>! {aviso}</p>
              ))}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "var(--arcd-space-2)" }}>
            {ordemSecoes.map(secao => {
              const amostra = relatorio.sample?.[secao] || [];
              const aberta = secaoAberta === secao;
              return (
                <div key={secao} style={{ background: "var(--arcd-surface-card)", border: `var(--arcd-border-width) solid var(--arcd-border-default)`, borderRadius: "var(--arcd-box-radius)", padding: "var(--arcd-space-3)" }}>
                  <p style={{ fontSize:"var(--arcd-type-caption)", fontWeight:600, color: "var(--arcd-text-secondary)", textTransform: "uppercase", letterSpacing: 0.3 }}>{dominio.rotuloSecao[secao]}</p>
                  <p style={{ fontSize: "var(--arcd-type-section-title)", fontWeight:600, color: "var(--arcd-text-primary)", marginTop: "var(--arcd-space-1)" }}>{relatorio.liveCounts?.[secao] ?? 0}</p>
                  <p style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-secondary)", marginTop: "var(--arcd-space-half)" }}>{relatorio.liveCounts?.[secao]===1?"linha ativa":"linhas ativas"}</p>
                  {!!amostra.length && (
                    <>
                      <button
                        onClick={() => setSecaoAberta(aberta ? "" : secao)}
                        style={{ marginTop: "var(--arcd-space-2)", background: "none", border: "none", padding: 0, fontSize:"var(--arcd-type-control)", color: C.blue, fontWeight:600, cursor: "pointer" }}
                      >
                        {aberta ? "Ocultar amostra" : `Ver amostra (${amostra.length})`}
                      </button>
                      {aberta && (
                        <div style={{ marginTop: "var(--arcd-space-1)", display: "flex", flexDirection: "column", gap: "var(--arcd-space-1)" }}>
                          {amostra.map((linha, i) => (
                            <p key={i} style={{ fontSize:"var(--arcd-type-caption)", color: "var(--arcd-text-primary)", lineHeight: 1.4, borderTop: i ? `var(--arcd-border-width) solid var(--arcd-border-subtle)` : "none", paddingTop: i ? "var(--arcd-space-1)" : 0 }}>
                              {rotuloLinha(linha)}
                            </p>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
