import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";

const folhaSource=readFileSync(resolve(process.cwd(),"src/domains/ponto/components/FolhaView.jsx"),"utf8");

describe("folha líquida após desconto sindical",()=>{
  it("usa o cálculo compartilhado e aplica o desconto por obra na consulta",()=>{
    expect(folhaSource).toContain("payrollRowCalculator(data,");
    expect(folhaSource).toContain("unionDue:o.unionDueObra||0");
  });

  it("expõe o líquido final na tela e nos relatórios",()=>{
    expect(folhaSource).toContain('className="payroll-summary-strip__net"');
    expect(folhaSource).toContain("Líquido a pagar aos funcionários");
    expect(folhaSource).toContain("Desconto sindical\",\"Líquido a pagar");
  });
});
