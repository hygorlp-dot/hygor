import { useMemo, useState } from "react";
import { Sel } from "../../legacy/ui.jsx";
import { C } from "../../legacy/palette.js";
import { fmt, fullMonth, monthName } from "../../legacy/format.js";
import { calcObraLaborCost } from "../../domains/financeiro/legacy-calculations.js";
import { buildFinancialLedger, selectCashFlow as selectLedgerCashFlow } from "../../domains/financeiro/ledger";
import { calculateContractProjection } from "../../domains/dre/calculations";
import { getDays } from "../../domains/ponto/attendance-engine";

// extraCosts é opcional (default = tudo zero) para não quebrar quem ainda
// chama calcObraRevenue só com laborCost - só passa a mudar o resultado de
// admin_only/fixed_labor_admin quem efetivamente informar os custos extras.
// Regra de negócio (fechamento por administração):
//   - "admin_only" (obra fechada só por administração): por padrão, a receita
//     prevista é o percentual de admin sobre TODOS os custos gastos no
//     período (MO, benefícios, materiais - inclui compras via pedidos -,
//     terceirizados, equipamentos, rescisões).
//   - "fixed_labor_admin" (misto: mão de obra fixa + administração): a MO já
//     está coberta pelo valor fixo do contrato, então por padrão o percentual
//     de admin incide só sobre MATERIAIS e TERCEIRIZADOS gastos no período.
// Cada obra pode sobrescrever essa base padrão via adminBaseMateriais /
// adminBaseMaoDeObra / adminBaseTerceirizados (booleans em obra), ligando ou
// desligando cada categoria - ex.: um contrato admin_only que não deve cobrar
// administração sobre mão de obra própria.
// IMPORTANTE: quem chama esta função com outrasTotal deve excluir daí a
// parcela de materiais já contabilizada em materialCost pelo ledger, senão o
// valor é somado em dobro na base de admin_only.
const calcObraRevenue = calculateContractProjection;

//
// FLUXO DE CAIXA
//

