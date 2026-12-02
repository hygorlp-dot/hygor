import {fromCents,toCents} from "../financeiro/ledger.js";

export function dreEquipmentDetailRows(dre) {
  const competencia=dre.ym||dre.per0?.slice(0,7);
  const maintenance=toCents(dre.equipManutencao);
  const owners=toCents(dre.equipRepasseTerceiros);
  const otherCost=toCents(dre.equipCustoEmpresa)-maintenance-owners;

  return [
    {id:"receita", natureza:"faturamento", cents:toCents(dre.equipReceita),
      descricao:"Faturamento líquido de locações", nota:"Valor apurado pelos contratos de locação na competência."},
    {id:"repasse", natureza:"custo", cents:owners,
      descricao:"Repasses a proprietários de equipamentos", nota:"Repasse apurado pelas locações de equipamentos de terceiros na competência."},
    {id:"manutencao", natureza:"custo", cents:maintenance,
      descricao:"Manutenção de equipamentos locados", nota:"Manutenção registrada na competência e incluída no custo das locações."},
    {id:"outros", natureza:"custo", cents:otherCost,
      descricao:"Outros custos de locação", nota:"Custos de equipamentos incluídos no consolidado da competência."},
  ].filter(row=>row.cents!==0).map(({id,cents,...row})=>({
    ...row,id:`dre:locacoes:${competencia}:${id}`,competencia,data:"",
    obra:"Empresa",obraId:"",categoria:"Equipamentos e locações",valor:fromCents(cents),
  }));
}
