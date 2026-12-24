// Dados que o Dashboard e o Modo TV leem juntos (achado VG-3, 24/12/2026): as mesmas
// pendências e o mesmo Placar das obras, calculados pelas mesmas funções. Assim as duas
// telas nunca mostram números diferentes para a mesma pergunta (REGRAS-UX-UI §2.4).
import { useEffect, useMemo, useRef, useState } from "react";
import { consultarCustoAcumuladoObras } from "../../api";
import { allowedTabsForUser } from "../../domains/administracao/abas-acesso.js";
import { createExecutiveSummaryEngine } from "../../domains/controladoria/executive-summary.js";
import { resumoGestaoAVista, ultimoMesFechado } from "../../domains/dashboard/gestao-a-vista.js";
import { pendenciasDoPainel } from "../../domains/dashboard/painel-pendencias.js";
import { calcDREConsolidado, calcDREObra } from "../../domains/financeiro/legacy-calculations.js";
import { resolveEmployeeAttendanceObraId } from "../../domains/ponto/permissions";
import { today } from "../../legacy/format.js";
import { C } from "../../legacy/palette.js";

const { calcAlertas } = createExecutiveSummaryEngine({ calcDREObra, calcDREConsolidado, today, colors: C });

/** Pendências do usuário hoje: lista única, total e críticas. */
export function usePendenciasPainel(data, currentUser) {
  const hoje = today();
  return useMemo(() => pendenciasDoPainel({ data, currentUser, hoje, abas: allowedTabsForUser(currentUser), colors: C, calcAlertas }), [data, currentUser, hoje]);
}

/** Custo oficial acumulado por obra (servidor), até o último mês fechado. */
export function useCustoAcumuladoObras({ enabled, hoje, ultimaSync }) {
  const [custos, setCustos] = useState({ status: enabled ? "carregando" : "sem-acesso", obras: {}, custoAte: "" });
  const buscadoEm = useRef({ chave: "", em: 0 });
  useEffect(() => {
    if (!enabled) { setCustos({ status: "sem-acesso", obras: {}, custoAte: "" }); return undefined; }
    const { ano, mes } = ultimoMesFechado(hoje);
    const chave = `${ano}-${mes}`, agoraMs = Date.now();
    if (buscadoEm.current.chave === chave && agoraMs - buscadoEm.current.em < 5 * 60 * 1000) return undefined;
    buscadoEm.current = { chave, em: agoraMs };
    let ativo = true, concluida = false;
    Promise.resolve(consultarCustoAcumuladoObras({ year: ano, month: mes })).then(r => {
      concluida = true;
      if (!ativo) return;
      if (!r?.ok) buscadoEm.current = { chave: "", em: 0 };
      setCustos(r?.ok ? { status: "ok", obras: r.obras || {}, custoAte: r.custoAte || "" } : { status: "erro", obras: {}, custoAte: "" });
    });
    // Resposta descartada no meio do caminho não pode travar a próxima busca.
    return () => { ativo = false; if (!concluida) buscadoEm.current = { chave: "", em: 0 }; };
  }, [enabled, hoje, ultimaSync]);
  return custos;
}

/** Placar das obras (situação Em dia, Atenção e Crítico) com a mesma regra nas duas telas. */
export function usePlacarObras({ data, currentUser, tabs, hoje, ultimaSync }) {
  const veObras = tabs.includes("obras");
  const veCusto = tabs.includes("dre") || tabs.includes("dre_emp");
  const showAttendance = tabs.includes("ponto") || tabs.includes("ponto_geral");
  const workId = currentUser?.obraId;
  const custos = useCustoAcumuladoObras({ enabled: veObras && veCusto, hoje, ultimaSync });
  const resumo = useMemo(() => veObras ? resumoGestaoAVista(data, {
    hoje, workId, showAttendance,
    custoAcumulado: (_, obraId) => veCusto ? custos.obras[obraId] ?? null : null,
    obraDoDia: (employee, date, record) => resolveEmployeeAttendanceObraId({ data, employee, date, record }),
  }) : null, [data, hoje, workId, showAttendance, veObras, veCusto, custos]);
  return { resumo, custoStatus: veCusto ? custos.status : "sem-acesso", veObras, showAttendance };
}