export function FluxoCaixa({ data, year, month, obraId="all" }) {
  // Extrai primitivos: `new Date()` gera um objeto novo a cada render, então
  // usá-lo direto na lista de dependências faria o memo recalcular sempre.
  const _hoje = new Date();
  const nowY = year ?? _hoje.getFullYear();
  const nowM = month ?? _hoje.getMonth();
  const actualYear=_hoje.getFullYear(),actualMonth=_hoje.getMonth();
  const [months, setMonths] = useState(6);

  // Calcula histórico real + projeção futura
  const cashflow = useMemo(() => {
    const result = [];
    const ledger = buildFinancialLedger(data);
    for (let i = -(months-1); i <= 3; i++) {
      const d = new Date(nowY, nowM+i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const ym = `${y}-${String(m+1).padStart(2,"0")}`;
      const mdays = getDays(y, m);
      const isFuture = d > new Date(actualYear, actualMonth, 1);

      if (!isFuture) {
        const inicio = mdays[0] || `${ym}-01`;
        const fim = mdays[mdays.length-1] || `${ym}-31`;
        const caixa = selectLedgerCashFlow(ledger, { startDate:inicio, endDate:fim, ...(obraId==="all"?{}:{obraId}), includeCorporate:obraId==="all" });
        result.push({
          mes:monthName(m)+"/"+String(y).slice(2),
          received:caixa.cashIn, totalOut:caixa.cashOut, balance:caixa.balance,
          isProjection:false, isCurrent:i===0,
        });
      } else {
        // Projeção
        const workDays = mdays.filter(d=>{const wd=new Date(d+"T12:00:00").getDay();return wd>=1&&wd<=6;}).length;
        const activeEmps = data.employees.filter(e=>e.active!==false&&(obraId==="all"||e.obra===obraId));
        const laborEst = activeEmps.reduce((s,e)=>s+Number(e.dailyRate||0)*workDays*0.82,0);
        const tercEst = (data.terceirizados||[]).filter(t=>t.active!==false&&(obraId==="all"||t.obraId===obraId)).reduce((s,t)=>s+Number(t.weeklyRate||0)*4.3,0);
        // Projeção de meses futuros: só estima com base na MO (sem materiais e
        // terceirizados futuros, que não têm como ser projetados aqui). Para
        // obras admin_only/fixed_labor_admin isso subestima a receita prevista
        // - é uma aproximação grosseira só para o gráfico de fluxo de caixa;
        // o valor real e auditável fica no fechamento por competência em
        // Medições (MedicoesView).
        const revenueEst = data.obras.filter(o=>o.status!=="done"&&(obraId==="all"||o.id===obraId)).reduce((s,o)=>{const{laborCost}=calcObraLaborCost(data,o.id,mdays);return s+calcObraRevenue(o,laborCost).revenue;},0);
        result.push({ mes: monthName(m)+"/"+String(y).slice(2), received: revenueEst, laborCost: laborEst, tercCost: tercEst, totalOut: laborEst+tercEst, balance: revenueEst-(laborEst+tercEst), isProjection: true, isCurrent: false });
      }
    }
    return result;
  }, [data, months, nowY, nowM, obraId,actualYear,actualMonth]);

  const maxVal = Math.max(...cashflow.map(c=>Math.max(c.received,c.totalOut,1)));
  const totalReceived = cashflow.filter(c=>!c.isProjection).reduce((s,c)=>s+c.received,0);
  const totalOut = cashflow.filter(c=>!c.isProjection).reduce((s,c)=>s+c.totalOut,0);
  const projReceived = cashflow.filter(c=>c.isProjection).reduce((s,c)=>s+c.received,0);
  const projOut = cashflow.filter(c=>c.isProjection).reduce((s,c)=>s+c.totalOut,0);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:"var(--arcd-space-3)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:C.blue,textTransform:"uppercase",letterSpacing:1}}>Histórico + Projeção</p>
          <h3 style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,fontSize:"var(--arcd-type-page-title)",letterSpacing:1.5,color:"var(--arcd-text-primary)"}}>Fluxo de Caixa</h3><p>Referência: {fullMonth(nowM)} {nowY} · {obraId==="all"?"Todas as obras":data.obras.find(o=>o.id===obraId)?.name}. Janela de {months} meses até a referência e 3 meses seguintes. Valores posteriores ao mês atual são estimativas.</p>
        </div>
        <Sel aria-label="Período da consulta" value={String(months)} onChange={v=>setMonths(Number(v))} options={[{v:"3",l:"3 meses"},{v:"6",l:"6 meses"},{v:"12",l:"12 meses"}]}/>
      </div>

      {/* KPIs */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:"var(--arcd-space-2)"}}>
        {[
          ["Recebido (real)", fmt(totalReceived),    C.green],
          ["Saída (real)",    fmt(totalOut),          C.red],
          ["Receita proj.",   fmt(projReceived),      C.blue],
          ["Saída proj.",     fmt(projOut),           C.orange],
        ].map(([l,v,c])=>(
          <div key={l} style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderTop:`3px solid ${c}`,padding:"var(--arcd-space-2) var(--arcd-space-3)",borderRadius:"var(--arcd-box-radius)"}}>
            <p style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{l}</p>
            <p style={{fontFamily:"var(--arcd-font-sans)",fontWeight:600,color:c,fontSize:"var(--arcd-type-section-title)",lineHeight:1.1,marginTop:"var(--arcd-space-half)"}}>{v}</p>
          </div>
        ))}
      </div>

      {/* Gráfico visual (barras CSS customizadas) */}
      <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,padding:"var(--arcd-space-3)",borderRadius:"var(--arcd-box-radius)"}}>
        <p style={{fontSize:"var(--arcd-type-label)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase",letterSpacing:.8,marginBottom:"var(--arcd-space-3)"}}>Receita x Saída por mês</p>
        <div style={{display:"flex",gap:"var(--arcd-space-1)",alignItems:"flex-end",height:140}}>
          {cashflow.map((c,i)=>{
            const hRec = Math.round((c.received/maxVal)*120);
            const hOut = Math.round((c.totalOut/maxVal)*120);
            const isPos = c.balance >= 0;
            return (
              <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:"var(--arcd-space-half)"}}>
                <div style={{display:"flex",gap:"var(--arcd-space-half)",alignItems:"flex-end",height:120}}>
                  <div style={{width:12,height:hRec||2,background:c.isProjection?C.blue+"88":C.green,borderRadius:"var(--arcd-radius-control) var(--arcd-radius-control) 0 0",transition:"height .3s"}}/>
                  <div style={{width:12,height:hOut||2,background:c.isProjection?C.orange+"88":C.red,borderRadius:"var(--arcd-radius-control) var(--arcd-radius-control) 0 0",transition:"height .3s"}}/>
                </div>
                <p style={{fontSize:"var(--arcd-type-caption)",color:c.isCurrent?C.yellow:c.isProjection?C.blue:"var(--arcd-text-secondary)",fontWeight:c.isCurrent?600:600,textAlign:"center",whiteSpace:"nowrap"}}>{c.mes}</p>
                <div style={{width:12,height:3,background:isPos?C.green:C.red,borderRadius:"var(--arcd-radius-pill)"}}/>
              </div>
            );
          })}
        </div>
        <div style={{display:"flex",gap:"var(--arcd-space-3)",marginTop:"var(--arcd-space-2)",flexWrap:"wrap"}}>
          {[[" Recebido/Proj",C.green],[" Saída/Proj",C.red],[" Projeção",C.blue+"88"]].map(([l,c])=>(
            <p key={l} style={{fontSize:"var(--arcd-type-label)",color:c,fontWeight:600}}>{l}</p>
          ))}
          <p style={{fontSize:"var(--arcd-type-label)",color:"var(--arcd-text-secondary)"}}> Saldo (verde=positivo)</p>
        </div>
      </div>

      {/* Tabela mês a mês */}
      <div style={{background:"var(--arcd-surface-card)",border:`var(--arcd-border-width) solid var(--arcd-border-default)`,borderRadius:"var(--arcd-box-radius)",overflow:"hidden"}}>
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",borderBottom:`var(--arcd-border-width) solid var(--arcd-border-subtle)`,display:"grid",gridTemplateColumns:"1.2fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)"}}>
          {["Mês","Entradas","Saídas","Saldo"].map(h=>(
            <p key={h} style={{fontSize:"var(--arcd-type-caption)",fontWeight:600,color:"var(--arcd-text-secondary)",textTransform:"uppercase"}}>{h}</p>
          ))}
        </div>
        {cashflow.map((c,i)=>(
          <div key={i} style={{
            padding:"var(--arcd-space-2) var(--arcd-space-3)",
            borderBottom:i<cashflow.length-1?`var(--arcd-border-width) solid var(--arcd-border-subtle)`:"none",
            display:"grid",gridTemplateColumns:"1.2fr 1fr 1fr 1fr",gap:"var(--arcd-space-1)",
            background:c.isCurrent?`${C.yellow}0a`:c.isProjection?`${C.blue}07`:"transparent",
          }}>
            <p style={{fontSize:"var(--arcd-type-body)",fontWeight:c.isCurrent?600:600,color:c.isCurrent?C.yellow:c.isProjection?C.blue:"var(--arcd-text-primary)"}}>
              {c.mes}{c.isProjection?" *":""}{c.isCurrent?" ":""}
            </p>
            <p style={{fontSize:"var(--arcd-type-body)",color:C.green,fontWeight:600}}>{fmt(c.received)}</p>
            <p style={{fontSize:"var(--arcd-type-body)",color:C.red}}>{fmt(c.totalOut)}</p>
            <p style={{fontSize:"var(--arcd-type-body)",color:(c.balance>0?C.green:c.balance<0?C.red:C.muted),fontWeight:600}}>{fmt(c.balance)}</p>
          </div>
        ))}
        <div style={{padding:"var(--arcd-space-2) var(--arcd-space-3)",background:"var(--arcd-surface-card)",borderTop:`2px solid var(--arcd-border-subtle)`}}>
          <p style={{fontSize:"var(--arcd-type-caption)",color:"var(--arcd-text-secondary)"}}>* Projeção: MO estimada com 82% de presença · Terceiros com 4,3 semanas/mês</p>
        </div>
      </div>
    </div>
  );
}
